import Link from "next/link";
import { getAdminQueueAction } from "./actions";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState, Notice } from "@/components/ui/States";
import { formatHariIniWib, formatRupiah, formatTanggalJamWib, formatUmurMenunggu } from "@/lib/format";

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
        title="Dashboard gagal dimuat"
        description={res.error}
        action={<ButtonLink href="/admin/dashboard" variant="secondary">Muat Ulang Dashboard</ButtonLink>}
      />
    );
  }

  const totalMendesak = res.queues.reduce((sum, queue) => sum + queue.count, 0);

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-extrabold leading-[1.25] text-ink">Dashboard</h1>
        <p className="mt-1 text-base text-muted">
          {formatHariIniWib()} (WIB). {totalMendesak > 0
            ? `${totalMendesak} pekerjaan menunggu, urut dari yang menunggu paling lama.`
            : "Tidak ada pekerjaan menunggu saat ini."}
        </p>
      </div>

      <section aria-label="Statistik operasional" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Pesanan hari ini", value: String(res.todayOrders), href: "/admin/pesanan" },
          { label: "Pesanan aktif", value: String(res.stats.activeOrders), href: "/admin/pesanan" },
          { label: "Pesanan selesai", value: String(res.stats.completedOrders), href: "/admin/pesanan" },
          { label: "Omzet bulan ini", value: formatRupiah(res.stats.omzetBulanIni), href: "/admin/laporan" },
          { label: "Mitra siap", value: `${res.stats.mitraSiap} dari ${res.stats.mitraTotal}`, href: "/admin/mitra" },
          { label: "Rumah sakit", value: String(res.stats.hospitals), href: "/admin/hospitals" },
          { label: "Total pesanan", value: String(res.stats.totalOrders), href: "/admin/pesanan" },
          { label: "Pesanan dibatalkan", value: String(res.stats.cancelledOrders), href: "/admin/pesanan" },
        ].map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="tile-press rounded-card border border-line bg-surface p-4 hover:bg-brand-tint"
          >
            <span className="block text-sm font-bold tracking-wide text-muted uppercase">{card.label}</span>
            <span className="mt-1 block text-2xl font-extrabold text-ink">{card.value}</span>
          </Link>
        ))}
      </section>

      <section aria-label="Pesanan tujuh hari terakhir" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Pesanan 7 Hari Terakhir</h2>
        <div className="mt-4 flex h-28 items-end gap-2">
          {res.stats.pesanan7Hari.map((hari, index) => {
            const maks = Math.max(1, ...res.stats.pesanan7Hari.map((h) => h.count));
            return (
              <div key={index} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-sm font-bold text-ink">{hari.count}</span>
                <div
                  className="w-full rounded-t-tile bg-brand"
                  style={{ height: `${Math.max(6, (hari.count / maks) * 72)}px` }}
                />
                <span className="text-sm text-muted">{hari.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <h2 className="text-lg font-bold text-ink">Perlu Tindakan</h2>

      {totalMendesak === 0 ? (
        <EmptyState
          title="Semua beres"
          description="Tidak ada segmen tanpa mitra, pembayaran menunggu, refund, dokumen mitra, atau keluhan terbuka."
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


      <Notice>
        Urutan kartu berubah mengikuti umur menunggu tertua. Segmen yang pencarian otomatisnya habis tetap butuh
        admin memilih mitra dari detail pesanan.
      </Notice>
    </div>
  );
}
