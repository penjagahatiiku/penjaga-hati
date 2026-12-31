import { describe, it, expect } from 'vitest'
import {
  parseEscalationSettings,
  queueAgeMinutes,
  slaState,
  formatWaitAge,
  decideEscalation,
} from './escalation'

const exhaustedAt = new Date('2026-12-26T08:00:00Z')
const startsAt = new Date('2026-12-26T12:00:00Z')

describe('setting eskalasi', () => {
  it('default: pengingat 30 menit, SLA 60 menit, nomor WA kosong (fallback CS existing)', () => {
    const s = parseEscalationSettings([])
    expect(s.escalationIntervalMinutes).toBe(30)
    expect(s.exhaustedSlaMinutes).toBe(60)
    expect(s.adminWaNumbers).toEqual([])
  })
  it('nomor WA piket dibersihkan dan didedupe, nomor pendek dibuang', () => {
    const s = parseEscalationSettings([
      {
        setting_key: 'dispatch_admin_wa_numbers',
        setting_value: '+62 812-3456-7890, 6281234567890, 123',
      },
    ])
    expect(s.adminWaNumbers).toEqual(['6281234567890'])
  })
})

describe('umur tunggu dan SLA antrean', () => {
  it('umur dihitung sejak pembayaran terverifikasi, tidak negatif', () => {
    expect(queueAgeMinutes(exhaustedAt, new Date('2026-12-26T09:30:00Z'))).toBe(90)
    expect(queueAgeMinutes(exhaustedAt, new Date('2026-12-26T07:00:00Z'))).toBe(0)
  })
  it('dalam SLA, lewat SLA, dan segmen sudah mulai dibedakan', () => {
    const at = (iso: string) => slaState({ slaStartAt: exhaustedAt, startsAt, now: new Date(iso), slaMinutes: 60 })
    expect(at('2026-12-26T08:30:00Z')).toBe('dalam_sla')
    expect(at('2026-12-26T09:01:00Z')).toBe('lewat_sla')
    expect(at('2026-12-26T12:00:00Z')).toBe('segmen_sudah_mulai')
  })
  it('format umur Bahasa Indonesia', () => {
    expect(formatWaitAge(45)).toBe('45 menit')
    expect(formatWaitAge(125)).toBe('2 jam 5 menit')
    expect(formatWaitAge(120)).toBe('2 jam')
    expect(formatWaitAge(60 * 28)).toBe('1 hari 4 jam')
  })
})

describe('eskalasi tanpa spam', () => {
  const decide = (nowIso: string, level: number, notifiedAt: Date | null, last: Date | null) =>
    decideEscalation({
      notifiedAt,
      lastEscalatedAt: last,
      escalationLevel: level,
      now: new Date(nowIso),
      intervalMinutes: 30,
    })

  it('segmen exhausted baru: satu notifikasi awal', () => {
    expect(decide('2026-12-26T08:01:00Z', 0, null, null)).toEqual({ notify: 'awal', level: 1 })
  })
  it('cron berikutnya sebelum jeda lewat: diam', () => {
    expect(decide('2026-12-26T08:15:00Z', 1, exhaustedAt, exhaustedAt)).toEqual({ notify: null })
  })
  it('pengingat bertingkat sesudah jeda settings lewat', () => {
    expect(decide('2026-12-26T08:30:00Z', 1, exhaustedAt, exhaustedAt)).toEqual({
      notify: 'pengingat',
      level: 2,
    })
    expect(
      decide('2026-12-26T09:05:00Z', 2, exhaustedAt, new Date('2026-12-26T08:30:00Z')),
    ).toEqual({ notify: 'pengingat', level: 3 })
  })
})
