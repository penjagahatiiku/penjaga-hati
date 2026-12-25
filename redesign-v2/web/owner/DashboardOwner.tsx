/**
 * Web Owner — Dashboard Keuangan & Kesehatan Operasional.
 * Prinsip: angka utama (laba bersih) satu fokus, rincian komisi/refund/payout,
 * lalu tabel pesanan bermasalah. Grafik penuh ada di halaman Keuangan.
 */
import Link from "next/link";
import { ArrowRight, TrendingUp, Wallet, Percent } from "lucide-react";
import { Badge, Kpi, SampleNote } from "../../shared/primitives";

const PAYOUTS = [
  { mitra: "Dewi Lestari", amount: "Rp420.000", status: "Menunggu persetujuan", tone: "amber" as const },
  { mitra: "Rizky Pratama", amount: "Rp275.000", status: "Diproses", tone: "blue" as const },
];

export default function DashboardOwner() {
  return (
    <div className="min-h-full bg-slate-50 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Kepemilikan
          </p>
          <h1 className="text-lg font-semibold">Laba bersih & kesehatan layanan</h1>
        </div>
        <Link
          href="/preview"
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
        >
          Buka keuangan <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 md:px-6 lg:px-8">
        <SampleNote />

        {/* Satu angka utama dominan */}
        <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <article className="rounded-lg border border-emerald-800/20 bg-emerald-900 p-6 text-white">
            <p className="flex items-center gap-2 text-sm font-medium text-emerald-100">
              <TrendingUp size={16} aria-hidden="true" /> Laba bersih (komisi −
              refund, contoh)
            </p>
            <p className="mt-2 text-4xl font-semibold tabular-nums">
              Rp4.820.000
            </p>
            <p className="mt-1 text-sm text-emerald-100/90">
              Bulan ini · 32 pesanan selesai · take rate rata-rata 20%
            </p>
            <dl className="mt-5 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
              <div>
                <dt className="text-emerald-100/80">Komisi terkumpul</dt>
                <dd className="font-semibold tabular-nums">Rp5.100.000</dd>
              </div>
              <div>
                <dt className="text-emerald-100/80">Refund dieksekusi</dt>
                <dd className="font-semibold tabular-nums">Rp280.000</dd>
              </div>
              <div>
                <dt className="text-emerald-100/80">Payout menunggu</dt>
                <dd className="font-semibold tabular-nums">Rp695.000</dd>
              </div>
            </dl>
          </article>

          <div className="grid gap-4">
            <Kpi label="Pesanan aktif" value="14" hint="Lintas status berjalan" />
            <Kpi
              label="Mitra terverifikasi"
              value="38"
              hint="6 online · 2 menunggu verifikasi"
            />
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <article className="rounded-lg border border-slate-200 bg-white">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-semibold">Payout mitra menunggu</h2>
              <Wallet size={16} className="text-slate-600" aria-hidden="true" />
            </header>
            <ul className="divide-y divide-slate-100">
              {PAYOUTS.map((p) => (
                <li
                  key={p.mitra}
                  className="flex items-center justify-between gap-3 px-5 py-3.5 text-sm"
                >
                  <div>
                    <p className="font-semibold">{p.mitra}</p>
                    <Badge tone={p.tone}>{p.status}</Badge>
                  </div>
                  <span className="font-semibold tabular-nums">{p.amount}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <Percent size={16} className="text-slate-600" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Kesehatan operasional</h2>
            </div>
            <ul className="mt-3 space-y-3 text-sm text-slate-700">
              <li className="flex justify-between gap-3">
                <span>Pesanan gagal auto-dispatch</span>
                <span className="font-semibold tabular-nums">2</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>Mitra terkena strike minggu ini</span>
                <span className="font-semibold tabular-nums">1</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>Sengketa terbuka</span>
                <span className="font-semibold tabular-nums">1</span>
              </li>
            </ul>
          </article>
        </section>
      </main>
    </div>
  );
}
