/**
 * Logika murni auto-dispatch per segmen (PR-16 Fase 4).
 * Kebijakan angka hidup di system_settings; default di sini hanya cadangan
 * bila setting belum terpasang. Keputusan pemilik 26 Des 2026: urutan
 * kandidat jarak -> beban -> rating nyata; otomatis gagal -> admin memilih.
 */

export type DispatchSettings = {
  maxDistanceKm: number
  activeSegmentQuota: number
  retryIntervalMinutes: number
  retryUntilMinutesBeforeStart: number
  allowUnknownDistance: boolean
  gpsMaxAgeMinutes: number
}

export const DISPATCH_SETTING_KEYS = [
  'dispatch_max_distance_km',
  'dispatch_active_segment_quota',
  'dispatch_retry_interval_minutes',
  'dispatch_retry_until_minutes_before_start',
  'dispatch_allow_unknown_distance',
  'dispatch_gps_max_age_minutes',
] as const

export const DEFAULT_DISPATCH_SETTINGS: DispatchSettings = {
  maxDistanceKm: 15,
  activeSegmentQuota: 2,
  retryIntervalMinutes: 5,
  retryUntilMinutesBeforeStart: 15,
  allowUnknownDistance: false,
  gpsMaxAgeMinutes: 15,
}

function positiveNumber(raw: string | undefined, fallback: number): number {
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

export function parseDispatchSettings(
  rows: Array<{ setting_key: string; setting_value: string | null }> | null | undefined,
): DispatchSettings {
  const map = new Map((rows ?? []).map((r) => [r.setting_key, r.setting_value ?? undefined]))
  const d = DEFAULT_DISPATCH_SETTINGS
  return {
    maxDistanceKm: positiveNumber(map.get('dispatch_max_distance_km'), d.maxDistanceKm),
    activeSegmentQuota: Math.max(
      1,
      Math.floor(positiveNumber(map.get('dispatch_active_segment_quota'), d.activeSegmentQuota)),
    ),
    retryIntervalMinutes: positiveNumber(
      map.get('dispatch_retry_interval_minutes'),
      d.retryIntervalMinutes,
    ),
    retryUntilMinutesBeforeStart: Math.max(
      0,
      Number(map.get('dispatch_retry_until_minutes_before_start')) >= 0 &&
        map.get('dispatch_retry_until_minutes_before_start') !== undefined
        ? Number(map.get('dispatch_retry_until_minutes_before_start'))
        : d.retryUntilMinutesBeforeStart,
    ),
    allowUnknownDistance: map.get('dispatch_allow_unknown_distance') === 'true',
    gpsMaxAgeMinutes: positiveNumber(map.get('dispatch_gps_max_age_minutes'), d.gpsMaxAgeMinutes),
  }
}

export type DispatchCandidate = {
  mitra_id: string
  /** null = jarak tidak diketahui (RS tanpa koordinat / GPS basi). Tidak dikarang. */
  distance_km: number | string | null
  active_segments: number
  /** null = belum ada ulasan nyata. */
  average_rating: number | string | null
  total_reviews: number
}

/** Jarak diketahui harus dalam batas; jarak tak diketahui hanya bila kebijakan mengizinkan. */
export function isDistanceAllowed(
  distanceKm: number | null,
  settings: DispatchSettings,
): boolean {
  if (distanceKm === null) return settings.allowUnknownDistance
  return distanceKm <= settings.maxDistanceKm
}

/** Urutan kandidat: jarak terdekat, beban tersedikit, rating nyata tertinggi. */
export function rankCandidates(candidates: DispatchCandidate[]): DispatchCandidate[] {
  const num = (v: number | string | null) => (v === null ? null : Number(v))
  return [...candidates].sort((a, b) => {
    const da = num(a.distance_km)
    const db = num(b.distance_km)
    if (da === null && db !== null) return 1
    if (da !== null && db === null) return -1
    if (da !== null && db !== null && da !== db) return da - db
    if (a.active_segments !== b.active_segments) return a.active_segments - b.active_segments
    const ra = num(a.average_rating)
    const rb = num(b.average_rating)
    if (ra === null && rb !== null) return 1
    if (ra !== null && rb === null) return -1
    if (ra !== null && rb !== null && ra !== rb) return rb - ra
    return b.total_reviews - a.total_reviews
  })
}

export type DispatchDecision =
  | { action: 'skip_exhausted' }
  | { action: 'wait_retry'; nextRetryAt: string }
  | { action: 'offer' }
  | { action: 'retry_later'; nextRetryAt: string }
  | { action: 'exhaust' }

/**
 * Keputusan satu percobaan dispatch segmen.
 * - Segmen mulai <1 jam lagi tetap dicoba; exhausted hanya sesudah jendela
 *   coba (sampai `retryUntilMinutesBeforeStart` sebelum mulai) habis DAN
 *   percobaan pada/lewat batas itu tidak menemukan kandidat.
 * - Kandidat ditemukan kapan pun (termasuk sesudah segmen mulai) -> tawarkan.
 * - Percobaan berikutnya dijadwalkan interval dari sekarang, tidak melewati
 *   batas jendela agar percobaan terakhir tepat di batas tetap terjadi.
 * - `immediateAttempt` (percobaan yang dipicu verifikasi pembayaran):
 *   jalan sekarang juga walau segmen mulai jauh (>1 jam / berhari-hari)
 *   dan walau jadwal coba ulang belum jatuh tempo. Bila tidak ada
 *   kandidat layak (mis. jarak/GPS tidak diketahui sehingga kandidat
 *   tersaring kebijakan jarak), segmen langsung exhausted masuk antrean
 *   admin dengan alasan jujur — bukan retry_later yang menunggu
 *   diam-diam dan tidak terlihat admin bila cron tidak berjalan.
 *   Admin tetap bisa menugaskan manual dari antrean itu.
 */
export function decideDispatch(input: {
  now: Date
  startsAt: Date
  nextRetryAt: Date | null
  exhaustedAt: Date | null
  candidateCount: number
  settings: DispatchSettings
  immediateAttempt?: boolean
}): DispatchDecision {
  if (input.exhaustedAt) return { action: 'skip_exhausted' }
  const nowMs = input.now.getTime()
  const cutoffMs =
    input.startsAt.getTime() - input.settings.retryUntilMinutesBeforeStart * 60_000
  const windowOpen = nowMs < cutoffMs

  // Belum waktunya coba ulang dan jendela masih terbuka: tunggu.
  // Bila jendela sudah tutup, percobaan terakhir jalan sekarang juga.
  // Percobaan segera sesudah verifikasi tidak menunggu jadwal coba ulang.
  if (
    !input.immediateAttempt &&
    windowOpen &&
    input.nextRetryAt &&
    input.nextRetryAt.getTime() > nowMs
  ) {
    return { action: 'wait_retry', nextRetryAt: input.nextRetryAt.toISOString() }
  }
  if (input.candidateCount > 0) return { action: 'offer' }
  if (!windowOpen || input.immediateAttempt) return { action: 'exhaust' }
  const nextMs = Math.min(
    nowMs + input.settings.retryIntervalMinutes * 60_000,
    cutoffMs,
  )
  return { action: 'retry_later', nextRetryAt: new Date(nextMs).toISOString() }
}
