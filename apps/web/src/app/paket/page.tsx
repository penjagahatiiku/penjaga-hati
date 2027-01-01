import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import PackageCards, { PaymentNote } from "@/components/public/PackageCards";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";
import { getHomePackagesAction } from "../home-actions";

export const metadata: Metadata = {
  title: "Paket dan Harga",
  description:
    "Paket pendamping pasien nonmedis di rumah sakit: durasi, harga total, dan pola pergantian shift tampil utuh sebelum pemesanan.",
  alternates: { canonical: "/paket" },
};

/**
 * Halaman paket (PR-28, Bagian 6.1): membandingkan durasi dan harga
 * tanpa harus login. Pilihan paket terbawa ke booking lewat ?paket=.
 */
export default async function PaketPage() {
  const result = await getHomePackagesAction();

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <div className="mx-auto w-full max-w-[1120px] px-4 py-10 sm:px-6 lg:px-8">
          <p className="inline-flex min-h-[32px] items-center rounded-full bg-brand-soft px-3 text-base font-extrabold text-brand-strong">Harga utuh sebelum bayar</p>
          <h1 className="mt-3 text-[32px] leading-[1.15] font-extrabold text-ink sm:text-4xl">Paket dan Harga</h1>
          <p className="mt-3 max-w-2xl text-lg leading-relaxed text-muted">
            Semua harga adalah harga total paket untuk keluarga. Paket 12 jam dikerjakan dua
            mitra bergantian, 8 jam lalu 4 jam. Paket 24 jam dikerjakan tiga mitra bergantian,
            masing-masing 8 jam, dengan serah terima di antara shift.
          </p>

          <div className="mt-8">
            <PackageCards packages={result.packages ?? []} loadFailed={!result.success} />
          </div>

          <div className="mt-6 flex flex-col gap-4">
            <PaymentNote />
            <Notice>
              Contoh jam: paket 8 jam yang mulai pukul 09.00 WIB selesai pukul 17.00 WIB. Paket
              12 jam mulai pukul 09.00 WIB berjalan 09.00 sampai 17.00 lalu 17.00 sampai 21.00
              oleh mitra berikutnya. Jam mulai Anda pilih sendiri saat memesan.
            </Notice>
            <Notice tone="warning">
              Layanan ini pendampingan nonmedis: membantu makan, ke kamar mandi, berpindah,
              mengingatkan jadwal obat, dan mencatat pesan dokter. Tindakan medis bukan layanan
              ini dan tetap kewenangan rumah sakit.
            </Notice>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/booking" className="w-full sm:w-auto">
              Pesan Pendamping
            </ButtonLink>
            <ButtonLink href="/cara-kerja" variant="secondary" className="w-full sm:w-auto">
              Baca Cara Kerja
            </ButtonLink>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
