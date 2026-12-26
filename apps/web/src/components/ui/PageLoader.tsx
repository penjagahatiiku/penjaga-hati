import { LoadingState } from "./States";

/**
 * Loading halaman penuh (PR-27): teks menyebut data apa yang dimuat
 * dan skeleton seukuran isi, tanpa animasi dekoratif. Pemanggil yang
 * memuat lama wajib memberi jalan error dengan tombol coba lagi di
 * halamannya sendiri, bukan loader tanpa henti.
 */
export default function PageLoader({ label = "Memuat halaman" }: { label?: string }) {
  return (
    <main className="flex flex-1 items-start justify-center bg-page px-4 py-16">
      <div className="w-full max-w-[640px]">
        <p className="mb-4 text-lg font-bold text-brand-strong">Penjaga Hati</p>
        <LoadingState label={label} />
      </div>
    </main>
  );
}
