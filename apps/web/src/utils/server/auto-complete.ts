import 'server-only'
import type { createAdminClient } from '@/utils/supabase/admin'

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
    // SLA penerimaan (Fase B): pg_cron tidak terpasang di DB live, jadi
    // pelepasan assignment kedaluwarsa juga dipicu dari cron route ini.
    const { error: slaErr } = await adminClient.rpc('release_expired_assignments')
    if (slaErr) console.error('release_expired_assignments error:', slaErr)

    // Auto-dispatch (#16): tawarkan order waiting_mitra tanpa mitra ke
    // kandidat peringkat teratas (RPC get_auto_dispatch_candidates).
    // Satu-satu; penolakan/timeout ditangani SLA di atas pada menit
    // berikutnya. Order pilihan manual pelanggan/admin ditandai
    // exhausted agar tidak ditimpa sistem.
    try {
      const nowMs = Date.now()
      const { data: waitingOrders, error: waitErr } = await adminClient
        .from('orders')
        .select('id, order_number, start_datetime, auto_dispatch_attempts')
        .eq('status', 'waiting_mitra')
        .is('mitra_id', null)
        .is('auto_dispatch_exhausted_at', null)
        .limit(20)
      if (waitErr) console.error('auto-dispatch fetch error:', waitErr)
      for (const order of waitingOrders ?? []) {
        const startMs = order.start_datetime ? new Date(order.start_datetime).getTime() : NaN
        const startsSoon = Number.isFinite(startMs) && startMs - nowMs < 60 * 60 * 1000
        const alreadyStarted = Number.isFinite(startMs) && startMs <= nowMs
        if (startsSoon || alreadyStarted) {
          await adminClient
            .from('orders')
            .update({ auto_dispatch_exhausted_at: new Date().toISOString() })
            .eq('id', order.id)
            .eq('status', 'waiting_mitra')
            .is('mitra_id', null)
            .is('auto_dispatch_exhausted_at', null)
          continue
        }
        const { data: candidates, error: candErr } = await adminClient.rpc('get_auto_dispatch_candidates', {
          p_order_id: order.id,
        })
        if (candErr) {
          console.error(`auto-dispatch candidates for order ${order.id}:`, candErr)
          continue
        }
        const top = (candidates ?? [])[0] as { mitra_id?: string } | undefined
        if (!top?.mitra_id) {
          await adminClient
            .from('orders')
            .update({ auto_dispatch_exhausted_at: new Date().toISOString() })
            .eq('id', order.id)
            .eq('status', 'waiting_mitra')
            .is('mitra_id', null)
            .is('auto_dispatch_exhausted_at', null)
          continue
        }
        // CAS: hanya order yang masih tanpa mitra yang boleh di-assign.
        const { data: assignedRows, error: assignErr } = await adminClient
          .from('orders')
          .update({
            mitra_id: top.mitra_id,
            auto_dispatch_attempts: (order.auto_dispatch_attempts ?? 0) + 1,
          })
          .eq('id', order.id)
          .eq('status', 'waiting_mitra')
          .is('mitra_id', null)
          .is('auto_dispatch_exhausted_at', null)
          .select('id')
        if (assignErr) {
          console.error(`auto-dispatch assign for order ${order.id}:`, assignErr)
          continue
        }
        if (!assignedRows?.length) continue
        await adminClient.from('order_timeline').insert({
          order_id: order.id,
          event_type: 'mitra_assigned',
          status_before: 'waiting_mitra',
          status_after: 'waiting_mitra',
          details: { mitra_id: top.mitra_id, source: 'auto_dispatch' },
          triggered_by: 'system',
        })
        // Push tawaran: trigger DB hanya jalan saat status berubah, assign
        // sistem tetap waiting_mitra, jadi enqueue manual untuk mitra ini.
        const { data: mitraOwner } = await adminClient
          .from('mitras')
          .select('user_id')
          .eq('id', top.mitra_id)
          .maybeSingle()
        if (mitraOwner?.user_id) {
          await adminClient.from('push_outbox').insert({
            user_id: mitraOwner.user_id,
            title: 'Pesanan baru ditawarkan ke Anda',
            body: `Pesanan ${order.order_number ?? ''} menunggu persetujuan Anda. Segera terima sebelum batas waktu.`,
            data: { order_id: order.id, status: 'waiting_mitra', recipient: 'mitra', source: 'auto_dispatch' },
          })
        }
      }
    } catch (dispatchErr) {
      console.error('auto-dispatch error:', dispatchErr)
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
