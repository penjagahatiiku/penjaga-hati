/**
 * Logika murni tawaran segmen, strike adil, dan serah terima (PR-18 Fase 4.3).
 * Status segmen existing dipertahankan: `ditawarkan` (belum disetujui mitra)
 * berbeda dari `diterima` (mitra sudah menyetujui). Kedaluwarsa tawaran
 * memakai setting existing `order_acceptance_timeout_minutes` (default 30).
 */

export const OFFER_TIMEOUT_SETTING_KEY = 'order_acceptance_timeout_minutes'
export const DEFAULT_OFFER_TIMEOUT_MINUTES = 30
/** Tumpang tindih serah terima: pengganti check-in sebelum mitra lama check-out. */
export const HANDOVER_OVERLAP_MINUTES = 15

export function parseOfferTimeoutMinutes(raw: string | null | undefined): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : DEFAULT_OFFER_TIMEOUT_MINUTES
}

export function offerExpiresAt(offeredAt: Date, timeoutMinutes: number): Date {
  return new Date(offeredAt.getTime() + timeoutMinutes * 60_000)
}

/** Tawaran kedaluwarsa bila batasnya (offer_expires_at, atau offered_at+timeout) lewat. */
export function isOfferExpired(input: {
  now: Date
  offeredAt: Date | null
  offerExpiresAt: Date | null
  timeoutMinutes: number
}): boolean {
  const expiry =
    input.offerExpiresAt ??
    (input.offeredAt ? offerExpiresAt(input.offeredAt, input.timeoutMinutes) : null)
  if (!expiry) return false
  return input.now.getTime() >= expiry.getTime()
}

export type StrikeEvent =
  | 'offer_rejected' // menolak tawaran yang belum diterima
  | 'offer_expired' // tawaran kedaluwarsa tanpa respons
  | 'cancel_after_accept' // batal sepihak sesudah menerima
  | 'no_show' // sudah menerima, tidak datang

/**
 * Strike adil: HANYA no-show atau batal sepihak sesudah menerima.
 * Menolak tawaran dan tawaran kedaluwarsa tidak pernah strike — mitra belum
 * berkomitmen, dan tawaran bisa saja tidak pernah terlihat.
 * Batal sesudah menerima hanya strike bila <24 jam sebelum mulai (ADR-0001);
 * no-show selalu strike.
 */
export function strikeReasonFor(input: {
  event: StrikeEvent
  startsAt: Date | null
  now: Date
}): 'late_cancel' | 'no_show' | null {
  if (input.event === 'offer_rejected' || input.event === 'offer_expired') return null
  if (input.event === 'no_show') return 'no_show'
  if (!input.startsAt) return null
  return input.startsAt.getTime() - input.now.getTime() < 24 * 60 * 60 * 1000
    ? 'late_cancel'
    : null
}

/** Checklist serah terima minimal yang wajib tercatat sebelum check-out. */
export const HANDOVER_CHECKLIST_KEYS = [
  'kondisi_pasien',
  'obat_terakhir',
  'pesan_dokter_keluarga',
] as const
export type HandoverChecklist = Record<(typeof HANDOVER_CHECKLIST_KEYS)[number], boolean>

export function isHandoverChecklistComplete(
  checklist: Partial<HandoverChecklist> | null | undefined,
): boolean {
  if (!checklist) return false
  return HANDOVER_CHECKLIST_KEYS.every((k) => checklist[k] === true)
}

export type HandoverDecision =
  | { action: 'no_next_segment' } // segmen terakhir: selesai seperti biasa
  | { action: 'ready' } // pengganti sudah check-in + checklist lengkap
  | { action: 'blocked_no_checkin'; escalate: boolean }
  | { action: 'blocked_checklist'; escalate: boolean }

/**
 * Gerbang serah terima shift. Ada segmen berikutnya => mitra berjalan tidak
 * bisa menyelesaikan segmennya sebelum pengganti check-in (target tumpang
 * tindih 15 menit sebelum segmen berjalan berakhir) dan checklist lengkap.
 * Eskalasi admin bila jendela tumpang tindih sudah mulai/lewat tanpa check-in.
 */
export function decideHandover(input: {
  now: Date
  currentEndsAt: Date
  hasNextSegment: boolean
  replacementCheckedInAt: Date | null
  checklist: Partial<HandoverChecklist> | null | undefined
}): HandoverDecision {
  if (!input.hasNextSegment) return { action: 'no_next_segment' }
  const overlapStartMs =
    input.currentEndsAt.getTime() - HANDOVER_OVERLAP_MINUTES * 60_000
  const escalate = input.now.getTime() >= overlapStartMs
  if (!input.replacementCheckedInAt) return { action: 'blocked_no_checkin', escalate }
  if (!isHandoverChecklistComplete(input.checklist)) {
    return { action: 'blocked_checklist', escalate }
  }
  return { action: 'ready' }
}

/** Menit tumpang tindih nyata antara check-in pengganti dan akhir segmen lama. */
export function handoverOverlapMinutes(input: {
  currentEndsAt: Date
  replacementCheckedInAt: Date
}): number {
  return Math.round(
    (input.currentEndsAt.getTime() - input.replacementCheckedInAt.getTime()) / 60_000,
  )
}
