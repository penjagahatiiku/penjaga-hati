import { describe, expect, it } from 'vitest'
import {
  parseOfferTimeoutMinutes,
  offerExpiresAt,
  isOfferExpired,
  strikeReasonFor,
  decideHandover,
  isHandoverChecklistComplete,
  handoverOverlapMinutes,
} from './offer'

const now = new Date('2026-12-27T01:00:00Z')

describe('kedaluwarsa tawaran', () => {
  it('timeout dari settings existing, default 30 bila kosong/ngawur', () => {
    expect(parseOfferTimeoutMinutes('15')).toBe(15)
    expect(parseOfferTimeoutMinutes(null)).toBe(30)
    expect(parseOfferTimeoutMinutes('0')).toBe(30)
    expect(parseOfferTimeoutMinutes('abc')).toBe(30)
  })
  it('offer_expires_at = offered_at + timeout', () => {
    expect(offerExpiresAt(now, 30).toISOString()).toBe('2026-12-27T01:30:00.000Z')
  })
  it('kedaluwarsa tepat di batas, belum sebelum batas', () => {
    const base = { offeredAt: now, offerExpiresAt: null, timeoutMinutes: 30 }
    expect(isOfferExpired({ ...base, now: new Date('2026-12-27T01:29:00Z') })).toBe(false)
    expect(isOfferExpired({ ...base, now: new Date('2026-12-27T01:30:00Z') })).toBe(true)
  })
  it('offer_expires_at tersimpan menang atas hitungan offered_at', () => {
    expect(
      isOfferExpired({
        now: new Date('2026-12-27T01:10:00Z'),
        offeredAt: now,
        offerExpiresAt: new Date('2026-12-27T01:05:00Z'),
        timeoutMinutes: 30,
      }),
    ).toBe(true)
  })
})

describe('strike adil', () => {
  const soon = new Date(now.getTime() + 2 * 60 * 60 * 1000)
  it('menolak tawaran tidak pernah strike, walau <24 jam', () => {
    expect(strikeReasonFor({ event: 'offer_rejected', startsAt: soon, now })).toBeNull()
  })
  it('tawaran kedaluwarsa tidak pernah strike', () => {
    expect(strikeReasonFor({ event: 'offer_expired', startsAt: soon, now })).toBeNull()
  })
  it('batal sepihak sesudah menerima <24 jam = late_cancel', () => {
    expect(strikeReasonFor({ event: 'cancel_after_accept', startsAt: soon, now })).toBe('late_cancel')
  })
  it('batal sesudah menerima >=24 jam tidak strike', () => {
    const far = new Date(now.getTime() + 48 * 60 * 60 * 1000)
    expect(strikeReasonFor({ event: 'cancel_after_accept', startsAt: far, now })).toBeNull()
  })
  it('no-show selalu strike', () => {
    expect(strikeReasonFor({ event: 'no_show', startsAt: soon, now })).toBe('no_show')
  })
})

describe('serah terima shift', () => {
  const endsAt = new Date('2026-12-27T09:00:00Z')
  const full = { kondisi_pasien: true, obat_terakhir: true, pesan_dokter_keluarga: true }
  it('segmen terakhir selesai seperti biasa', () => {
    expect(
      decideHandover({ now, currentEndsAt: endsAt, hasNextSegment: false, replacementCheckedInAt: null, checklist: null }),
    ).toEqual({ action: 'no_next_segment' })
  })
  it('tanpa check-in pengganti tidak bisa selesai; eskalasi mulai 15 menit sebelum akhir', () => {
    expect(
      decideHandover({ now: new Date('2026-12-27T08:30:00Z'), currentEndsAt: endsAt, hasNextSegment: true, replacementCheckedInAt: null, checklist: null }),
    ).toEqual({ action: 'blocked_no_checkin', escalate: false })
    expect(
      decideHandover({ now: new Date('2026-12-27T08:45:00Z'), currentEndsAt: endsAt, hasNextSegment: true, replacementCheckedInAt: null, checklist: null }),
    ).toEqual({ action: 'blocked_no_checkin', escalate: true })
    expect(
      decideHandover({ now: new Date('2026-12-27T09:10:00Z'), currentEndsAt: endsAt, hasNextSegment: true, replacementCheckedInAt: null, checklist: null }),
    ).toEqual({ action: 'blocked_no_checkin', escalate: true })
  })
  it('check-in tanpa checklist lengkap tetap terblokir', () => {
    expect(
      decideHandover({
        now: new Date('2026-12-27T08:50:00Z'),
        currentEndsAt: endsAt,
        hasNextSegment: true,
        replacementCheckedInAt: new Date('2026-12-27T08:45:00Z'),
        checklist: { kondisi_pasien: true },
      }),
    ).toEqual({ action: 'blocked_checklist', escalate: true })
  })
  it('check-in tumpang tindih 15 menit + checklist lengkap = siap', () => {
    const checkedIn = new Date('2026-12-27T08:45:00Z')
    expect(
      decideHandover({ now: checkedIn, currentEndsAt: endsAt, hasNextSegment: true, replacementCheckedInAt: checkedIn, checklist: full }),
    ).toEqual({ action: 'ready' })
    expect(handoverOverlapMinutes({ currentEndsAt: endsAt, replacementCheckedInAt: checkedIn })).toBe(15)
  })
  it('checklist minimal tiga butir', () => {
    expect(isHandoverChecklistComplete(full)).toBe(true)
    expect(isHandoverChecklistComplete({ ...full, obat_terakhir: false })).toBe(false)
    expect(isHandoverChecklistComplete(null)).toBe(false)
  })
})
