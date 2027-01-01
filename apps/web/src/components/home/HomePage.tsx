import Link from "next/link";
import { CalendarClock, Clock, MessageCircle, Users } from "lucide-react";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PackageCards, { PaymentNote } from "@/components/public/PackageCards";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";
import { waAdminHref } from "@/config/whatsapp";
import { LEGAL_PAGES } from "@/lib/legal";
import {
  packageBookingHref,
  packageDurationLabel,
  packagePriceLabel,
  startingPackage,
  type PublicPackage,
} from "@/lib/packages";

/**
 * Beranda Arah B Segar Superapp: hero bidang hijau pekat solid
 * (bukan gradien) dengan judul ExtraBold dan harga mulai nyata dari
 * data, tepat 4 ubin layanan (Pesan 8/12/24 Jam + Bantuan Admin),
 * cara kerja, paket harga besar, batas nonmedis, FAQ ringkas.
 * Tanpa banner promo, testimoni, statistik, atau angka karangan.
 * Kuning hanya aksen tombol pesan header dan wadah ubin bantuan.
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

  /** Ubin durasi menaut ke paket nyata berdurasi itu bila datanya ada. */
  const tileFor = (hours: number) => {
    const pkg = packages.find((item) => Number(item.duration_hours) === hours);
    return {
      href: pkg ? packageBookingHref(pkg) : "/booking",
      price: pkg ? packagePriceLabel(pkg) : null,
    };
  };
  const tiles = [
    { label: "Pesan 8 Jam", icon: Clock, ...tileFor(8) },
    { label: "Pesan 12 Jam", icon: Users, ...tileFor(12) },
    { label: "Pesan 24 Jam", icon: CalendarClock, ...tileFor(24) },
  ];

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <section className="bg-brand text-white">
          <div className="mx-auto w-full max-w-[1120px] px-4 pt-10 pb-12 sm:px-6 lg:px-8 lg:pt-14 lg:pb-16">
            <p className="inline-flex min-h-[32px] items-center rounded-full bg-brand-deep px-3 text-base font-extrabold text-brand-soft">
              PT Penjaga Hati Indonesia
            </p>
            <h1 className="mt-4 max-w-3xl text-[34px] leading-[1.15] font-extrabold text-white sm:text-5xl">
              Pendamping pasien di rumah sakit
            </h1>
            {starting ? (
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2 text-white">
                <span className="text-lg font-bold">Mulai</span>
                <span className="text-[36px] leading-none font-extrabold">
                  {packagePriceLabel(starting)}
                </span>
                <span className="text-lg font-bold">per {packageDurationLabel(starting)}</span>
              </p>
            ) : null}
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white">
              Keluarga tidak selalu bisa menunggu pasien sepanjang waktu. Mitra Penjaga Hati
              mendampingi pasien per shift, harga utuh tampil sebelum Anda membayar, dan status
              pesanan dapat dipantau dari detail pesanan.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/booking"
                className="inline-flex min-h-[52px] items-center justify-center rounded-full bg-surface px-6 text-base font-extrabold text-brand-strong transition-colors duration-150 hover:bg-brand-soft active:scale-[0.98]"
              >
                Pesan Pendamping
              </Link>
              <Link
                href="/paket"
                className="inline-flex min-h-[52px] items-center justify-center rounded-full border-2 border-white px-6 text-base font-extrabold text-white transition-colors duration-150 hover:bg-brand-strong active:scale-[0.98]"
              >
                Lihat Paket dan Harga
              </Link>
            </div>
            <p className="mt-4 text-base leading-relaxed text-brand-soft">
              Layanan pendampingan nonmedis. Area layanan dan jam layanan diumumkan sesudah
              keputusan pemilik.
            </p>
          </div>
        </section>

        <section aria-label="Layanan utama" className="mx-auto w-full max-w-[1120px] px-4 pt-6 sm:px-6 lg:px-8">
          <ul className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr))]">
            {tiles.map((tile) => (
              <li key={tile.label} className="min-w-0">
                <Link
                  href={tile.href}
                  className="tile-press flex min-h-[132px] flex-col gap-3 rounded-tile border border-line bg-surface p-4"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-tile bg-brand-soft text-brand-strong">
                    <tile.icon size={24} strokeWidth={2} aria-hidden="true" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-base font-extrabold text-ink">
                      {tile.label}
                    </span>
                    <span className="mt-0.5 block text-base leading-snug font-bold break-words text-brand-strong">
                      {tile.price ?? "Pilih paket saat memesan"}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
            <li className="min-w-0">
              <a
                href={waAdminHref("Halo Admin Penjaga Hati, saya ingin bertanya tentang layanan pendamping pasien.")}
                target="_blank"
                rel="noopener noreferrer"
                className="tile-press flex min-h-[132px] flex-col gap-3 rounded-tile border border-line bg-surface p-4"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-tile bg-accent-soft text-brand-deep">
                  <MessageCircle size={24} strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-base font-extrabold text-ink">
                    Bantuan Admin
                  </span>
                  <span className="mt-0.5 block text-base leading-snug font-bold break-words text-brand-strong">
                    Tanya lewat WhatsApp
                  </span>
                </span>
              </a>
            </li>
          </ul>
        </section>

        <section aria-labelledby="paket-judul" className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8">
          <h2 id="paket-judul" className="text-[28px] leading-tight font-extrabold text-ink sm:text-3xl">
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
        </section>

        <section aria-labelledby="cara-kerja-judul" className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="cara-kerja-judul" className="text-[28px] leading-tight font-extrabold text-ink sm:text-3xl">
              Cara kerja
            </h2>
            <ol className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(4,minmax(0,1fr))]">
              {STEPS.map((step, index) => (
                <li key={step.title} className="min-w-0 rounded-card bg-brand-tint px-5 py-5">
                  <p className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-lg font-extrabold text-white">
                    {index + 1}
                  </p>
                  <h3 className="mt-3 text-lg font-extrabold text-ink">{step.title}</h3>
                  <p className="mt-2 text-base leading-relaxed text-muted">{step.text}</p>
                </li>
              ))}
            </ol>
            <p className="mt-6">
              <Link href="/cara-kerja" className="inline-flex min-h-[48px] items-center rounded-full bg-brand-tint px-5 text-base font-bold text-brand-strong hover:bg-brand-soft">
                Baca cara kerja selengkapnya
              </Link>
            </p>
          </div>
        </section>

        <section aria-labelledby="nonmedis-judul" className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8">
          <h2 id="nonmedis-judul" className="text-[28px] leading-tight font-extrabold text-ink sm:text-3xl">
            Apa yang mitra lakukan, dan yang tidak
          </h2>
          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[repeat(2,minmax(0,1fr))]">
            <div className="min-w-0 rounded-card bg-brand-tint px-5 py-5">
              <h3 className="text-lg font-extrabold text-ink">Mitra membantu</h3>
              <ul className="mt-3 flex flex-col gap-2 text-base leading-relaxed text-ink">
                {MITRA_DOES.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true" className="font-extrabold text-brand-strong">Ya.</span>
                    <span className="min-w-0">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="min-w-0 rounded-card border border-line bg-surface px-5 py-5">
              <h3 className="text-lg font-extrabold text-ink">Bukan layanan ini</h3>
              <ul className="mt-3 flex flex-col gap-2 text-base leading-relaxed text-ink">
                {MITRA_DOES_NOT.map((item) => (
                  <li key={item} className="flex gap-2">
                    <span aria-hidden="true" className="font-extrabold text-danger">Tidak.</span>
                    <span className="min-w-0">{item}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Tindakan medis tetap kewenangan rumah sakit yang merawat pasien.
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[repeat(2,minmax(0,1fr))]">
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
        </section>

        <section aria-labelledby="faq-judul" className="border-t border-line bg-surface">
          <div className="mx-auto w-full max-w-[1120px] px-4 py-12 sm:px-6 lg:px-8">
            <h2 id="faq-judul" className="text-[28px] leading-tight font-extrabold text-ink sm:text-3xl">
              Pertanyaan yang sering diajukan
            </h2>
            <div className="mt-6 flex flex-col gap-4">
              {faqRingkas.map((section) => (
                <article key={section.heading} className="min-w-0 rounded-tile border border-line bg-page px-5 py-5">
                  <h3 className="text-lg font-extrabold text-ink">{section.heading}</h3>
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="mt-2 text-base leading-relaxed text-muted">
                      {paragraph}
                    </p>
                  ))}
                </article>
              ))}
            </div>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <ButtonLink href="/booking" className="w-full sm:w-auto">
                Pesan Pendamping
              </ButtonLink>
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
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
