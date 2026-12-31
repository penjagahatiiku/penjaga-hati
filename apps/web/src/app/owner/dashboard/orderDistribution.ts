/**
 * Derivasi distribusi status pesanan dashboard owner.
 * Semua nilai enum order_status harus masuk tepat satu ember agar
 * jumlah ember selalu sama dengan total pesanan (temuan uji staging
 * 31 Des 2026: verifying_payment/service_done/rejected sebelumnya
 * tidak terhitung di ember mana pun).
 */
export type OrderDistribution = {
  total: number
  /** Menunggu pembayaran, verifikasi pembayaran, atau mitra. */
  pending: number
  /** Mitra sudah ditugaskan sampai menunggu konfirmasi selesai. */
  active: number
  completed: number
  /** Dibatalkan atau ditolak. */
  cancelled: number
}

const PENDING_STATUSES = ['pending_payment', 'verifying_payment', 'waiting_mitra']
const ACTIVE_STATUSES = [
  'accepted',
  'accepted_by_mitra',
  'in_transit',
  'arrived',
  'in_progress',
  'service_done',
]
const CANCELLED_STATUSES = ['cancelled', 'rejected']

export function distributeOrderStatuses(
  orders: ReadonlyArray<{ status: string | null }>,
): OrderDistribution {
  const dist: OrderDistribution = {
    total: orders.length,
    pending: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
  }
  for (const order of orders) {
    const status = order.status ?? ''
    if (PENDING_STATUSES.includes(status)) dist.pending += 1
    else if (ACTIVE_STATUSES.includes(status)) dist.active += 1
    else if (status === 'completed') dist.completed += 1
    else if (CANCELLED_STATUSES.includes(status)) dist.cancelled += 1
    // Status tak dikenal dihitung sebagai menunggu agar total tetap
    // terjelaskan, bukan hilang diam-diam dari distribusi.
    else dist.pending += 1
  }
  return dist
}
