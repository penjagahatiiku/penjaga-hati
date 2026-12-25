/**
 * Web Mitra — Dashboard "Hari Ini".
 * Arah: jelas & cepat (alpine/evergreen di atas slate), toggle Online + GPS di atas
 * (reuse MitraOnlineCard asli), lalu tugas aktif + tawaran dengan countdown.
 */
import Link from "next/link";
import { Clock, MapPin, Wallet, Star, ArrowRight } from "lucide-react";
import { Badge, Kpi, SampleNote } from "../../shared/primitives";
import MitraOnlineCard from "./MitraOnlineCard";

export default function DashboardMitra() {
  return (
    <div className="min-h-full bg-slate-50 text-slate-900">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Ruang Mitra
          </p>
          <h1 className="text-lg font-semibold">Hari ini, 24 Des 2026</h1>
        </div>
        <Badge tone="green">Terverifikasi · Rating 4,9</Badge>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        <SampleNote />

        <MitraOnlineCard
          mitraId="demo-mitra"
          initialAvailable={false}
          isVerified
          hasBankDetails
          locationUpdatedAt={null}
        />

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi
            label="Tugas aktif"
            value="1"
            hint="Sesi 10.00–22.00 · RS Elisabeth"
            accent
          />
          <Kpi label="Tawaran menunggu" value="1" hint="SLA respons 5 menit" />
          <Kpi
            label="Pendapatan hari ini"
            value="Rp150.000"
            hint="Dari 1 tugas selesai"
          />
          <Kpi label="Penyelesaian bulan ini" value="12" hint="0 pembatalan" />
        </section>

        <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          {/* Tugas aktif */}
          <article className="rounded-lg border border-slate-200 bg-white">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-semibold">Tugas aktif</h2>
              <Link
                href="/preview"
                className="text-xs font-semibold text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
              >
                Lihat semua
              </Link>
            </header>
            <div className="space-y-4 px-5 py-4">
              <div className="rounded-md border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">Ibu Sari, 68 tahun</p>
                  <Badge tone="blue">Menuju RS</Badge>
                </div>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                  <MapPin size={15} aria-hidden="true" /> RS St. Elisabeth
                  Semarang · 2,4 km
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                  <Clock size={15} aria-hidden="true" /> Jadwal 10.00–22.00
                  (Bronze 12 jam)
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link
                    href="/preview"
                    className="inline-flex min-h-11 items-center gap-2 rounded-md bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                  >
                    Buka tugas <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                  <span className="inline-flex min-h-11 items-center rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700">
                    Navigasi ke RS
                  </span>
                </div>
              </div>
            </div>
          </article>

          {/* Tawaran masuk */}
          <article className="rounded-lg border border-amber-300 bg-white">
            <header className="flex items-center justify-between border-b border-amber-200 bg-amber-50 px-5 py-4">
              <h2 className="text-sm font-semibold text-amber-900">
                Tawaran baru
              </h2>
              <Badge tone="amber">Sisa 04:32</Badge>
            </header>
            <div className="space-y-3 px-5 py-4">
              <p className="font-semibold">Bapak Yusuf, 72 tahun</p>
              <p className="text-sm text-slate-600">
                RS Telogorejo · 3,1 km · Silver 12 jam
              </p>
              <p className="text-sm font-semibold text-emerald-800 tabular-nums">
                Rp180.000 bersih
              </p>
              <div
                className="h-2 overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label="Sisa waktu respons tawaran"
                aria-valuemin={0}
                aria-valuemax={300}
                aria-valuenow={28}
              >
                <div
                  className="h-full rounded-full bg-amber-600"
                  style={{ width: "9%" }}
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="min-h-11 flex-1 rounded-md bg-emerald-700 px-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                >
                  Terima
                </button>
                <button
                  type="button"
                  className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                >
                  Tolak
                </button>
              </div>
            </div>
          </article>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <article className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-5">
            <Wallet
              size={18}
              className="mt-0.5 text-emerald-700"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold">Rincian pendapatan</p>
              <p className="text-sm text-slate-600">
                Saldo tersedia Rp420.000 · menunggu komisi Rp30.000.
              </p>
            </div>
          </article>
          <article className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-5">
            <Star
              size={18}
              className="mt-0.5 text-amber-600"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-semibold">Ulasan terbaru</p>
              <p className="text-sm text-slate-600">
                “Komunikatif dan tepat waktu.” — keluarga pasien
              </p>
            </div>
          </article>
        </section>
      </main>
    </div>
  );
}
