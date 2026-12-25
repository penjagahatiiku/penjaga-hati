/**
 * Web Admin — Dashboard Antrean Aksi.
 * Prinsip: antrean yang harus dihabiskan di atas, angka ringkas, grafik di bawah.
 */
import Link from "next/link";
import {
  ShieldAlert,
  CreditCard,
  UserCheck,
  ClipboardList,
  ArrowRight,
  BarChart3,
} from "lucide-react";
import { Badge, Kpi, SampleNote } from "../../shared/primitives";

const QUEUE = [
  {
    icon: CreditCard,
    title: "Verifikasi pembayaran",
    desc: "Cocokkan bukti transfer dengan mutasi bank.",
    count: 3,
    href: "/preview",
    tone: "red" as const,
  },
  {
    icon: ClipboardList,
    title: "Pesanan tanpa mitra",
    desc: "Auto-dispatch gagal / kedaluwarsa — tetapkan manual.",
    count: 2,
    href: "/preview",
    tone: "amber" as const,
  },
  {
    icon: UserCheck,
    title: "Mitra menunggu verifikasi",
    desc: "Periksa dokumen & rekening sebelum aktif.",
    count: 4,
    href: "/preview",
    tone: "blue" as const,
  },
  {
    icon: ShieldAlert,
    title: "Sengketa terbuka",
    desc: "Butuh keputusan refund / penggantian mitra.",
    count: 1,
    href: "/preview",
    tone: "red" as const,
  },
];

const RECENT = [
  { id: "ORD-2481", patient: "Bapak Yusuf", status: "Menunggu verifikasi", tone: "amber" as const },
  { id: "ORD-2479", patient: "Ibu Sari", status: "Berjalan", tone: "blue" as const },
  { id: "ORD-2476", patient: "Ibu Ratna", status: "Selesai", tone: "green" as const },
];

export default function DashboardAdmin() {
  return (
    <div className="min-h-full bg-slate-50 text-slate-900">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Konsol Admin
          </p>
          <h1 className="text-lg font-semibold">Antrean hari ini</h1>
        </div>
        <Badge tone="amber">10 item menunggu</Badge>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 md:px-6 lg:px-8">
        <SampleNote />

        {/* Antrean aksi di paling atas */}
        <section aria-label="Antrean aksi">
          <h2 className="text-sm font-medium text-slate-600">Prioritas</h2>
          <ul className="mt-2 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {QUEUE.map((q) => {
              const Icon = q.icon;
              return (
                <li key={q.title}>
                  <Link
                    href={q.href}
                    className="flex h-full flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 transition-colors duration-150 hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Icon size={18} className="text-slate-700" aria-hidden="true" />
                      <Badge tone={q.tone}>{q.count} menunggu</Badge>
                    </div>
                    <div className="mt-3">
                      <p className="text-sm font-semibold">{q.title}</p>
                      <p className="mt-1 text-xs text-slate-600">{q.desc}</p>
                    </div>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                      Buka antrean <ArrowRight size={14} aria-hidden="true" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Pendapatan terverifikasi" value="Rp12.450.000" hint="7 hari terakhir" />
          <Kpi label="Pesanan aktif" value="14" hint="Termasuk menunggu mitra" />
          <Kpi label="Mitra online" value="6" hint="GPS segar < 15 menit" accent />
          <Kpi label="Menunggu verifikasi" value="3" hint="Pembayaran manual" />
        </section>

        <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <article className="rounded-lg border border-slate-200 bg-white">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-semibold">Pesanan terbaru</h2>
              <Link
                href="/preview"
                className="text-xs font-semibold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Semua pesanan
              </Link>
            </header>
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th scope="col" className="px-5 py-2.5 font-medium">ID</th>
                  <th scope="col" className="px-5 py-2.5 font-medium">Pasien</th>
                  <th scope="col" className="px-5 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {RECENT.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-medium tabular-nums">{r.id}</td>
                    <td className="px-5 py-3">{r.patient}</td>
                    <td className="px-5 py-3">
                      <Badge tone={r.tone}>{r.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </article>

          <article className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <BarChart3 size={18} className="text-slate-700" aria-hidden="true" />
              <h2 className="text-sm font-semibold">Ringkasan operasional</h2>
            </div>
            <p className="text-sm text-slate-600">
              Grafik tren dipindah ke halaman Laporan; dashboard menampilkan
              antrean aksi dan angka ringkas saja.
            </p>
            <div className="mt-auto rounded-md bg-slate-50 p-3 text-xs text-slate-600">
              SLA tawaran mitra: 5 menit · GPS segar: 15 menit · Auto-complete: 5
              jam.
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}
