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
        <h1 className="text-[28px] font-bold leading-[1.25] text-ink">Antrean</h1>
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {res.queues.map((queue) => (
          <Link
            key={queue.key}
            href={queue.href}
            className={`block rounded-card border bg-surface p-5 hover:bg-brand-soft ${
              queue.count > 0 ? "border-warning" : "border-line"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-bold text-ink">{queue.label}</h2>
              <span className={`text-3xl font-bold ${queue.count > 0 ? "text-warning" : "text-muted"}`}>{queue.count}</span>
            </div>
            <p className="mt-1 text-base leading-relaxed text-muted">{queue.detail}</p>
            {queue.count > 0 && queue.oldestAt ? (
              <p className="mt-2 text-base font-semibold text-warning">
                Paling lama {formatUmurMenunggu(queue.oldestAt)}, sejak {formatTanggalJamWib(queue.oldestAt)}.
              </p>
            ) : (
              <p className="mt-2 text-base text-muted">Tidak ada yang menunggu.</p>
            )}
            <span className="mt-3 inline-block text-base font-semibold text-brand-strong underline">Buka daftar</span>
          </Link>
        ))}
      </div>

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
