import { describe, expect, it } from 'vitest'
import {
  buildPriceBreakdown,
  canTransitionSegment,
  parseShiftPattern,
  PRICE_LADDER,
  validatePackageInput,
} from './pricing'

describe('tangga harga terkunci', () => {
  it.each(PRICE_LADDER)('$name total dan hak mitra persis tabel', (pkg) => {
    const b = buildPriceBreakdown({ customerPrice: pkg.customerPrice, shiftPattern: pkg.shiftPattern })
    expect(b.customerPrice).toBe(pkg.customerPrice)
    expect(b.commissionAmount).toBe(Math.round(pkg.customerPrice * 0.15))
    expect(b.mitraEarningTotal).toBe(pkg.customerPrice - b.commissionAmount)
    expect(b.segments.reduce((a, s) => a + s.customerPriceShare, 0)).toBe(pkg.customerPrice)
    expect(b.segments.reduce((a, s) => a + s.mitraEarning, 0)).toBe(b.mitraEarningTotal)
  })

  it('8 jam Rp119.000: mitra Rp101.150, komisi Rp17.850', () => {
    const b = buildPriceBreakdown({ customerPrice: 119_000, shiftPattern: '8' })
    expect(b.mitraEarningTotal).toBe(101_150)
    expect(b.commissionAmount).toBe(17_850)
  })

  it('12 jam dua segmen 8+4, 24 jam tiga segmen 8 jam', () => {
    expect(parseShiftPattern('8+4')).toEqual([8, 4])
    expect(parseShiftPattern('8+8+8')).toEqual([8, 8, 8])
    expect(parseShiftPattern('8x7')).toEqual([8, 8, 8, 8, 8, 8, 8])
  })

  it('harga tidak dikalikan durasi lagi', () => {
    const b = buildPriceBreakdown({ customerPrice: 340_000, shiftPattern: '8+8+8' })
    expect(b.customerPrice).toBe(340_000)
  })
})

describe('validasi paket', () => {
  it('menolak durasi di bawah 4 jam dan harga nol', () => {
    expect(validatePackageInput({ durationHours: 2, customerPrice: 50_000, shiftPattern: '2' })).toBeTruthy()
    expect(validatePackageInput({ durationHours: 8, customerPrice: 0, shiftPattern: '8' })).toBeTruthy()
  })
  it('menolak pola shift tidak sama durasi', () => {
    expect(validatePackageInput({ durationHours: 12, customerPrice: 175_000, shiftPattern: '8' })).toBeTruthy()
    expect(validatePackageInput({ durationHours: 12, customerPrice: 175_000, shiftPattern: '8+4' })).toBeNull()
  })
})

describe('transisi segmen', () => {
  it('jalur normal dan penolakan lompat', () => {
    expect(canTransitionSegment('menunggu_mitra', 'ditawarkan')).toBe(true)
    expect(canTransitionSegment('ditawarkan', 'diterima')).toBe(true)
    expect(canTransitionSegment('berlangsung', 'serah_terima')).toBe(true)
    expect(canTransitionSegment('selesai', 'berlangsung')).toBe(false)
    expect(canTransitionSegment('menunggu_mitra', 'selesai')).toBe(false)
  })
})
