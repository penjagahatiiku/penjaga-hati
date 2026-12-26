import { SITE_URL } from '@/lib/site'

/**
 * security.txt (PR-25, RFC 9116). Kontak memakai kanal yang sudah
 * diterbitkan di situs. Begitu email domain keamanan@ aktif
 * (lihat docs/transport-email-domain.md), ganti Contact ke email itu
 * dan perbarui Expires sebelum tanggalnya lewat.
 */
const SECURITY_TXT = [
  'Contact: mailto:official.penjagahati@gmail.com',
  'Contact: https://wa.me/628112889959',
  'Expires: 2027-12-26T00:00:00.000Z',
  'Preferred-Languages: id, en',
  `Canonical: ${SITE_URL}/.well-known/security.txt`,
  `Policy: ${SITE_URL}/privasi`,
  '',
].join('\n')

export function GET() {
  return new Response(SECURITY_TXT, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
