import { describe, expect, it } from 'vitest'
import {
  LEGAL_DRAFT_NOTICE,
  LEGAL_DRAFT_VERSION,
  LEGAL_LINKS,
  LEGAL_PAGES,
  MENUNGGU_KEPUTUSAN,
} from './legal'

const slugs = ['syarat', 'privasi', 'refund', 'faq', 'tentang']

describe('halaman legal PR-24', () => {
  it('lima halaman ada dengan judul dan isi', () => {
    for (const slug of slugs) {
      const page = LEGAL_PAGES[slug]
      expect(page, slug).toBeTruthy()
      expect(page.title.length).toBeGreaterThan(3)
      expect(page.sections.length).toBeGreaterThanOrEqual(3)
      for (const section of page.sections) {
        expect(section.paragraphs.length).toBeGreaterThan(0)
      }
    }
  })

  it('semua teks ditandai draf menunggu tim hukum', () => {
    expect(LEGAL_DRAFT_NOTICE).toContain('DRAF')
    expect(LEGAL_DRAFT_NOTICE).toContain('tim hukum')
    expect(LEGAL_DRAFT_VERSION).toContain('draf')
    for (const slug of slugs) {
      expect(LEGAL_PAGES[slug].description).toContain('raf')
    }
  })

  it('identitas PT tampil, yang belum diputuskan tidak dikarang', () => {
    const semua = slugs
      .map((slug) =>
        LEGAL_PAGES[slug].sections.flatMap((s) => [s.heading, ...s.paragraphs]).join('\n')
      )
      .join('\n')
    expect(semua).toContain('PT Penjaga Hati Indonesia')
    expect(semua).toContain(MENUNGGU_KEPUTUSAN)
    // Email dan alamat yang tampil adalah kontak resmi yang sudah
    // berjalan di footer, bukan karangan; jam layanan tidak diklaim.
    expect(semua).toContain('official.penjagahati@gmail.com')
    expect(semua).toContain('Kab. Kudus')
    expect(semua).not.toMatch(/24 jam layanan|layanan 24 jam|CS 24 jam/i)
    expect(semua).not.toMatch(/NIB[:\s]+\d/)
  })

  it('tautan legal menunjuk halaman nyata, bukan anchor kosong', () => {
    expect(LEGAL_LINKS.map((l) => l.href)).toEqual([
      '/tentang',
      '/faq',
      '/syarat',
      '/privasi',
      '/refund',
    ])
    for (const link of LEGAL_LINKS) {
      expect(link.href).not.toContain('#')
      expect(LEGAL_PAGES[link.href.slice(1)]).toBeTruthy()
    }
  })

  it('faq dan refund menjawab hal yang dijanjikan rencana', () => {
    const faq = JSON.stringify(LEGAL_PAGES.faq)
    expect(faq).toContain('Rp119.000')
    expect(faq).toContain('mitra tidak datang')
    const refund = JSON.stringify(LEGAL_PAGES.refund)
    expect(refund).toContain('per shift')
    expect(refund).toContain('tanpa potongan')
  })
})
