import type { SupabaseClient } from '@supabase/supabase-js'
import { computeOwnerFinance } from './finance'

type AdminClient = SupabaseClient

export type OwnerFinanceTotals = {
  omzet: number
  totalCommissions: number
  totalRefundsProcessed: number
  totalMitraLiability: number
}

/**
 * Satu sumber angka owner (Fase 1): snapshot harga order terverifikasi dan
 * tidak batal, refund processed, liabilitas dari jumlah mitra_ledger.
 */
export async function getOwnerFinanceTotals(adminClient: AdminClient): Promise<OwnerFinanceTotals> {
  const { data: orders } = await adminClient
    .from('orders')
    .select('status, total_amount, customer_price_snapshot, commission_amount_snapshot, commission_rate, payments(status)')
  const financeOrders = (orders ?? []).map((o: Record<string, unknown>) => {
    const payments = Array.isArray(o.payments) ? o.payments : o.payments ? [o.payments] : []
    return {
      status: String(o.status),
      customerPriceSnapshot: o.customer_price_snapshot != null ? Number(o.customer_price_snapshot) : null,
      totalAmount: Number(o.total_amount || 0),
      commissionAmountSnapshot: o.commission_amount_snapshot != null ? Number(o.commission_amount_snapshot) : null,
      commissionRate: o.commission_rate != null ? Number(o.commission_rate) : null,
      paymentVerified: payments.some((p: { status?: string }) => p.status === 'verified'),
    }
  })

  const { data: cancellations } = await adminClient
    .from('order_cancellations')
    .select('refund_amount')
    .eq('refund_status', 'processed')

  const { data: ledger } = await adminClient.from('mitra_ledger').select('amount')

  return computeOwnerFinance({
    orders: financeOrders,
    refundsProcessed: (cancellations ?? []).map((c) => Number(c.refund_amount || 0)),
    ledgerAmounts: (ledger ?? []).map((l) => Number(l.amount || 0)),
  })
}
