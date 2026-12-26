import Link from "next/link";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PackageCards, { PaymentNote } from "@/components/public/PackageCards";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";
import { waAdminHref } from "@/config/whatsapp";
import { LEGAL_PAGES } from "@/lib/legal";
import { packageDurationLabel, packagePriceLabel, startingPackage, type PublicPackage } from "@/lib/packages";

/**
 * Beranda (PR-28, Bagian 6.1): customer cemas paham layanan, harga,
 * dan langkah berikutnya dalam satu guliran. Urutan isi: nama
 * layanan dan harga mulai dari data, tombol utama, cara kerja 4
 * langkah, paket dan harga utuh, batas nonmedis, keamanan yang
 * terbukti, FAQ ringkas. Tanpa statistik, testimoni, emoji, gradasi
 * dekoratif, atau klaim tanpa sumber.
 */
const STEPS = [
  {
    title: "Pesan dan bayar",
    text: "Isi data pasien dan rumah sakit, pilih jadwal dan paket, lalu bayar sesuai total yang tampil pada ringkasan.",
  },
  {
    title: "Pembayaran diverifikasi",
    text: "Admin memeriksa bukti pembayaran Anda. Statusnya tampil pada detail pesanan, bukan menunggu tanpa kabar.",
  },
  {
    title: "Mitra ditugaskan per shift",
    text: "Mitra ditugaskan sesudah pembayaran terverifikasi. Nama mitra tiap shift dan siapa berikutnya tampil pada detail pesanan.",
  },
  {
    title: "Pendampingan dan selesai",
    text: "Mitra mendampingi pasien, serah terima antar shift tercatat, lalu Anda mengonfirmasi selesai dan dapat memberi ulasan.",
  },
];

const MITRA_DOES = [
  "Menemani pasien di ruang perawatan selama shift berjalan",
  "Membantu makan, minum, dan berpindah posisi atau tempat",
  "Membantu ke kamar mandi",
  "Mengingatkan jadwal obat yang ditetapkan rumah sakit",
  "Mencatat pesan dokter dan keluarga, lalu menyampaikannya",
];

const MITRA_DOES_NOT = [
  "Tindakan medis seperti suntik, infus, atau mengganti perban steril",
  "Menentukan obat, dosis, atau keputusan perawatan",
  "Menggantikan perawat, dokter, atau petugas rumah sakit",
];

export default function HomePage({
  packages,
  loadFailed,
}: {
  packages: PublicPackage[];
  loadFailed: boolean;
}) {
  const starting = startingPackage(packages);
  const faqRingkas = LEGAL_PAGES.faq.sections.slice(0, 4);

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <section className="mx-auto w-full max-w-[1120px] px-4 pt-10 pb-12 sm:px-6 lg:px-8">
          <p className="text-base font-semibold text-brand-strong">PT Penjaga Hati Indonesia</p>
          <h1 className="mt-2 max-w-3xl text-[28px] leading-[1.25] font-bold text-ink sm:text-4xl">
            Pendamping pasien di rumah sakit
            {starting
              ? `, mulai ${packagePriceLabel(starting)} per ${packageDurationLabel(starting)}`
              : ""}
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
            Keluarga tidak selalu bisa menunggu pasien sepanjang waktu. Mitra Penjaga Hati
            mendampingi pasien per shift, harga utuh tampil sebelum Anda membayar, dan status
            pesanan dapat dipantau dari detail pesanan.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/booking" className="w-full sm:w-auto">
              Pesan Pendamping
            </ButtonLink>
            <ButtonLink href="/paket" variant="secondary" className="w-full sm:w-auto">
              Lihat Paket dan Harga
            </ButtonLink>
          </div>
          <p className="mt-4 text-sm text-muted">
            Layanan pendampingan nonmedis. Area layanan dan jam layanan diumumkan sesudah
            keputusan pemilik.
          </p>
        </section>

        <section aria-labelledby="cara-kerja-judul" className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="cara-kerja-judul" className="text-2xl font-bold text-ink">
              Cara kerja
            </h2>
            <ol className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((step, index) => (
                <li key={step.title} className="rounded-card border border-line bg-page px-5 py-5">
                  <p className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-base font-bold text-white">
                    {index + 1}
                  </p>
                  <h3 className="mt-3 text-lg font-bold text-ink">{step.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-muted">{step.text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6">
              <Link href="/cara-kerja" className="inline-flex min-h-[44px] items-center text-base font-semibold text-brand-strong underline">
                Baca cara kerja selengkapnya
              </Link>
            </p>
          </div>
        </section>

        <section aria-labelledby="paket-judul" className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8">
          <h2 id="paket-judul" className="text-2xl font-bold text-ink">
            Paket dan harga
          </h2>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-muted">
            Pilih durasi yang keluarga butuhkan. Paket panjang dikerjakan mitra bergantian per
            shift, bukan satu orang tanpa istirahat.
          </p>
          <div className="mt-6">
            <PackageCards packages={packages} loadFailed={loadFailed} />
          </div>
          <div className="mt-6">
            <PaymentNote />
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/booking" className="w-full sm:w-auto">
              Pesan Pendamping
            </ButtonLink>
            <ButtonLink href="/paket" variant="secondary" className="w-full sm:w-auto">
              Lihat Paket dan Harga
            </ButtonLink>
          </div>
        </section>

        <section aria-labelledby="nonmedis-judul" className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="nonmedis-judul" className="text-2xl font-bold text-ink">
              Apa yang mitra lakukan, dan yang tidak
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-card border border-line bg-page px-5 py-5">
                <h3 className="text-lg font-bold text-ink">Mitra membantu</h3>
                <ul className="mt-3 flex flex-col gap-2 text-base leading-relaxed text-ink">
                  {MITRA_DOES.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span aria-hidden="true" className="font-bold text-brand-strong">Ya.</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-card border border-line bg-page px-5 py-5">
                <h3 className="text-lg font-bold text-ink">Bukan layanan ini</h3>
                <ul className="mt-3 flex flex-col gap-2 text-base leading-relaxed text-ink">
                  {MITRA_DOES_NOT.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span aria-hidden="true" className="font-bold text-danger">Tidak.</span>
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-base leading-relaxed text-muted">
                  Tindakan medis tetap kewenangan rumah sakit yang merawat pasien.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              <Notice>
                <strong>Mitra terverifikasi dokumen.</strong> Mitra hanya dapat menerima tugas
                sesudah dokumen wajibnya diperiksa dan disetujui admin. Nama mitra yang bertugas
                tampil pada detail pesanan Anda.
              </Notice>
              <Notice>
                <strong>Uang dan status transparan.</strong> Rincian harga tampil sebelum bayar,
                status pembayaran dan refund tampil pada detail pesanan, dan pembatalan menyebut
                akibat refundnya sebelum Anda mengonfirmasi.
              </Notice>
            </div>
          </div>
        </section>

        <section aria-labelledby="faq-judul" className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8">
          <h2 id="faq-judul" className="text-2xl font-bold text-ink">
            Pertanyaan yang sering diajukan
          </h2>
          <div className="mt-6 flex flex-col gap-4">
            {faqRingkas.map((section) => (
              <article key={section.heading} className="rounded-card border border-line bg-surface px-5 py-5">
                <h3 className="text-lg font-bold text-ink">{section.heading}</h3>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="mt-2 text-base leading-relaxed text-muted">
                    {paragraph}
                  </p>
                ))}
              </article>
            ))}
          </div>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/faq" variant="secondary" className="w-full sm:w-auto">
              Baca Semua FAQ
            </ButtonLink>
            <ButtonLink
              href={waAdminHref("Halo Admin Penjaga Hati, saya ingin bertanya tentang layanan pendamping pasien.")}
              variant="secondary"
              external
              className="w-full sm:w-auto"
            >
              Hubungi Admin
            </ButtonLink>
            <ButtonLink
              href={waAdminHref("Halo Admin Penjaga Hati, saya tertarik bergabung sebagai mitra pendamping.")}
              variant="secondary"
              external
              className="w-full sm:w-auto"
            >
              Daftar sebagai Mitra
            </ButtonLink>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
