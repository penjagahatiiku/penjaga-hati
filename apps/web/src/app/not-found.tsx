import { ButtonLink } from "@/components/ui/Button";

export default function NotFound() {
  return (
    <main className="flex flex-1 items-start justify-center bg-page px-4 py-16">
      <div className="w-full max-w-[640px] rounded-card border border-line bg-surface px-5 py-8 sm:px-8">
        <h1 className="text-2xl font-bold text-ink">Halaman Tidak Ditemukan</h1>
        <p className="mt-3 text-base leading-relaxed text-muted">
          Halaman yang Anda tuju tidak tersedia atau telah dipindahkan. Kembali ke beranda untuk
          melihat paket dan cara kerja, atau pesan pendamping langsung.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/booking" className="flex-1">
            Pesan Pendamping
          </ButtonLink>
          <ButtonLink href="/" variant="secondary" className="flex-1">
            Kembali ke Beranda
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
