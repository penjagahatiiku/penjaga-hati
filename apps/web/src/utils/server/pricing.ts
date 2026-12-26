/**
 * Satu rumus uang Penjaga Hati (Fase 1).
 * Harga customer dibaca dari service_packages.customer_price, tidak pernah
 * dikalikan durasi lagi. Komisi PT dan hak mitra diturunkan dari harga itu.
 */
export const COMMISSION_RATE = 15
export const MIN_DURATION_HOURS = 4

export type SegmentPlan = {
  segmentIndex: number
  hours: number
  customerPriceShare: number
  mitraEarning: number
}

export type PriceBreakdown = {
  customerPrice: number
  commissionRate: number
  commissionAmount: number
  mitraEarningTotal: number
  segments: SegmentPlan[]
}

/** Pola segmen: "8", "8+4", "8+8+8", atau "8x7" untuk 7 hari x 8 jam. */
export function parseShiftPattern(pattern: string): number[] {
  const clean = pattern.trim()
  const repeat = clean.match(/^(\d+(?:\.\d+)?)x(\d+)$/)
  if (repeat) {
    const hours = Number(repeat[1])
    const count = Number(repeat[2])
    if (!(hours > 0) || count < 1 || count > 31) throw new Error('Pola shift tidak valid.')
    return Array.from({ length: count }, () => hours)
  }
  const parts = clean.split('+').map((p) => Number(p.trim()))
  if (!parts.length || parts.some((h) => !(h > 0) || h > 24)) {
    throw new Error('Pola shift tidak valid.')
  }
  return parts
}

export function defaultShiftPattern(durationHours: number): string {
  if (durationHours === 56) return '8x7'
  const parts: number[] = []
  let rest = durationHours
  while (rest > 0) {
    const take = Math.min(8, rest)
    parts.push(take)
    rest -= take
  }
  return parts.join('+')
}

export function validatePackageInput(input: {
  durationHours: number
  customerPrice: number
  shiftPattern: string
}): string | null {
  if (!(input.durationHours >= MIN_DURATION_HOURS) || input.durationHours > 720) {
    return `Durasi paket minimal ${MIN_DURATION_HOURS} jam dan maksimal 720 jam.`
  }
  if (!(input.customerPrice > 0)) return 'Harga customer harus lebih dari 0.'
  let segments: number[]
  try {
    segments = parseShiftPattern(input.shiftPattern)
  } catch {
    return 'Pola shift tidak valid. Contoh: 8, 8+4, 8+8+8.'
  }
  const total = segments.reduce((a, b) => a + b, 0)
  // Paket 7 hari x 8 jam: durasi layanan 56 jam tersebar 7 hari.
  if (total !== input.durationHours) {
    return 'Jumlah jam pola shift harus sama dengan durasi paket.'
  }
  return null
}

/**
 * Bagi harga ke segmen proporsional jam. Pembulatan rupiah, sisa masuk
 * segmen terakhir agar jumlah segmen selalu persis total.
 */
export function buildPriceBreakdown(input: {
  customerPrice: number
  shiftPattern: string
  commissionRate?: number
}): PriceBreakdown {
  const customerPrice = Math.round(input.customerPrice)
  if (!(customerPrice > 0)) throw new Error('Harga customer harus lebih dari 0.')
  const commissionRate = input.commissionRate ?? COMMISSION_RATE
  const commissionAmount = Math.round((customerPrice * commissionRate) / 100)
  const mitraEarningTotal = customerPrice - commissionAmount
  const hours = parseShiftPattern(input.shiftPattern)
  const totalHours = hours.reduce((a, b) => a + b, 0)

  let allocatedPrice = 0
  let allocatedEarning = 0
  const segments = hours.map((h, i) => {
    const last = i === hours.length - 1
    const customerPriceShare = last
      ? customerPrice - allocatedPrice
      : Math.round((customerPrice * h) / totalHours)
    const mitraEarning = last
      ? mitraEarningTotal - allocatedEarning
      : Math.round((mitraEarningTotal * h) / totalHours)
    allocatedPrice += customerPriceShare
    allocatedEarning += mitraEarning
    return { segmentIndex: i + 1, hours: h, customerPriceShare, mitraEarning }
  })

  return { customerPrice, commissionRate, commissionAmount, mitraEarningTotal, segments }
}

/** Tangga harga terkunci pemilik 26 Des 2026. */
export const PRICE_LADDER = [
  { name: 'Pendampingan 4 Jam', durationHours: 4, customerPrice: 65_000, shiftPattern: '4' },
  { name: 'Pendampingan 8 Jam', durationHours: 8, customerPrice: 119_000, shiftPattern: '8' },
  { name: 'Pendampingan 12 Jam', durationHours: 12, customerPrice: 175_000, shiftPattern: '8+4' },
  { name: 'Pendampingan 24 Jam', durationHours: 24, customerPrice: 340_000, shiftPattern: '8+8+8' },
  { name: 'Pendampingan 7 Hari x 8 Jam', durationHours: 56, customerPrice: 749_000, shiftPattern: '8x7' },
] as const

export type SegmentStatus =
  | 'menunggu_mitra'
  | 'ditawarkan'
  | 'diterima'
  | 'berangkat'
  | 'tiba'
  | 'berlangsung'
  | 'serah_terima'
  | 'selesai'
  | 'batal'
  | 'tidak_datang'

const TRANSITIONS: Record<SegmentStatus, SegmentStatus[]> = {
  menunggu_mitra: ['ditawarkan', 'diterima', 'batal'],
  ditawarkan: ['diterima', 'menunggu_mitra', 'batal'],
  diterima: ['berangkat', 'menunggu_mitra', 'batal', 'tidak_datang'],
  berangkat: ['tiba', 'tidak_datang'],
  tiba: ['berlangsung'],
  berlangsung: ['serah_terima', 'selesai'],
  serah_terima: ['selesai'],
  selesai: [],
  batal: [],
  tidak_datang: ['menunggu_mitra', 'batal'],
}

export function canTransitionSegment(from: SegmentStatus, to: SegmentStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false
}
