import { describe, expect, it } from 'vitest'
import {
  packageBookingHref,
  packageDurationLabel,
  packageOrderLabel,
  packageShiftLabel,
  sortPackages,
  startingPackage,
  type PublicPackage,
} from './packages'

const pkg = (over: Partial<PublicPackage>): PublicPackage => ({
  id: 'id-1',
  name: 'Paket',
  customer_price: 119000,
  shift_pattern: '8',
  duration_hours: 8,
  ...over,
})

describe('tampil paket publik (PR-28, Bagian 6.1)', () => {
  it('label durasi dan tombol pesan per kartu', () => {
    expect(packageDurationLabel(pkg({}))).toBe('8 jam')
    expect(packageOrderLabel(pkg({}))).toBe('Pesan Paket 8 Jam')
    expect(packageDurationLabel(pkg({ duration_hours: 56, shift_pattern: '8x7' }))).toBe('7 hari, 8 jam per hari')
    expect(packageOrderLabel(pkg({ duration_hours: 56, shift_pattern: '8x7' }))).toContain('Pesan Paket 7 Hari')
  })

  it('pola shift jadi kalimat bergantian yang persis rencana', () => {
    expect(packageShiftLabel(pkg({ duration_hours: 12, shift_pattern: '8+4' }))).toContain(
      '12 jam dikerjakan dua mitra bergantian, 8 jam lalu 4 jam',
    )
    expect(packageShiftLabel(pkg({ duration_hours: 24, shift_pattern: '8+8+8' }))).toContain(
      '24 jam dikerjakan 3 mitra bergantian',
    )
    expect(packageShiftLabel(pkg({}))).toContain('Satu mitra mendampingi selama 8 jam')
    // Data migrasi PR07: '8x7' = 8 jam per hari selama 7 hari.
    expect(packageShiftLabel(pkg({ duration_hours: 56, shift_pattern: '8x7' }))).toContain(
      'Pendampingan 8 jam setiap hari selama 7 hari',
    )
  })

  it('pilihan paket terbawa ke booking lewat ?paket=', () => {
    expect(packageBookingHref(pkg({ id: 'abc 123' }))).toBe('/booking?paket=abc%20123')
  })

  it('urut durasi dan harga mulai dari paket termurah', () => {
    const list = [
      pkg({ id: '24', duration_hours: 24, customer_price: 340000 }),
      pkg({ id: '8', duration_hours: 8, customer_price: 119000 }),
      pkg({ id: '4', duration_hours: 4, customer_price: 65000 }),
    ]
    expect(sortPackages(list).map((p) => p.id)).toEqual(['4', '8', '24'])
    // "Mulai" harus paket termurah (4 jam), bukan paket 8 jam.
    expect(startingPackage(list)?.id).toBe('4')
    expect(startingPackage([])).toBeNull()
    expect(startingPackage([pkg({ customer_price: 0 })])).toBeNull()
  })
})

describe('pratinjau segmen shift', () => {
  it('12 jam jadi segmen 8 lalu 4 berurutan', async () => {
    const { segmentPreview } = await import('./packages')
    const segments = segmentPreview(
      { id: 'x', duration_hours: 12, shift_pattern: '8+4', customer_price: 175000 },
      '2026-12-27',
      '09:00',
    )
    expect(segments).toHaveLength(2)
    expect(segments[0].startsAt.toISOString()).toBe('2026-12-27T02:00:00.000Z')
    expect(segments[0].endsAt.toISOString()).toBe('2026-12-27T10:00:00.000Z')
    expect(segments[1].endsAt.toISOString()).toBe('2026-12-27T14:00:00.000Z')
  })

  it('paket harian mulai jam sama tiap hari', async () => {
    const { segmentPreview } = await import('./packages')
    const segments = segmentPreview(
      { id: 'x', duration_hours: 56, shift_pattern: '8x7', customer_price: 749000 },
      '2026-12-27',
      '09:00',
    )
    expect(segments).toHaveLength(7)
    expect(segments[0].endsAt.toISOString()).toBe('2026-12-27T10:00:00.000Z')
    expect(segments[1].startsAt.toISOString()).toBe('2026-12-28T02:00:00.000Z')
  })
})
