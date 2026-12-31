import { describe, expect, it } from 'vitest'
import { checkMitraStepTimeGate } from './mitraStepGate'

// Shift 2 Jan 2027 08.00 WIB = 01.00 UTC.
const shift = new Date('2027-01-02T01:00:00.000Z')
const gate = (newStatus: string, nowIso: string, careStartedAt: Date | null = null) =>
  checkMitraStepTimeGate({ newStatus, now: new Date(nowIso), shiftStartsAt: shift, careStartedAt })

describe('gerbang waktu langkah mitra', () => {
  it('kasus staging 31 Des: shift 2 Jan tidak bisa dijalankan 31 Des', () => {
    const result = gate('in_transit', '2026-12-31T08:00:00.000Z')
    expect(result.allowed).toBe(false)
    if (!result.allowed) {
      expect(result.error).toContain('2 Januari 2027')
      expect(result.error).toContain('08.00')
      expect(result.error).toContain('2 jam')
    }
    expect(gate('arrived', '2026-12-31T08:00:00.000Z').allowed).toBe(false)
    expect(gate('in_progress', '2026-12-31T08:00:00.000Z').allowed).toBe(false)
  })

  it('mulai perjalanan tepat 2 jam sebelum shift boleh, semenit lebih awal tidak', () => {
    expect(gate('in_transit', '2027-01-01T23:00:00.000Z').allowed).toBe(true)
    expect(gate('in_transit', '2027-01-01T22:59:00.000Z').allowed).toBe(false)
  })

  it('tiba/mulai pendampingan tepat 30 menit sebelum shift boleh, lebih awal tidak', () => {
    expect(gate('arrived', '2027-01-02T00:30:00.000Z').allowed).toBe(true)
    expect(gate('arrived', '2027-01-02T00:29:00.000Z').allowed).toBe(false)
    expect(gate('in_progress', '2027-01-02T00:30:00.000Z').allowed).toBe(true)
    const early = gate('in_progress', '2027-01-01T23:30:00.000Z')
    expect(early.allowed).toBe(false)
    if (!early.allowed) expect(early.error).toContain('30 menit')
  })

  it('terlambat tetap boleh (gerbang hanya batas paling awal)', () => {
    expect(gate('in_transit', '2027-01-02T03:00:00.000Z').allowed).toBe(true)
    expect(gate('in_progress', '2027-01-02T03:00:00.000Z').allowed).toBe(true)
  })

  it('selesaikan butuh mulai pendampingan tercatat dan tidak mendahuluinya', () => {
    expect(gate('service_done', '2027-01-02T02:00:00.000Z', null).allowed).toBe(false)
    const started = new Date('2027-01-02T01:05:00.000Z')
    expect(gate('service_done', '2027-01-02T01:04:00.000Z', started).allowed).toBe(false)
    expect(gate('service_done', '2027-01-02T01:05:00.000Z', started).allowed).toBe(true)
    expect(gate('service_done', '2027-01-02T09:00:00.000Z', started).allowed).toBe(true)
  })

  it('tanpa jadwal shift diketahui, langkah awal tidak dikunci (data lama)', () => {
    const result = checkMitraStepTimeGate({
      newStatus: 'in_transit',
      now: new Date('2026-12-31T08:00:00.000Z'),
      shiftStartsAt: null,
      careStartedAt: null,
    })
    expect(result.allowed).toBe(true)
  })

  it('accepted tidak digerbang waktu', () => {
    expect(gate('accepted', '2026-12-31T08:00:00.000Z').allowed).toBe(true)
  })
})
