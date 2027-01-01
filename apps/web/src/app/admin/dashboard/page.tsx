import Link from "next/link";
import { getAdminQueueAction } from "./actions";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState, Notice } from "@/components/ui/States";
import { formatHariIniWib, formatTanggalJamWib, formatUmurMenunggu } from "@/lib/format";

/**
 * Antrean admin (PR-31, Bagian 6.4): pekerjaan paling mendesak
 * dulu dengan umur menunggu, angka ringkasan sesudah antrean.
 * Setiap kartu antrean adalah tautan ke daftar tersaringnya.
 */
export default async function AdminAntreanPage() {
  const res = await getAdminQueueAction();
  if (!res.success) {
    return (
      <ErrorState
        title="Antrean gagal dimuat"
        description={res.error}
        action={<ButtonLink href="/admin/dashboard" variant="secondary">Muat Ulang Antrean</ButtonLink>}
      />
    );
  }

  const totalMendesak = res.queues.reduce((sum, queue) => sum + queue.count, 0);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-extrabold leading-[1.25] text-ink">Antrean</h1>
        <p className="mt-1 text-base text-muted">
          {formatHariIniWib()} (WIB). {totalMendesak > 0
            ? `${totalMendesak} pekerjaan menunggu, urut dari yang menunggu paling lama.`
            : "Tidak ada pekerjaan menunggu saat ini."}
        </p>
      </div>

      {totalMendesak === 0 ? (
        <EmptyState
          title="Antrean bersih"
          description="Tidak ada segmen tanpa mitra, pembayaran menunggu, refund, dokumen mitra, atau sengketa terbuka."
          action={<ButtonLink href="/admin/pesanan" variant="secondary">Lihat Pesanan</ButtonLink>}
        />
      ) : null}

      <ol aria-label="Daftar keputusan" className="flex flex-col gap-3">
        {res.queues.map((queue) => (
          <li key={queue.key}>
            <Link
              href={queue.href}
              className={`tile-press flex min-h-[76px] items-center gap-4 rounded-card border bg-surface p-4 hover:bg-brand-tint sm:p-5 ${
                queue.count > 0 ? "border-warning" : "border-line"
              }`}
            >
              <span
                aria-hidden="true"
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-tile text-2xl font-extrabold ${
                  queue.count > 0 ? "bg-warning-soft text-warning" : "bg-page text-muted"
                }`}
              >
                {queue.count}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-lg font-extrabold text-ink">{queue.label}</span>
                <span className="mt-0.5 block text-base leading-relaxed text-muted">{queue.detail}</span>
                {queue.count > 0 && queue.oldestAt ? (
                  <span className="mt-1 block text-base font-bold text-warning">
                    Paling lama {formatUmurMenunggu(queue.oldestAt)}, sejak {formatTanggalJamWib(queue.oldestAt)}.
                  </span>
                ) : (
                  <span className="mt-1 block text-base text-muted">Tidak ada yang menunggu.</span>
                )}
              </span>
              <span className="hidden shrink-0 rounded-full bg-brand-soft px-4 py-2 text-base font-bold text-brand-strong sm:inline-block">
                Buka daftar
              </span>
            </Link>
          </li>
        ))}
      </ol>

      <section aria-label="Ringkasan hari ini" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Ringkasan Hari Ini</h2>
        <p className="mt-2 text-base text-muted">
          Pesanan dibuat hari ini: <span className="font-bold text-ink">{res.todayOrders}</span>. Angka omzet dan
          laporan lengkap ada di Laporan dengan definisi tertulis.
        </p>
        <div className="mt-3">
          <ButtonLink href="/admin/laporan" variant="secondary">Lihat Laporan</ButtonLink>
        </div>
      </section>

      <Notice>
        Urutan kartu berubah mengikuti umur menunggu tertua. Segmen yang pencarian otomatisnya habis tetap butuh
        admin memilih mitra dari detail pesanan.
      </Notice>
    </div>
  );
}
