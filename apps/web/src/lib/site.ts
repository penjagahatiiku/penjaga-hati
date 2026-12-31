/**
 * Identitas situs publik satu sumber (PR-25, Rencana Finishing
 * Tugas 6.2): metadata Open Graph dan Twitter, JSON-LD Organization,
 * sitemap, dan robots membaca konstanta yang sama supaya tidak drift.
 *
 * Klaim jujur saja: tidak ada rating, jumlah pengguna, alamat, email,
 * atau jam layanan di sini karena belum ada data dan keputusan
 * pemilik yang bisa ditunjuk.
 */

export const SITE_URL = 'https://penjaga-hati.com'
export const SITE_NAME = 'Penjaga Hati'
export const LEGAL_NAME = 'PT Penjaga Hati Indonesia'
export const SITE_DESCRIPTION =
  'Layanan pendamping pasien nonmedis di rumah sakit oleh PT Penjaga Hati Indonesia. Paket mulai Rp65.000, paket 8 jam Rp119.000, mitra bergantian per shift, status pesanan dapat dipantau keluarga.'
export const SITE_OG_IMAGE = '/logo.png'

/** Halaman publik nyata yang boleh diindeks. Tanpa auth dan booking. */
export const PUBLIC_ROUTES = [
  '/',
  '/paket',
  '/cara-kerja',
  '/tentang',
  '/faq',
  '/syarat',
  '/privasi',
  '/refund',
] as const

/** Area yang tidak boleh diindeks, selaras dengan robots. */
export const ROBOTS_DISALLOW = [
  '/admin/',
  '/mitra/',
  '/owner/',
  '/user/',
  '/auth/',
  '/api/',
  '/booking',
] as const

export function organizationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    legalName: LEGAL_NAME,
    url: SITE_URL,
    logo: `${SITE_URL}${SITE_OG_IMAGE}`,
    description: SITE_DESCRIPTION,
    sameAs: ['https://www.instagram.com/penjaga.hati_official'],
  }
}
