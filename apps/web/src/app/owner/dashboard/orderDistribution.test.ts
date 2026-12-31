import { describe, expect, it } from 'vitest'
import { distributeOrderStatuses } from './orderDistribution'

const orders = (...statuses: (string | null)[]) => statuses.map((status) => ({ status }))

describe('distribusi status pesanan dashboard owner', () => {
  it('kasus uji staging 31 Des: mencari mitra + menunggu pembayaran = 2 menunggu dari total 3', () => {
    const dist = distributeOrderStatuses(orders('waiting_mitra', 'pending_payment', 'completed'))
    expect(dist).toEqual({ total: 3, pending: 2, active: 0, completed: 1, cancelled: 0 })
  })

  it('verifying_payment masuk menunggu, bukan hilang', () => {
    const dist = distributeOrderStatuses(orders('verifying_payment', 'waiting_mitra', 'completed'))
    expect(dist.pending).toBe(2)
    expect(dist.pending + dist.active + dist.completed + dist.cancelled).toBe(dist.total)
  })

  it('semua status enum terpetakan tepat satu ember', () => {
    const dist = distributeOrderStatuses(
      orders(
        'pending_payment', 'verifying_payment', 'waiting_mitra',
        'accepted', 'accepted_by_mitra', 'in_transit', 'arrived',
        'in_progress', 'service_done',
        'completed', 'cancelled', 'rejected',
      ),
    )
    expect(dist).toEqual({ total: 12, pending: 3, active: 6, completed: 1, cancelled: 2 })
  })

  it('status tak dikenal/null tetap terhitung agar jumlah ember = total', () => {
    const dist = distributeOrderStatuses(orders(null, 'status_baru', 'completed'))
    expect(dist.pending + dist.active + dist.completed + dist.cancelled).toBe(3)
  })

  it('tanpa pesanan semua nol', () => {
    expect(distributeOrderStatuses([])).toEqual({
      total: 0, pending: 0, active: 0, completed: 0, cancelled: 0,
    })
  })
})
