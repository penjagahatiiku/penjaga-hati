import { describe, expect, it } from 'vitest'
import { sanitizeLogContext } from './structuredLog'

describe('log terstruktur tanpa data pasien', () => {
  it('membuang kunci sensitif dan memotong teks panjang', () => {
    const clean = sanitizeLogContext({
      orderId: 'abc',
      patientName: 'Seseorang',
      phone: '08',
      diagnosis: 'rahasia',
      detail: 'x'.repeat(300),
      nested: { a: 1 },
    })
    expect(clean).not.toHaveProperty('patientName')
    expect(clean).not.toHaveProperty('phone')
    expect(clean).not.toHaveProperty('diagnosis')
    expect(clean).not.toHaveProperty('nested')
    expect(String(clean.detail).length).toBeLessThanOrEqual(203)
    expect(clean.orderId).toBe('abc')
  })
})
