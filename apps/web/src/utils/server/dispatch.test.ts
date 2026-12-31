import { describe, it, expect } from 'vitest'
import {
  parseDispatchSettings,
  rankCandidates,
  isDistanceAllowed,
  decideDispatch,
  DEFAULT_DISPATCH_SETTINGS,
  type DispatchCandidate,
} from './dispatch'

const settings = DEFAULT_DISPATCH_SETTINGS
const cand = (p: Partial<DispatchCandidate>): DispatchCandidate => ({
  mitra_id: 'm',
  distance_km: 5,
  active_segments: 0,
  average_rating: null,
  total_reviews: 0,
  ...p,
})

describe('setting dispatch', () => {
  it('default masuk akal: kuota 2, jarak 15 km, coba ulang 5 menit s.d. 15 menit sebelum mulai', () => {
    const s = parseDispatchSettings([])
    expect(s.activeSegmentQuota).toBe(2)
    expect(s.maxDistanceKm).toBe(15)
    expect(s.retryIntervalMinutes).toBe(5)
    expect(s.retryUntilMinutesBeforeStart).toBe(15)
    expect(s.allowUnknownDistance).toBe(false)
  })
  it('nilai setting dibaca, nilai rusak jatuh ke default', () => {
    const s = parseDispatchSettings([
      { setting_key: 'dispatch_max_distance_km', setting_value: '25' },
      { setting_key: 'dispatch_active_segment_quota', setting_value: 'rusak' },
      { setting_key: 'dispatch_allow_unknown_distance', setting_value: 'true' },
      { setting_key: 'dispatch_retry_until_minutes_before_start', setting_value: '0' },
    ])
    expect(s.maxDistanceKm).toBe(25)
    expect(s.activeSegmentQuota).toBe(2)
    expect(s.allowUnknownDistance).toBe(true)
    expect(s.retryUntilMinutesBeforeStart).toBe(0)
  })
})

describe('urutan kandidat: jarak, lalu beban, lalu rating nyata', () => {
  it('jarak terdekat menang walau beban dan rating kalah', () => {
    const ranked = rankCandidates([
      cand({ mitra_id: 'jauh', distance_km: 10, active_segments: 0, average_rating: 5 }),
      cand({ mitra_id: 'dekat', distance_km: 2, active_segments: 1, average_rating: 3 }),
    ])
    expect(ranked[0].mitra_id).toBe('dekat')
  })
  it('jarak sama: beban tersedikit, lalu rating nyata tertinggi', () => {
    const ranked = rankCandidates([
      cand({ mitra_id: 'sibuk', active_segments: 1, average_rating: 5 }),
      cand({ mitra_id: 'ringan-rating-rendah', active_segments: 0, average_rating: 4 }),
      cand({ mitra_id: 'ringan-rating-tinggi', active_segments: 0, average_rating: 4.8 }),
    ])
    expect(ranked.map((c) => c.mitra_id)).toEqual([
      'ringan-rating-tinggi',
      'ringan-rating-rendah',
      'sibuk',
    ])
  })
  it('tanpa ulasan (rating null) di belakang rating nyata, jarak tak diketahui paling akhir', () => {
    const ranked = rankCandidates([
      cand({ mitra_id: 'tanpa-jarak', distance_km: null, average_rating: 5 }),
      cand({ mitra_id: 'tanpa-ulasan', average_rating: null }),
      cand({ mitra_id: 'berulasan', average_rating: 3.5 }),
    ])
    expect(ranked.map((c) => c.mitra_id)).toEqual(['berulasan', 'tanpa-ulasan', 'tanpa-jarak'])
  })
})

describe('gerbang jarak jujur', () => {
  it('jarak di atas batas ditolak, di dalam batas diterima', () => {
    expect(isDistanceAllowed(15, settings)).toBe(true)
    expect(isDistanceAllowed(15.1, settings)).toBe(false)
  })
  it('jarak tak diketahui ditolak kecuali kebijakan settings mengizinkan', () => {
    expect(isDistanceAllowed(null, settings)).toBe(false)
    expect(isDistanceAllowed(null, { ...settings, allowUnknownDistance: true })).toBe(true)
  })
})

describe('jendela coba ulang dan exhausted', () => {
  const startsAt = new Date('2026-12-26T10:00:00Z')
  const decide = (nowIso: string, candidateCount: number, nextRetryAt: Date | null = null) =>
    decideDispatch({
      now: new Date(nowIso),
      startsAt,
      nextRetryAt,
      exhaustedAt: null,
      candidateCount,
      settings,
    })

  it('segmen mulai 30 menit lagi dengan kandidat tersedia ditawarkan, bukan exhausted', () => {
    expect(decide('2026-12-26T09:30:00Z', 1)).toEqual({ action: 'offer' })
  })
  it('tanpa kandidat jauh sebelum mulai: coba ulang berkala, bukan exhausted', () => {
    expect(decide('2026-12-26T08:00:00Z', 0)).toEqual({
      action: 'retry_later',
      nextRetryAt: '2026-12-26T08:05:00.000Z',
    })
  })
  it('mitra online sesudah percobaan pertama tetap ditawari pada coba ulang', () => {
    expect(decide('2026-12-26T08:05:00Z', 2)).toEqual({ action: 'offer' })
  })
  it('belum waktunya coba ulang: tunggu', () => {
    expect(decide('2026-12-26T08:02:00Z', 0, new Date('2026-12-26T08:05:00Z'))).toEqual({
      action: 'wait_retry',
      nextRetryAt: '2026-12-26T08:05:00.000Z',
    })
  })
  it('coba ulang terakhir dijadwalkan tepat di batas jendela (15 menit sebelum mulai)', () => {
    expect(decide('2026-12-26T09:43:00Z', 0)).toEqual({
      action: 'retry_later',
      nextRetryAt: '2026-12-26T09:45:00.000Z',
    })
  })
  it('exhausted hanya sesudah jendela habis dan percobaan terakhir tanpa kandidat', () => {
    expect(decide('2026-12-26T09:45:00Z', 0)).toEqual({ action: 'exhaust' })
    expect(decide('2026-12-26T09:50:00Z', 1)).toEqual({ action: 'offer' })
  })
  it('percobaan segera sesudah verifikasi: segmen mulai berhari-hari lagi tetap ditawarkan bila ada kandidat', () => {
    // Verifikasi 31 Des, segmen mulai 3 Jan (>1 jam, jauh di masa depan):
    // percobaan pertama tidak boleh ditunda jendela retry.
    expect(
      decideDispatch({
        now: new Date('2026-12-31T08:00:00Z'),
        startsAt: new Date('2027-01-03T01:00:00Z'),
        nextRetryAt: null,
        exhaustedAt: null,
        candidateCount: 1,
        settings,
        immediateAttempt: true,
      }),
    ).toEqual({ action: 'offer' })
  })
  it('percobaan segera tanpa kandidat layak: exhausted ke antrean admin, bukan menunggu diam-diam', () => {
    expect(
      decideDispatch({
        now: new Date('2026-12-31T08:00:00Z'),
        startsAt: new Date('2027-01-04T01:00:00Z'),
        nextRetryAt: null,
        exhaustedAt: null,
        candidateCount: 0,
        settings,
        immediateAttempt: true,
      }),
    ).toEqual({ action: 'exhaust' })
  })
  it('percobaan segera mengabaikan jadwal coba ulang yang belum jatuh tempo', () => {
    const base = {
      now: new Date('2026-12-26T08:02:00Z'),
      startsAt,
      nextRetryAt: new Date('2026-12-26T08:05:00Z'),
      exhaustedAt: null,
      settings,
      immediateAttempt: true,
    }
    expect(decideDispatch({ ...base, candidateCount: 1 })).toEqual({ action: 'offer' })
    expect(decideDispatch({ ...base, candidateCount: 0 })).toEqual({ action: 'exhaust' })
  })
  it('tanpa percobaan segera, segmen masa depan jauh tanpa kandidat tetap retry berkala (jalur cron)', () => {
    expect(
      decideDispatch({
        now: new Date('2026-12-31T08:00:00Z'),
        startsAt: new Date('2027-01-03T01:00:00Z'),
        nextRetryAt: null,
        exhaustedAt: null,
        candidateCount: 0,
        settings,
      }),
    ).toEqual({ action: 'retry_later', nextRetryAt: '2026-12-31T08:05:00.000Z' })
  })
  it('segmen sudah exhausted tidak dicoba lagi oleh mesin', () => {
    expect(
      decideDispatch({
        now: new Date('2026-12-26T08:00:00Z'),
        startsAt,
        nextRetryAt: null,
        exhaustedAt: new Date('2026-12-26T07:00:00Z'),
        candidateCount: 3,
        settings,
      }),
    ).toEqual({ action: 'skip_exhausted' })
  })
})
