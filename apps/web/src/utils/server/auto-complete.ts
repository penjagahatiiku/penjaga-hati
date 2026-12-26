import 'server-only'
import type { createAdminClient } from '@/utils/supabase/admin'
import { runSegmentDispatch, runExhaustedEscalation, runHandoverEscalation } from './segmentDispatch'

type AdminClient = ReturnType<typeof createAdminClient>

/**
 * Selesaikan order `service_done` yang lewat batas setting
 * `auto_complete_after_hours` (default 5 jam, satu sumber dengan RPC SQL
 * dan UI dashboard admin).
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
    // Kedaluwarsa tawaran segmen (PR-18): segmen ditawarkan lewat batas
    // order_acceptance_timeout_minutes kembali menunggu TANPA strike, lalu
    // dispatch di bawah langsung menawarkan kandidat berikutnya (penolak /
    // yang membiarkan kedaluwarsa tidak ditawari lagi segmen yang sama).
    const { error: slaErr } = await adminClient.rpc('release_expired_assignments')
    if (slaErr) console.error('release_expired_assignments error:', slaErr)

    // Auto-dispatch per segmen (PR-16): kandidat per order_segments,
    // coba ulang sampai jendela settings habis, exhausted -> antrean admin.
    try {
      await runSegmentDispatch(adminClient)
      // Antrean exhausted -> notifikasi + eskalasi admin (PR-17).
      await runExhaustedEscalation(adminClient)
      // Serah terima tanpa check-in pengganti -> eskalasi admin (PR-18).
      await runHandoverEscalation(adminClient)
    } catch (dispatchErr) {
      console.error('segment dispatch error:', dispatchErr)
    }

    // No-show (ADR-0001): mitra belum tiba setelah jadwal mulai + 60 menit.
    // Kriteria: status masih `accepted`/`in_transit` DAN tidak ada foto
    // `arrived` (bukti tiba fisik wajib dari bucket order_photos). Mitra yang
    // sudah tiba berstatus `arrived`+ sehingga tidak pernah kena. Order tetap
    // menunggu tindak lanjut admin (tidak dibatalkan otomatis di sini).
    const noShowCutoff = new Date(Date.now() - 60 * 60 * 1000).toISOString()
    const { data: noShowOrders, error: noShowErr } = await adminClient
      .from('orders')
      .select('id, mitra_id')
      .in('status', ['accepted', 'in_transit'])
      .lte('start_datetime', noShowCutoff)
    if (noShowErr) console.error('no-show check error:', noShowErr)
    for (const order of noShowOrders ?? []) {
      if (!order.mitra_id) continue
      const { data: arrivedPhotos } = await adminClient
        .from('order_photos')
        .select('id')
        .eq('order_id', order.id)
        .eq('step', 'arrived')
        .limit(1)
      if (arrivedPhotos && arrivedPhotos.length > 0) continue
      const { error: strikeErr } = await adminClient.rpc('record_mitra_strike', {
        p_mitra_id: order.mitra_id,
        p_order_id: order.id,
        p_reason: 'no_show',
      })
      if (strikeErr) console.error(`no-show strike for order ${order.id}:`, strikeErr)
    }

    const { data: acSetting } = await adminClient
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'auto_complete_after_hours')
      .maybeSingle()
    const acHours = Math.max(1, parseInt(acSetting?.setting_value ?? '5', 10) || 5)
    const limitTime = new Date(Date.now() - acHours * 60 * 60 * 1000).toISOString()

    // Find service_done orders completed more than the setting limit ago
    const { data: expiredOrders, error: fetchErr } = await adminClient
      .from('orders')
      .select('id, mitra_id')
      .eq('status', 'service_done')
      .lte('actual_completion_time', limitTime)

    if (fetchErr) {
      console.error('Error fetching expired service_done orders:', fetchErr)
    } else if (expiredOrders && expiredOrders.length > 0) {
      console.log(`Found ${expiredOrders.length} service_done orders expired for more than ${acHours} hours. Auto-completing...`)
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
          details: { note: `Auto-completed by system after ${acHours} hours` },
          triggered_by: 'system'
        })
      }
    }

    // Sweeper push_outbox (ADR-0001 notifikasi): drain antrean yang macet di
    // `pending`/`failed` lewat edge function send-push (auth bearer service
    // key, kontrak safety-net di file edge itu sendiri). Best-effort: gagal
    // di sini tidak menggagalkan SLA/auto-complete di atas.
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
      if (supabaseUrl && serviceKey) {
        const res = await fetch(`${supabaseUrl}/functions/v1/send-push`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ source: 'cron-sweeper' }),
        })
        if (!res.ok) console.error(`push sweeper HTTP ${res.status}`)
      }
    } catch (pushErr) {
      console.error('push sweeper error:', pushErr)
    }
  } catch (err) {
    console.error('autoCompleteServiceDoneOrders error:', err)
  }
}
