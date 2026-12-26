import type { SupabaseClient } from '@supabase/supabase-js'
import { strikeReasonFor } from './offer'

type AdminClient = SupabaseClient

/**
 * Inti server terima dan tolak tawaran mitra (PR-30).
 * Satu logika dipakai server action web dan route API mobile
 * (/api/mobile/mitra/orders/[id]/accept|reject) agar segmen, timeline,
 * daftar terkecuali, dan strike adil (PR-18) tidak pernah beda antara
 * web dan app. Rumus, status, dan hak akses tidak diubah dari jalur web
 * sebelumnya; pemanggil wajib sudah memverifikasi sesi dan kepemilikan
 * profil mitra sebelum memanggil fungsi ini.
 */

export async function acceptOfferForMitra(adminClient: AdminClient, userId: string, mitraId: string, orderId: string) {
  try {
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, mitra_id, status')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }

    if (order.mitra_id !== mitraId) {
      return { success: false, error: 'Anda tidak berhak mengakses pesanan ini.' }
    }

    if (order.status !== 'waiting_mitra') {
      return { success: false, error: 'Pesanan tidak dapat diterima pada status ini.' }
    }

    // Accept atomik via RPC: kunci baris mitra + order, verifikasi pemilik
    // dan status, hitung kuota aktif di dalam transaksi yang sama. Menutup
    // race accept paralel mitra yang sama dan accept oleh mitra lama setelah
    // order ditugaskan ulang.
    const { error: rpcError } = await adminClient.rpc('accept_order_transaction', {
      p_order_id: orderId,
      p_mitra_id: mitraId,
    })
    if (rpcError) {
      const msg = rpcError.message || ''
      if (msg.includes('QUOTA_EXCEEDED')) {
        return { success: false, error: 'Anda sudah mencapai batas pesanan aktif. Selesaikan satu pesanan terlebih dahulu.' }
      }
      if (msg.includes('NOT_OWNER') || msg.includes('ORDER_NOT_FOUND') || msg.includes('INVALID_STATUS')) {
        return { success: false, error: 'Pesanan tidak dapat diterima pada status ini.' }
      }
      throw rpcError
    }

    // Segmen yang ditawarkan ke mitra ini kini diterima (PR-18:
    // 'ditawarkan' != 'diterima'); batas kedaluwarsa tawaran dicabut.
    const { data: acceptedSegments } = await adminClient
      .from('order_segments')
      .update({
        status: 'diterima',
        accepted_at: new Date().toISOString(),
        offer_expires_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq('order_id', orderId)
      .eq('mitra_id', mitraId)
      .eq('status', 'ditawarkan')
      .select('id, segment_index')
    if (acceptedSegments?.length) {
      await adminClient.from('order_timeline').insert({
        order_id: orderId,
        event_type: 'mitra_accepted',
        status_before: 'waiting_mitra',
        status_after: 'accepted',
        details: {
          mitra_id: mitraId,
          segment_ids: acceptedSegments.map((seg) => seg.id),
          segment_indexes: acceptedSegments.map((seg) => seg.segment_index),
          note: 'Mitra menerima tawaran segmen.',
        },
        triggered_by: 'mitra',
        created_by: userId,
      })
    }


    return { success: true }
  } catch (err) {
    console.error('Accept Order Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menerima pesanan.' }
  }
}


export async function rejectOfferForMitra(adminClient: AdminClient, userId: string, mitraId: string, orderId: string, reason?: string) {
  try {
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, mitra_id, status, start_datetime')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }

    if (order.mitra_id !== mitraId) {
      return { success: false, error: 'Anda tidak berhak mengakses pesanan ini.' }
    }

    if (order.status !== 'waiting_mitra' && order.status !== 'accepted') {
      return { success: false, error: 'Pesanan tidak dapat ditolak pada status ini.' }
    }

    // Update order: reset mitra_id to null and set status back to waiting_mitra (CAS)
    const { data: rejectedRows, error: updateError } = await adminClient
      .from('orders')
      .update({
        mitra_id: null,
        status: 'waiting_mitra',
        rejection_reason: reason || null
      })
      .eq('id', orderId)
      .eq('status', order.status)
      .select('id')

    if (updateError) throw updateError
    if (!rejectedRows?.length) {
      return { success: false, error: 'Status pesanan sudah berubah, coba lagi.' }
    }

    // Segmen mitra ini kembali menunggu dan mitra masuk daftar terkecuali
    // segmen itu (tidak ditawari lagi segmen yang sama); state dispatch
    // direset agar kandidat berikutnya langsung ditawari (PR-18).
    const wasAccepted = order.status === 'accepted'
    const { data: mySegments } = await adminClient
      .from('order_segments')
      .select('id, segment_index, status, offer_excluded_mitra_ids')
      .eq('order_id', orderId)
      .eq('mitra_id', mitraId)
      .in('status', ['ditawarkan', 'diterima'])
    for (const seg of mySegments ?? []) {
      const excluded: string[] = seg.offer_excluded_mitra_ids ?? []
      await adminClient
        .from('order_segments')
        .update({
          status: 'menunggu_mitra',
          mitra_id: null,
          assignment_source: null,
          offered_at: null,
          offer_expires_at: null,
          accepted_at: null,
          rejected_at: new Date().toISOString(),
          offer_excluded_mitra_ids: excluded.includes(mitraId)
            ? excluded
            : [...excluded, mitraId],
          dispatch_exhausted_at: null,
          dispatch_next_retry_at: null,
          dispatch_last_reason: null,
          dispatch_notified_at: null,
          dispatch_escalation_level: 0,
          dispatch_last_escalated_at: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', seg.id)
        .eq('mitra_id', mitraId)
        .in('status', ['ditawarkan', 'diterima'])
    }
    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'mitra_rejected',
      status_before: order.status,
      status_after: 'waiting_mitra',
      details: {
        former_mitra_id: mitraId,
        mitra_id: mitraId,
        segment_ids: (mySegments ?? []).map((seg) => seg.id),
        segment_indexes: (mySegments ?? []).map((seg) => seg.segment_index),
        was_accepted: wasAccepted,
        reason: reason || null,
        note: wasAccepted
          ? 'Mitra membatalkan sepihak sesudah menerima; segmen ditawarkan ke kandidat berikutnya.'
          : 'Mitra menolak tawaran; segmen ditawarkan ke kandidat berikutnya. Tanpa strike.',
      },
      triggered_by: 'mitra',
      created_by: userId,
    })

    // Strike adil (PR-18): menolak tawaran yang belum diterima TIDAK strike.
    // Hanya batal sepihak sesudah menerima (<24 jam sebelum mulai) yang strike.
    const strikeReason = strikeReasonFor({
      event: wasAccepted ? 'cancel_after_accept' : 'offer_rejected',
      startsAt: order.start_datetime ? new Date(order.start_datetime) : null,
      now: new Date(),
    })
    if (strikeReason) {
      const { error: strikeErr } = await adminClient.rpc('record_mitra_strike', {
        p_mitra_id: mitraId,
        p_order_id: orderId,
        p_reason: strikeReason,
      })
      if (strikeErr) console.error('late_cancel strike error:', strikeErr)
    }


    return { success: true }
  } catch (err) {
    console.error('Reject Order Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menolak pesanan.' }
  }
}

