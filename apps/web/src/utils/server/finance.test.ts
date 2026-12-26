import { describe, expect, it } from 'vitest'
import { computeOwnerFinance, ledgerBalance } from './finance'

describe('rekonsiliasi owner', () => {
  it('batal-lunas tidak masuk omzet, refund processed mengurangi', () => {
    const r = computeOwnerFinance({
      orders: [
        { status: 'completed', customerPriceSnapshot: 119_000, totalAmount: 119_000, commissionAmountSnapshot: 17_850, commissionRate: 15, paymentVerified: true },
        { status: 'cancelled', customerPriceSnapshot: 7_500_000, totalAmount: 7_500_000, commissionAmountSnapshot: 1_125_000, commissionRate: 15, paymentVerified: true },
        { status: 'pending_payment', customerPriceSnapshot: 65_000, totalAmount: 65_000, commissionAmountSnapshot: 9_750, commissionRate: 15, paymentVerified: false },
      ],
      refundsProcessed: [10_000],
      ledgerAmounts: [101_150, -50_000],
    })
    expect(r.omzet).toBe(109_000)
    expect(r.totalCommissions).toBe(17_850)
    expect(r.totalMitraLiability).toBe(51_150)
  })
  it('saldo ledger adalah jumlah baris', () => {
    expect(ledgerBalance([55_250, 101_150, -100_000])).toBe(56_400)
  })
})
