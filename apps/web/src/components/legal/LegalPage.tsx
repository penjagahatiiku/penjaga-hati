import Link from "next/link";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";
import { waAdminHref } from "@/config/whatsapp";
import {
  LEGAL_DRAFT_NOTICE,
  LEGAL_DRAFT_VERSION,
  LEGAL_LINKS,
  type LegalPageContent,
} from "@/lib/legal";

/**
 * Halaman legal dan FAQ publik (PR-28 memakai komponen PR-27):
 * satu kolom rata kiri, lebar baca terbatas, tanggal berlaku dan
 * versi tampil, tombol akhir Pesan Pendamping dan Hubungi Admin.
 * Isi tetap draf tim hukum dari lib/legal, tidak diubah di sini.
 */
export default function LegalPage({ page }: { page: LegalPageContent }) {
  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <div className="mx-auto w-full max-w-[760px] px-4 py-10 sm:px-6">
          <p className="inline-flex min-h-[32px] items-center rounded-full bg-brand-soft px-3 text-base font-extrabold text-brand-strong">PT Penjaga Hati Indonesia</p>
          <h1 className="mt-2 text-[32px] leading-[1.15] font-extrabold text-ink">{page.title}</h1>
          <p className="mt-2 text-base text-muted">
            Versi teks: {LEGAL_DRAFT_VERSION}. Tanggal berlaku menunggu persetujuan tim hukum.
          </p>

          <div className="mt-6">
            <Notice tone="warning">
              <strong>DRAF menunggu tim hukum.</strong> {LEGAL_DRAFT_NOTICE}
            </Notice>
          </div>

          <article className="mt-6 rounded-card border border-line bg-surface px-5 py-6 sm:px-8">
            {page.sections.map((section) => (
              <section key={section.heading} className="mb-8 last:mb-0">
                <h2 className="text-xl font-extrabold text-ink">{section.heading}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="mt-3 text-base leading-[1.6] text-ink">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
          </article>

          <nav aria-label="Halaman legal lain" className="mt-8">
            <h2 className="text-base font-extrabold text-ink">Halaman terkait</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {LEGAL_LINKS.filter((link) => link.href !== `/${page.slug}`).map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-[48px] items-center rounded-full bg-brand-tint px-5 text-base font-bold text-brand-strong hover:bg-brand-soft"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/booking" className="flex-1">
              Pesan Pendamping
            </ButtonLink>
            <ButtonLink
              href={waAdminHref("Halo Admin Penjaga Hati, saya ingin bertanya tentang layanan pendamping pasien.")}
              variant="secondary"
              external
              className="flex-1"
            >
              Hubungi Admin
            </ButtonLink>
          </div>
          <p className="mt-3 text-base text-muted">
            Layanan tersedia di rumah sakit wilayah Kabupaten Kudus. Hubungi admin melalui WhatsApp untuk bantuan.
          </p>
        </div>
      </main>
      <Footer />
    </>
  );
}
