import type { SupabaseClient } from '@supabase/supabase-js'

type AdminClient = SupabaseClient

export type OwnerFinanceTotals = {
  totalCommissions: number
  totalRefundsProcessed: number
  totalMitraLiability: number
}

/**
 * Total keuangan owner dari satu sumber (ADR-0001):
 * komisi = snapshot per order ber-payment `verified` (rate beku saat booking,
 * fallback 15% hanya untuk order lama tanpa snapshot); refund = yang sudah
 * dieksekusi; liabilitas = saldo mitra tertahan (informasi, bukan biaya).
 */
export async function getOwnerFinanceTotals(adminClient: AdminClient): Promise<OwnerFinanceTotals> {
  const { data: snapshotOrders } = await adminClient
    .from('orders')
    .select('total_amount, commission_rate, payments!inner(status)')
    .eq('payments.status', 'verified')
  const totalCommissions = (snapshotOrders ?? []).reduce((acc, o) => {
    const rate = o.commission_rate != null ? Number(o.commission_rate) : 15
    return acc + (Number(o.total_amount) * rate) / 100
  }, 0)

  const { data: cancellations } = await adminClient
    .from('order_cancellations')
    .select('refund_amount')
    .eq('refund_status', 'processed')
  const totalRefundsProcessed = (cancellations ?? []).reduce(
    (acc, c) => acc + Number(c.refund_amount || 0),
    0,
  )

  const { data: mitraBalances } = await adminClient.from('mitras').select('balance')
  const totalMitraLiability = (mitraBalances ?? []).reduce((acc, m) => acc + Number(m.balance || 0), 0)

  return { totalCommissions, totalRefundsProcessed, totalMitraLiability }
}
