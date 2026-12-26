import type { Metadata } from 'next'
import LegalPage from '@/components/legal/LegalPage'
import { LEGAL_PAGES } from '@/lib/legal'

const page = LEGAL_PAGES.privasi

export const metadata: Metadata = {
  title: `${page.title} (Draf) | Penjaga Hati`,
  description: page.description,
  alternates: { canonical: '/privasi' },
}

export default function Page() {
  return <LegalPage page={page} />
}
