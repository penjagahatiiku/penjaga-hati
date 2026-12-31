/**
 * Kamus status satu sumber untuk web dan mobile (PR-21, Rencana
 * Finishing Bagian 5.4). Label Bahasa Indonesia di sini dipakai sama
 * persis di web customer/mitra/admin/owner, app customer/mitra, dan
 * pesan error server. Status internal tidak tampil mentah ke pengguna.
 *
 * Nilai lama tetap terbaca lewat pemetaan baca (accepted_by_mitra,
 * transit, istilah segmen Inggris Bagian 5.4), tetapi penulisan baru
 * memakai nilai kanonis: order memakai enum database yang hidup dan
 * segmen memakai istilah Indonesia yang sudah ditulis server
 * (menunggu_mitra, ditawarkan, diterima, berangkat, tiba, berlangsung,
 * serah_terima, selesai, tidak_datang, batal). Istilah lama `transit`
 * berhenti ditulis; ia hanya dipetakan saat membaca data lama.
 */

// ---------------------------------------------------------------- order

export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending_payment: 'Menunggu Pembayaran',
  verifying_payment: 'Pembayaran Sedang Diverifikasi',
  waiting_mitra: 'Mencari Mitra',
  accepted: 'Mitra Menerima',
  in_transit: 'Mitra dalam Perjalanan',
  arrived: 'Mitra Tiba di Rumah Sakit',
  in_progress: 'Pendampingan Berjalan',
  service_done: 'Menunggu Konfirmasi Selesai',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  disputed: 'Dalam Sengketa',
  rejected: 'Pesanan Ditolak',
  // Pemetaan baca data lama, jangan ditulis lagi:
  accepted_by_mitra: 'Mitra Menerima',
  transit: 'Mitra dalam Perjalanan',
  awaiting_verification: 'Pembayaran Sedang Diverifikasi',
}

/** Nilai order lama -> nilai kanonis yang ditulis sekarang. */
const LEGACY_ORDER_STATUS: Record<string, string> = {
  accepted_by_mitra: 'accepted',
  transit: 'in_transit',
  awaiting_verification: 'verifying_payment',
}

export function normalizeOrderStatus(status: string | null | undefined): string {
  if (!status) return ''
  return LEGACY_ORDER_STATUS[status] ?? status
}

export function orderStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Status Pesanan'
  return ORDER_STATUS_LABEL[status] ?? 'Status Pesanan'
}

/**
 * Satu definisi status order aktif (sedang berjalan) untuk web dan
 * mobile, termasuk verifikasi pembayaran dan sengketa yang masih
 * diproses. Status akhir (completed, cancelled, rejected) tidak aktif.
 */
export const ACTIVE_ORDER_STATUSES = [
  'pending_payment',
  'verifying_payment',
  'waiting_mitra',
  'accepted',
  'in_transit',
  'arrived',
  'in_progress',
  'service_done',
  'disputed',
] as const

export function isActiveOrderStatus(status: string | null | undefined): boolean {
  return (ACTIVE_ORDER_STATUSES as readonly string[]).includes(normalizeOrderStatus(status))
}

/** Status pesanan yang masih boleh dibatalkan customer. */
export const CANCELLABLE_ORDER_STATUSES = ['pending_payment', 'waiting_mitra', 'accepted'] as const

export function isCancellableOrderStatus(status: string | null | undefined): boolean {
  return (CANCELLABLE_ORDER_STATUSES as readonly string[]).includes(normalizeOrderStatus(status))
}

// --------------------------------------------------------------- segmen

export const SEGMENT_STATUS_LABEL: Record<string, string> = {
  // Nilai kanonis yang ditulis server:
  menunggu_mitra: 'Belum Ada Mitra',
  ditawarkan: 'Ditawarkan ke Mitra',
  diterima: 'Mitra Menerima',
  berangkat: 'Mitra dalam Perjalanan',
  tiba: 'Mitra Tiba di Rumah Sakit',
  berlangsung: 'Sedang Mendampingi',
  serah_terima: 'Serah Terima Shift',
  selesai: 'Shift Selesai',
  tidak_datang: 'Mitra Tidak Datang',
  batal: 'Shift Dibatalkan',
  // Turunan tampil saja (deriveSegmentDisplayStatus), tidak pernah
  // ditulis ke DB: mitra sudah menerima tetapi shift belum mulai.
  berikutnya: 'Shift Berikutnya',
  menunggu_pembayaran: 'Menunggu Verifikasi Pembayaran',
  // Pemetaan baca istilah Bagian 5.4 / data lama, jangan ditulis lagi:
  unassigned: 'Belum Ada Mitra',
  offered: 'Ditawarkan ke Mitra',
  accepted: 'Mitra Menerima',
  in_transit: 'Mitra dalam Perjalanan',
  transit: 'Mitra dalam Perjalanan',
  arrived: 'Mitra Tiba di Rumah Sakit',
  in_progress: 'Sedang Mendampingi',
  handover: 'Serah Terima Shift',
  completed: 'Shift Selesai',
  no_show: 'Mitra Tidak Datang',
  cancelled: 'Shift Dibatalkan',
}

const LEGACY_SEGMENT_STATUS: Record<string, string> = {
  unassigned: 'menunggu_mitra',
  offered: 'ditawarkan',
  accepted: 'diterima',
  in_transit: 'berangkat',
  transit: 'berangkat',
  arrived: 'tiba',
  in_progress: 'berlangsung',
  handover: 'serah_terima',
  completed: 'selesai',
  no_show: 'tidak_datang',
  cancelled: 'batal',
}

export function normalizeSegmentStatus(status: string | null | undefined): string {
  if (!status) return ''
  return LEGACY_SEGMENT_STATUS[status] ?? status
}

export function segmentStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Status Shift'
  return SEGMENT_STATUS_LABEL[status] ?? 'Status Shift'
}

/**
 * Status segmen yang ditampilkan, diturunkan dari status segmen +
 * status pesanan + jam mulai. Status segmen di DB bisa tertinggal
 * (tetap 'diterima'/'berlangsung' sesudah pesanan selesai) dan
 * segmen masa depan yang sudah diterima mitra bukan "sedang
 * berjalan". Urutan: akhir segmen sendiri menang, lalu akhir
 * pesanan, lalu masa depan.
 */
export function deriveSegmentDisplayStatus(input: {
  segmentStatus: string | null | undefined
  orderStatus?: string | null
  startsAt?: string | Date | null
  now?: Date
}): string {
  const segment = normalizeSegmentStatus(input.segmentStatus)
  if (!segment) return segment
  if (['selesai', 'batal', 'tidak_datang'].includes(segment)) return segment
  const order = normalizeOrderStatus(input.orderStatus)
  // Pilihan manual customer belum berarti mitra menerima: sebelum
  // pembayaran terverifikasi (order masih pending/verifying) segmen
  // ditawarkan/diterima lama tampil menunggu verifikasi pembayaran.
  if (
    ['pending_payment', 'verifying_payment'].includes(order) &&
    ['ditawarkan', 'diterima'].includes(segment)
  ) {
    return 'menunggu_pembayaran'
  }
  if (order === 'completed' || order === 'service_done') return 'selesai'
  if (order === 'cancelled' || order === 'rejected') return 'batal'
  const startsMs = input.startsAt ? new Date(input.startsAt).getTime() : Number.NaN
  const nowMs = (input.now ?? new Date()).getTime()
  if (
    Number.isFinite(startsMs) &&
    startsMs > nowMs &&
    ['diterima', 'berangkat', 'tiba', 'berlangsung', 'serah_terima'].includes(segment)
  ) {
    return 'berikutnya'
  }
  return segment
}

export type SegmentTimelineState = 'selesai' | 'berjalan' | 'berikutnya' | 'gagal'

/** Keadaan langkah timeline dari status tampil segmen. */
export function segmentTimelineState(displayStatus: string | null | undefined): SegmentTimelineState {
  switch (normalizeSegmentStatus(displayStatus)) {
    case 'selesai':
      return 'selesai'
    case 'batal':
    case 'tidak_datang':
      return 'gagal'
    case 'diterima':
    case 'berangkat':
    case 'tiba':
    case 'berlangsung':
    case 'serah_terima':
      return 'berjalan'
    default:
      // menunggu_mitra, ditawarkan, berikutnya (diterima tapi jam
      // mulai belum tiba): belum berjalan. 'diterima' yang lolos ke
      // sini jam mulainya sudah lewat, jadi dihitung berjalan.
      return 'berikutnya'
  }
}

/** Segmen yang masih berjalan atau menunggu mitra. */
export const ACTIVE_SEGMENT_STATUSES = [
  'menunggu_mitra',
  'ditawarkan',
  'diterima',
  'berangkat',
  'tiba',
  'berlangsung',
  'serah_terima',
] as const

export function isActiveSegmentStatus(status: string | null | undefined): boolean {
  return (ACTIVE_SEGMENT_STATUSES as readonly string[]).includes(normalizeSegmentStatus(status))
}

// ----------------------------------------------------------------- uang

export const PAYMENT_STATUS_LABEL: Record<string, string> = {
  pending: 'Menunggu Verifikasi',
  verified: 'Pembayaran Terverifikasi',
  rejected: 'Bukti Pembayaran Ditolak',
}

export function paymentStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Status Pembayaran'
  return PAYMENT_STATUS_LABEL[status] ?? 'Status Pembayaran'
}

export const REFUND_STATUS_LABEL: Record<string, string> = {
  pending: 'Refund Sedang Diproses',
  processed: 'Refund Terkirim',
}

export function refundStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Status Refund'
  return REFUND_STATUS_LABEL[status] ?? 'Status Refund'
}

export const WITHDRAWAL_STATUS_LABEL: Record<string, string> = {
  pending: 'Penarikan Menunggu Persetujuan',
  approved: 'Penarikan Disetujui',
  paid: 'Penarikan Terkirim',
  // Nilai yang benar-benar ditulis owner saat payout ditandai terkirim
  // (owner/actions.ts approveWithdrawal). Tanpa entri ini mitra melihat
  // badge generik "Status Penarikan" untuk penarikan yang sudah dibayar.
  completed: 'Penarikan Terkirim',
  rejected: 'Penarikan Ditolak, Saldo Kembali',
}

export function withdrawalStatusLabel(status: string | null | undefined): string {
  if (!status) return 'Status Penarikan'
  return WITHDRAWAL_STATUS_LABEL[status] ?? 'Status Penarikan'
}

// ------------------------------------------------------------ nada warna

/**
 * Nada warna badge status (PR-27, Bagian 5.2 dan 5.3). Label tetap
 * dari kamus di atas, nada hanya memilih pasangan warna token:
 * warning menunggu atau perlu tindakan, danger batal atau gagal,
 * success selesai atau terverifikasi, brand sedang berjalan,
 * neutral belum mulai. Warna tidak pernah berdiri sendiri, badge
 * selalu menampilkan label teksnya.
 */
export type StatusTone = 'warning' | 'danger' | 'success' | 'brand' | 'neutral'

const ORDER_STATUS_TONE: Record<string, StatusTone> = {
  pending_payment: 'warning',
  verifying_payment: 'warning',
  waiting_mitra: 'warning',
  accepted: 'brand',
  in_transit: 'brand',
  arrived: 'brand',
  in_progress: 'brand',
  service_done: 'warning',
  completed: 'success',
  cancelled: 'danger',
  disputed: 'danger',
  rejected: 'danger',
}

export function orderStatusTone(status: string | null | undefined): StatusTone {
  return ORDER_STATUS_TONE[normalizeOrderStatus(status)] ?? 'neutral'
}

const SEGMENT_STATUS_TONE: Record<string, StatusTone> = {
  menunggu_mitra: 'warning',
  ditawarkan: 'warning',
  diterima: 'brand',
  berangkat: 'brand',
  tiba: 'brand',
  berlangsung: 'brand',
  serah_terima: 'brand',
  selesai: 'success',
  tidak_datang: 'danger',
  batal: 'danger',
  berikutnya: 'neutral',
  menunggu_pembayaran: 'warning',
}

export function segmentStatusTone(status: string | null | undefined): StatusTone {
  return SEGMENT_STATUS_TONE[normalizeSegmentStatus(status)] ?? 'neutral'
}

const MONEY_STATUS_TONE: Record<string, StatusTone> = {
  pending: 'warning',
  verified: 'success',
  rejected: 'danger',
  processed: 'success',
  approved: 'brand',
  paid: 'success',
  completed: 'success',
}

export function moneyStatusTone(status: string | null | undefined): StatusTone {
  if (!status) return 'neutral'
  return MONEY_STATUS_TONE[status] ?? 'neutral'
}
