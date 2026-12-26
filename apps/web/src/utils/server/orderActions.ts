import type { SupabaseClient } from '@supabase/supabase-js'
import { computeCancellationRefund } from './refund'
import { recalcMitraRating } from './mitraRating'
import { CANCELLABLE_ORDER_STATUSES, isCancellableOrderStatus, orderStatusLabel } from '@penjaga-hati/utils'

type AdminClient = SupabaseClient

/**
 * Inti server pembatalan dan ulasan pesanan (PR-20).
 * Satu logika dipakai server action web dan route API mobile
 * (`/api/mobile/orders/[id]/cancel|review`) agar angka refund per
 * segmen (PR-12) dan rating mitra tidak pernah beda antara web dan app.
 * Mobile tidak lagi menulis tabel orders/order_cancellations/reviews
 * langsung dan tidak menghitung refund sendiri.
 */

export type OrderActionResult<T = Record<string, never>> =
  | { success: true; status: 200; data: T }
  | { success: false; status: number; error: string }

export { CANCELLABLE_ORDER_STATUSES }

export function validateCancelReason(reason: unknown): string | null {
  if (typeof reason !== 'string' || reason.trim().length === 0) {
    return 'Alasan pembatalan tidak boleh kosong.'
  }
  return null
}

export function validateReviewInput(rating: unknown, comment: unknown): string | null {
  if (typeof rating !== 'number' || rating < 1 || rating > 5 || !Number.isInteger(rating)) {
    return 'Rating harus antara 1 sampai 5.'
  }
  // Teks ulasan opsional (Bagian 6.2), bintang yang wajib.
  if (comment !== undefined && comment !== null && typeof comment !== 'string') {
    return 'Komentar tidak valid.'
  }
  if (typeof comment === 'string' && comment.trim().length > 500) {
    return 'Komentar maksimal 500 karakter.'
  }
  return null
}

export async function cancelOrderForUser(
  adminClient: AdminClient,
  userId: string,
  orderId: string,
  reason: unknown,
  channel: 'web' | 'mobile',
): Promise<OrderActionResult<{ refund_amount: number; message: string }>> {
  const invalid = validateCancelReason(reason)
  if (invalid) return { success: false, status: 400, error: invalid }
  const trimmedReason = (reason as string).trim()

  const { data: order, error: orderError } = await adminClient
    .from('orders')
    .select('id, user_id, status, total_amount, start_datetime, package_id, created_at, expected_completion_time, payments (amount, status)')
    .eq('id', orderId)
    .single()

  if (orderError || !order) {
    return { success: false, status: 404, error: 'Pesanan tidak ditemukan.' }
  }
  if (order.user_id !== userId) {
    return { success: false, status: 403, error: 'Anda tidak berhak membatalkan pesanan ini.' }
  }
  if (!isCancellableOrderStatus(order.status)) {
    return {
      success: false,
      status: 409,
      error: `Pesanan berstatus ${orderStatusLabel(order.status)} tidak dapat dibatalkan.`,
    }
  }

  // Refund per segmen satu sumber (PR-12), sama untuk web dan mobile.
  const refundAmount = await computeCancellationRefund(adminClient, order)

  // CAS dulu: hanya status yang masih bisa dibatalkan yang boleh berubah.
  // Tanpa ini, cancel konkuren dengan completion bisa membalikkan order
  // selesai menjadi cancelled + cancellation yatim.
  const { data: cancelledRows, error: updateError } = await adminClient
    .from('orders')
    .update({ status: 'cancelled' })
    .eq('id', orderId)
    .in('status', [...CANCELLABLE_ORDER_STATUSES])
    .select('id')

  if (updateError) throw updateError
  if (!cancelledRows?.length) {
    return { success: false, status: 409, error: 'Status pesanan sudah berubah, tidak dapat dibatalkan.' }
  }

  // Catat pembatalan (upsert: cancel ganda tidak membuat baris ganda).
  const { error: cancelError } = await adminClient
    .from('order_cancellations')
    .upsert(
      {
        order_id: orderId,
        cancelled_by: 'user',
        reason: trimmedReason,
        refund_status: refundAmount > 0 ? 'pending' : 'processed',
        refund_amount: refundAmount,
      },
      { onConflict: 'order_id' },
    )
  if (cancelError) throw cancelError

  await adminClient.from('order_timeline').insert({
    order_id: orderId,
    event_type: 'cancelled',
    status_before: order.status,
    status_after: 'cancelled',
    details: { cancellation_reason: trimmedReason, channel },
    triggered_by: 'user',
    created_by: userId,
  })

  return {
    success: true,
    status: 200,
    data: {
      refund_amount: refundAmount,
      message:
        refundAmount > 0
          ? `Pesanan dibatalkan. Refund Rp ${refundAmount.toLocaleString('id-ID')} akan diproses dalam 3-5 hari kerja.`
          : 'Pesanan dibatalkan.',
    },
  }
}

export async function submitReviewForUser(
  adminClient: AdminClient,
  userId: string,
  orderId: string,
  mitraId: string | null,
  input: { rating: unknown; comment: unknown },
  channel: 'web' | 'mobile',
): Promise<OrderActionResult<{ review: unknown }>> {
  const invalid = validateReviewInput(input.rating, input.comment)
  if (invalid) return { success: false, status: 400, error: invalid }
  const rating = input.rating as number
  const comment = typeof input.comment === 'string' ? input.comment.trim() : ''

  // Pesanan wajib milik user dan sudah selesai. Mitra diambil dari
  // pesanan di server; mitraId dari klien (web lama) hanya dicocokkan,
  // tidak pernah dipercaya sebagai tujuan ulasan.
  const { data: order, error: orderError } = await adminClient
    .from('orders')
    .select('id, user_id, status, mitra_id')
    .eq('id', orderId)
    .eq('user_id', userId)
    .eq('status', 'completed')
    .single()

  if (orderError || !order) {
    return { success: false, status: 404, error: 'Pesanan tidak ditemukan atau belum selesai.' }
  }
  // Mode otomatis: orders.mitra_id kosong, mitra bertugas ada di
  // segmen. Tujuan ulasan mitra segmen selesai pertama, diambil
  // server, mitraId klien hanya dicocokkan bila dikirim.
  let reviewMitraId: string | null = order.mitra_id ?? null
  if (!reviewMitraId) {
    const { data: segmentRows } = await adminClient
      .from('order_segments')
      .select('mitra_id, status, segment_index')
      .eq('order_id', orderId)
      .not('mitra_id', 'is', null)
      .order('segment_index', { ascending: true })
    const rows = (segmentRows ?? []) as { mitra_id: string; status: string }[]
    reviewMitraId = (rows.find((row) => row.status === 'selesai') ?? rows[0])?.mitra_id ?? null
  }
  if (!reviewMitraId || (mitraId !== null && reviewMitraId !== mitraId)) {
    return { success: false, status: 404, error: 'Pesanan tidak ditemukan atau belum selesai.' }
  }

  const { data: existingReview } = await adminClient
    .from('reviews')
    .select('id')
    .eq('order_id', orderId)
    .eq('user_id', userId)
    .maybeSingle()
  if (existingReview) {
    return { success: false, status: 409, error: 'Anda sudah memberikan review untuk pesanan ini.' }
  }

  const { data: review, error: createError } = await adminClient
    .from('reviews')
    .insert({
      order_id: orderId,
      user_id: userId,
      mitra_id: reviewMitraId,
      reviewer_role: 'user',
      rating,
      comment,
      status: 'published',
    })
    .select()
    .single()
  if (createError) throw createError

  // Rating mitra selalu dihitung server dari ulasan terpublikasi.
  await recalcMitraRating(adminClient, reviewMitraId)

  await adminClient.from('order_timeline').insert({
    order_id: orderId,
    event_type: 'reviewed',
    details: { rating, channel },
    triggered_by: 'user',
    created_by: userId,
  })

  return { success: true, status: 200, data: { review } }
}
