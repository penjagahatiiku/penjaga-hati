import { describe, expect, it } from 'vitest'
import {
  PUBLIC_ROUTES,
  ROBOTS_DISALLOW,
  SITE_DESCRIPTION,
  organizationJsonLd,
} from './site'

describe('situs publik PR-25', () => {
  it('sitemap hanya halaman publik nyata, tanpa auth dan booking', () => {
    expect([...PUBLIC_ROUTES]).toEqual([
      '/',
      '/paket',
      '/cara-kerja',
      '/tentang',
      '/faq',
      '/syarat',
      '/privasi',
      '/refund',
    ])
    for (const route of PUBLIC_ROUTES) {
      expect(route).not.toContain('/auth')
      expect(route).not.toContain('/booking')
      expect(route).not.toContain('/admin')
    }
  })

  it('robots menutup area privat dan tidak menutup halaman publik', () => {
    for (const prefix of ['/admin/', '/mitra/', '/owner/', '/user/', '/auth/', '/api/']) {
      expect(ROBOTS_DISALLOW).toContain(prefix)
    }
    for (const route of PUBLIC_ROUTES) {
      for (const prefix of ROBOTS_DISALLOW) {
        expect(route.startsWith(prefix)).toBe(false)
      }
    }
  })

  it('JSON-LD Organization jujur tanpa klaim', () => {
    const jsonLd = organizationJsonLd()
    expect(jsonLd['@type']).toBe('Organization')
    expect(jsonLd.legalName).toBe('PT Penjaga Hati Indonesia')
    const teks = JSON.stringify(jsonLd)
    expect(teks).not.toContain('aggregateRating')
    expect(teks).not.toContain('ratingValue')
    expect(teks).not.toContain('reviewCount')
    expect(teks).not.toMatch(/[\w.]+@[\w.]+\.\w+/)
    expect(teks).not.toContain('openingHours')
    expect(teks).not.toContain('address')
  })

  it('deskripsi menyebut harga nyata dan batas nonmedis', () => {
    expect(SITE_DESCRIPTION).toContain('Rp119.000')
    expect(SITE_DESCRIPTION).toContain('nonmedis')
    expect(SITE_DESCRIPTION).not.toMatch(/terpercaya|terbaik|24 jam/i)
  })
})
