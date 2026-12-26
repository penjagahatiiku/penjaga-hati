/**
 * Rekonsiliasi satu sumber (Fase 1 PR-09).
 * Omzet owner = customer_price snapshot order pembayaran terverifikasi dan
 * tidak batal, dikurangi refund processed. Batal-lunas tidak masuk omzet.
 * Komisi dari snapshot, saldo mitra dari jumlah ledger.
 */
export type FinanceOrder = {
  status: string
  customerPriceSnapshot: number | null
  totalAmount: number
  commissionAmountSnapshot: number | null
  commissionRate: number | null
  paymentVerified: boolean
}

export function computeOwnerFinance(input: {
  orders: FinanceOrder[]
  refundsProcessed: number[]
  ledgerAmounts: number[]
}) {
  let omzet = 0
  let commissions = 0
  for (const o of input.orders) {
    if (!o.paymentVerified || o.status === 'cancelled') continue
    const price = o.customerPriceSnapshot ?? o.totalAmount
    omzet += price
    commissions +=
      o.commissionAmountSnapshot ?? Math.round((price * (o.commissionRate ?? 15)) / 100)
  }
  const refunds = input.refundsProcessed.reduce((a, b) => a + b, 0)
  return {
    omzet: omzet - refunds,
    totalCommissions: commissions,
    totalRefundsProcessed: refunds,
    totalMitraLiability: input.ledgerAmounts.reduce((a, b) => a + b, 0),
  }
}

export function ledgerBalance(amounts: number[]): number {
  return amounts.reduce((a, b) => a + b, 0)
}
