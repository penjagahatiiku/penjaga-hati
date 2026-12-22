import type { SupabaseClient } from '@supabase/supabase-js'

type AdminClient = SupabaseClient

export type RefundOrder = {
  id: string
  status: string
  total_amount: number | string | null
  package_id: string | null
  start_datetime: string | null
  created_at?: string | null
  expected_completion_time?: string | null
}

/**
 * Rumus refund pembatalan satu-satunya (ADR-0001 butir 6), dipakai cancel
 * oleh user, admin, dan owner agar tidak bercabang:
 *
 * - Basis = jumlah pembayaran terverifikasi (`payments.status='verified'`),
 *   bukan total order. Tidak ada pembayaran terverifikasi -> refund 0.
 * - Belum jalan: refund = persen setting `cancellation_refund_percentage`
 *   dari basis. Order berjalan (`in_progress`/`service_done`): diambil
 *   prorata jam tersisa dari `expected_completion_time`, dibatasi hasil
 *   persen di atas.
 * - Kompensasi jam pertama hanya untuk order yang BELUM jalan dan dibatalkan
 *   <24 jam sebelum `start_datetime`: dikurangi `price_per_unit` paket 1 jam,
 *   tidak boleh di bawah 0. Tidak menumpuk di atas prorata.
 */
export async function computeCancellationRefund(
  adminClient: AdminClient,
  order: RefundOrder,
): Promise<number> {
  const { data: payments } = await adminClient
    .from('payments')
    .select('amount, status')
    .eq('order_id', order.id)
    .eq('status', 'verified')
  const basis = (payments ?? []).reduce((acc, p) => acc + Number(p.amount ?? 0), 0)
  if (basis <= 0) return 0

  const { data: setting } = await adminClient
    .from('system_settings')
    .select('setting_value')
    .eq('setting_key', 'cancellation_refund_percentage')
    .maybeSingle()
  const pct = Math.min(100, Math.max(0, Number(setting?.setting_value ?? 100) || 0))
  let refundAmount = Math.round(basis * (pct / 100) * 100) / 100

  const running = ['in_progress', 'service_done'].includes(order.status)
  if (running) {
    const startMs = order.created_at ? new Date(order.created_at).getTime() : NaN
    const endMs = order.expected_completion_time ? new Date(order.expected_completion_time).getTime() : NaN
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      const remainingRatio = Math.min(1, Math.max(0, (endMs - Date.now()) / (endMs - startMs)))
      const prorata = Math.round(basis * remainingRatio * 100) / 100
      refundAmount = Math.min(refundAmount, prorata)
    }
    return refundAmount
  }

  const startMs = order.start_datetime ? new Date(order.start_datetime).getTime() : NaN
  if (Number.isFinite(startMs) && startMs - Date.now() < 24 * 60 * 60 * 1000 && order.package_id) {
    const { data: pkg } = await adminClient
      .from('service_packages')
      .select('price_per_unit')
      .eq('id', order.package_id)
      .maybeSingle()
    const firstHour = Number(pkg?.price_per_unit ?? 0)
    if (firstHour > 0) refundAmount = Math.max(0, refundAmount - firstHour)
  }

  return refundAmount
}
