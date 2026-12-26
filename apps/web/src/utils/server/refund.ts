import type { SupabaseClient } from '@supabase/supabase-js'
type AdminClient = SupabaseClient
export type RefundOrder = { id: string; status: string; total_amount: number|string|null; package_id: string|null; start_datetime: string|null; created_at?: string|null; expected_completion_time?: string|null; actual_completion_time?: string|null }
export type SegmentRefundInput = { status: string; starts_at: string; ends_at: string; customer_price_share: number|string }
const RUNNING = ['berangkat','tiba','berlangsung','serah_terima']
/** Refund per segmen (PR-12): selesai dibayar penuh (refund 0), berjalan
 * proporsional sisa waktu, belum jalan refund penuh share segmen. */
export function computeSegmentRefund(segments: SegmentRefundInput[], now = Date.now()): number {
  let total = 0
  for (const s of segments) {
    const share = Number(s.customer_price_share ?? 0)
    if (s.status === 'selesai' || s.status === 'batal') continue
    if (RUNNING.includes(s.status)) {
      const start = new Date(s.starts_at).getTime(), end = new Date(s.ends_at).getTime()
      const ratio = end > start ? Math.min(1, Math.max(0, (end - now) / (end - start))) : 0
      total += share * ratio
    } else total += share
  }
  return Math.round(total * 100) / 100
}
/** Refund order completed: hanya sengketa maks 24 jam, plafon 50% basis.
 * Angka final keputusan admin saat processed, tidak pernah 100% otomatis. */
export function completedRefundCap(basis: number, completedAt: string|null|undefined, now = Date.now()): number|null {
  const t = completedAt ? new Date(completedAt).getTime() : NaN
  if (!Number.isFinite(t) || now - t > 24*60*60*1000) return null
  return Math.round(basis * 0.5 * 100) / 100
}
export async function computeCancellationRefund(adminClient: AdminClient, order: RefundOrder): Promise<number> {
  const { data: payments } = await adminClient.from('payments').select('amount, status').eq('order_id', order.id).eq('status','verified')
  const basis = (payments ?? []).reduce((a,p)=>a+Number(p.amount??0),0)
  if (basis <= 0) return 0
  const { data: segments } = await adminClient.from('order_segments')
    .select('status, starts_at, ends_at, customer_price_share').eq('order_id', order.id)
  if (segments?.length) return Math.min(basis, computeSegmentRefund(segments as SegmentRefundInput[]))
  const { data: setting } = await adminClient.from('system_settings').select('setting_value')
    .eq('setting_key','cancellation_refund_percentage').maybeSingle()
  const pct = Math.min(100, Math.max(0, Number(setting?.setting_value ?? 100) || 0))
  return Math.round(basis * pct / 100 * 100) / 100
}
