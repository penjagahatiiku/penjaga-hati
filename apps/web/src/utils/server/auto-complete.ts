import 'server-only'
import type { createAdminClient } from '@/utils/supabase/admin'

type AdminClient = ReturnType<typeof createAdminClient>

/**
 * Selesaikan order `service_done` yang lewat 5 jam (> batas koreksi mitra).
 * Dipanggil HANYA oleh cron route terproteksi `CRON_SECRET`
 * (`app/api/cron/auto-complete/route.ts`).
 *
 * ponytail: dulu fungsi ini di-export dari file `'use server'`
 * (`admin/pesanan/actions.ts`) = surface publik yang menulis keuangan.
 * Sekarang internal server-only; cron tetap pemberi client-nya sendiri.
 * Counter `total_orders_completed` masih RMW di sini — migrasi hardening
 * memindahkannya ke dalam RPC `complete_order_transaction` (atomik).
 */
export async function checkAndAutoCompleteOrders(adminClient: AdminClient) {
  try {
    // SLA penerimaan (Fase B): pg_cron tidak terpasang di DB live, jadi
    // pelepasan assignment kedaluwarsa juga dipicu dari cron route ini.
    const { error: slaErr } = await adminClient.rpc('release_expired_assignments')
    if (slaErr) console.error('release_expired_assignments error:', slaErr)

    // No-show (ADR-0001): mitra accept tapi tidak pernah tiba. Bukti paling
    // awal yang bisa diverifikasi sistem adalah tidak adanya foto `arrived`
    // setelah jadwal mulai + 60 menit. Strike dicatat RPC; order tetap
    // menunggu tindak lanjut admin (tidak dibatalkan otomatis di sini).
    const noShowCutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const { data: noShowOrders, error: noShowErr } = await adminClient
      .from('orders')
      .select('id, mitra_id')
      .eq('status', 'accepted')
      .lte('start_datetime', noShowCutoff)
    if (noShowErr) console.error('no-show check error:', noShowErr)
    for (const order of noShowOrders ?? []) {
      if (!order.mitra_id) continue
      const { error: strikeErr } = await adminClient.rpc('record_mitra_strike', {
        p_mitra_id: order.mitra_id,
        p_order_id: order.id,
        p_reason: 'no_show',
      })
      if (strikeErr) console.error(`no-show strike for order ${order.id}:`, strikeErr)
    }

    const limitTime = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString()

    // Find service_done orders completed more than 5 hours ago
    const { data: expiredOrders, error: fetchErr } = await adminClient
      .from('orders')
      .select('id, mitra_id')
      .eq('status', 'service_done')
      .lte('actual_completion_time', limitTime)

    if (fetchErr) {
      console.error('Error fetching expired service_done orders:', fetchErr)
      return
    }

    if (expiredOrders && expiredOrders.length > 0) {
      console.log(`Found ${expiredOrders.length} service_done orders expired for more than 5 hours. Auto-completing...`)
      for (const order of expiredOrders) {
        // 1. Update order status to completed via RPC (this also adds to mitra balance)
        const { error: updateErr } = await adminClient.rpc('complete_order_transaction', {
          p_order_id: order.id
        })

        if (updateErr) {
          console.error(`Failed to auto-complete order ${order.id}:`, updateErr)
          continue
        }

        // total_orders_completed di-increment atomik di dalam RPC (migrasi 20261218220000).

        // 3. Log to order timeline
        await adminClient.from('order_timeline').insert({
          order_id: order.id,
          event_type: 'completed',
          status_before: 'service_done',
          status_after: 'completed',
          details: { note: 'Auto-completed by system after 5 hours' },
          triggered_by: 'system'
        })
      }
    }
  } catch (err) {
    console.error('autoCompleteServiceDoneOrders error:', err)
  }
}
