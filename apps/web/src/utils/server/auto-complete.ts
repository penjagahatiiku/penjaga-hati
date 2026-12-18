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

        // 2. Increment Mitra's total_orders_completed count
        if (order.mitra_id) {
          const { data: mitraData } = await adminClient
            .from('mitras')
            .select('total_orders_completed')
            .eq('id', order.mitra_id)
            .single()

          if (mitraData) {
            const currentCount = mitraData.total_orders_completed || 0
            await adminClient
              .from('mitras')
              .update({ total_orders_completed: currentCount + 1 })
              .eq('id', order.mitra_id)
          }
        }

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
