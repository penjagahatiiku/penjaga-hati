import type { Metadata } from "next";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";
import { Timeline, type TimelineStep } from "@/components/ui/Timeline";

export const metadata: Metadata = {
  title: "Cara Kerja",
  description:
    "Cara memesan pendamping pasien Penjaga Hati: pesan dan bayar, verifikasi pembayaran, mitra ditugaskan per shift, pendampingan, selesai dan ulasan.",
  alternates: { canonical: "/cara-kerja" },
};

const STEPS: TimelineStep[] = [
  {
    id: "pesan",
    title: "Pesan dan bayar",
    state: "berjalan",
    description:
      "Isi nama pasien, rumah sakit, jadwal mulai, dan paket. Ringkasan menampilkan rincian harga baris per baris sebelum Anda membayar.",
  },
  {
    id: "verifikasi",
    title: "Pembayaran diverifikasi",
    state: "berikutnya",
    description:
      "Bukti pembayaran diperiksa admin. Selama pemeriksaan, status pesanan Anda Pembayaran Sedang Diverifikasi dan tampil pada detail pesanan.",
  },
  {
    id: "tugas",
    title: "Mitra ditugaskan",
    state: "berikutnya",
    description:
      "Mitra ditugaskan per segmen shift sesudah pembayaran terverifikasi. Nama mitra tiap shift dan siapa berikutnya tampil pada detail pesanan. Bila belum ada mitra, statusnya Mencari Mitra, bukan layar kosong.",
  },
  {
    id: "tiba",
    title: "Mitra tiba di rumah sakit",
    state: "berikutnya",
    description:
      "Kedatangan mitra tercatat pada timeline pesanan beserta foto bukti yang boleh Anda lihat.",
  },
  {
    id: "dampingi",
    title: "Pendampingan dan serah terima shift",
    state: "berikutnya",
    description:
      "Mitra menemani pasien dan membantu kebutuhan harian. Paket panjang berganti mitra dengan serah terima tercatat, keluarga dapat memantau siapa yang sedang bertugas.",
  },
  {
    id: "selesai",
    title: "Selesai dan ulasan",
    state: "berikutnya",
    description:
      "Mitra menyatakan selesai, Anda mengonfirmasi, lalu dapat memberi ulasan. Bila ada masalah, tombol Hubungi Admin dan Laporkan Keluhan tersedia pada detail pesanan.",
  },
];

/**
 * Halaman cara kerja (PR-28, Bagian 6.1) dengan batas nonmedis
 * tertulis jelas.
 */
export default function CaraKerjaPage() {
  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <div className="mx-auto w-full max-w-[760px] px-4 py-10 sm:px-6">
          <p className="inline-flex min-h-[32px] items-center rounded-full bg-brand-soft px-3 text-base font-extrabold text-brand-strong">Dari pesan sampai selesai</p>
          <h1 className="mt-3 text-[32px] leading-[1.15] font-extrabold text-ink sm:text-4xl">Cara Kerja</h1>
          <p className="mt-3 text-lg leading-relaxed text-muted">
            Dari pesan sampai selesai, setiap langkah dan status uang tampil pada detail pesanan
            Anda.
          </p>

          <section aria-label="Langkah pemesanan" className="mt-8 rounded-card border border-line bg-surface px-5 py-6 sm:px-8">
            <Timeline steps={STEPS} ariaLabel="Langkah cara kerja Penjaga Hati" />
          </section>

          <section aria-labelledby="batas-judul" className="mt-6 rounded-card border border-line bg-surface px-5 py-6 sm:px-8">
            <h2 id="batas-judul" className="text-xl font-extrabold text-ink">
              Batas layanan nonmedis
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink">
              Mitra membantu makan dan minum, membantu ke kamar mandi, membantu berpindah,
              mengingatkan jadwal obat yang ditetapkan rumah sakit, menemani pasien, dan mencatat
              pesan dokter atau keluarga.
            </p>
            <p className="mt-3 text-base leading-relaxed text-ink">
              Tindakan medis bukan layanan ini. Suntik, infus, penentuan obat dan dosis, serta
              keputusan perawatan tetap kewenangan dokter dan perawat rumah sakit.
            </p>
          </section>

          <div className="mt-6">
            <Notice>
              Bila mitra tidak datang, Anda dapat memilih mitra pengganti atau pengembalian dana
              penuh untuk shift tersebut. Ketentuannya ada pada Kebijakan Refund.
            </Notice>
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/booking" className="w-full sm:w-auto">
              Pesan Pendamping
            </ButtonLink>
            <ButtonLink href="/syarat" variant="secondary" className="w-full sm:w-auto">
              Baca Syarat Layanan
            </ButtonLink>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
