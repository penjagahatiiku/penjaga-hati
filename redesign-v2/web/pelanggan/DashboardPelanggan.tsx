/**
 * Web Pelanggan — Dashboard "Kelola Pendampingan".
 * Arah: hangat & tenang (krem + evergreen), fokus aksi utama: Pesan Baru + status order terdekat.
 * Semua data di layar ini contoh (data-sample) sampai disambungkan ke Supabase.
 */
import Link from "next/link";
import {
  CalendarPlus,
  Clock,
  MapPin,
  PhoneCall,
  ShieldCheck,
  ChevronRight,
} from "lucide-react";
import { Badge, SampleNote } from "../../shared/primitives";

const ORDERS = [
  {
    id: "PH-2412-01",
    patient: "Ibu Sari (68)",
    hospital: "RS St. Elisabeth Semarang",
    status: "Pendampingan berjalan",
    tone: "green" as const,
    eta: "Mitra tiba 09.40",
  },
  {
    id: "PH-2412-02",
    patient: "Bapak Yusuf (72)",
    hospital: "RS Telogorejo",
    status: "Menunggu verifikasi pembayaran",
    tone: "amber" as const,
    eta: "Bukti transfer terunggah",
  },
];

export default function DashboardPelanggan() {
  return (
    <div className="min-h-full bg-[#FBF9F4] text-slate-900">
      <header className="flex items-center justify-between border-b border-stone-200 bg-white px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Penjaga Hati
          </p>
          <h1 className="text-lg font-semibold">Selamat pagi, Nia</h1>
        </div>
        <Link
          href="/preview"
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-emerald-700 px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        >
          <CalendarPlus size={16} aria-hidden="true" />
          Pesan Pendamping
        </Link>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        <SampleNote />

        {/* Status utama: satu order aktif, bukan 4 kartu statistik sejajar */}
        <section className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <article className="rounded-lg border border-stone-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900">
                Pendampingan berjalan
              </h2>
              <Badge tone="green">Mitra menuju RS</Badge>
            </div>
            <p className="mt-3 text-xl font-semibold">Ibu Sari, 68 tahun</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <MapPin size={15} aria-hidden="true" /> RS St. Elisabeth Semarang
              — Kamar 204
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-4 rounded-md bg-stone-50 p-4 text-sm">
              <div>
                <dt className="text-slate-600">Mitra</dt>
                <dd className="font-semibold">Dewi Lestari</dd>
              </div>
              <div>
                <dt className="text-slate-600">Estimasi tiba</dt>
                <dd className="font-semibold tabular-nums">09.40 WIB</dd>
              </div>
              <div>
                <dt className="text-slate-600">Jadwal</dt>
                <dd className="font-semibold">Hari ini, 10.00–22.00</dd>
              </div>
              <div>
                <dt className="text-slate-600">Paket</dt>
                <dd className="font-semibold">Bronze 12 jam</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/preview"
                className="inline-flex min-h-11 items-center gap-2 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                Lacak Pendampingan <ChevronRight size={16} aria-hidden="true" />
              </Link>
              <a
                href="https://wa.me/628112889959"
                className="inline-flex min-h-11 items-center gap-2 rounded-md border border-stone-300 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors duration-150 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <PhoneCall size={16} aria-hidden="true" /> Hubungi CS
              </a>
            </div>
          </article>

          <aside className="flex flex-col gap-4">
            <article className="rounded-lg border border-stone-200 bg-white p-5">
              <h2 className="text-sm font-semibold">Perlu tindakan Anda</h2>
              <ul className="mt-3 space-y-3 text-sm">
                <li className="flex items-start gap-2">
                  <Clock
                    size={16}
                    className="mt-0.5 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">Unggah bukti transfer</p>
                    <p className="text-slate-600">
                      Pesanan Bapak Yusuf menunggu pembayaran.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <ShieldCheck
                    size={16}
                    className="mt-0.5 shrink-0 text-emerald-700"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">Konfirmasi layanan selesai</p>
                    <p className="text-slate-600">
                      Aktif jika mitra sudah menyatakan selesai.
                    </p>
                  </div>
                </li>
              </ul>
            </article>
            <article className="rounded-lg border border-emerald-200 bg-emerald-50 p-5">
              <p className="text-sm font-semibold text-emerald-900">
                Jaminan pengganti mitra
              </p>
              <p className="mt-1 text-sm text-emerald-900/80">
                Jika mitra berhalangan mendadak, admin menugaskan pengganti
                terverifikasi tanpa biaya tambahan.
              </p>
            </article>
          </aside>
        </section>

        {/* Riwayat singkat: tabel/list, bukan grid kartu identik */}
        <section className="rounded-lg border border-stone-200 bg-white">
          <header className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
            <h2 className="text-sm font-semibold">Semua pesanan</h2>
            <span className="text-xs text-slate-600 tabular-nums">
              2 pesanan · contoh
            </span>
          </header>
          <ul className="divide-y divide-stone-100">
            {ORDERS.map((o) => (
              <li
                key={o.id}
                className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold">
                    {o.patient}{" "}
                    <span className="font-normal text-slate-500 tabular-nums">
                      · {o.id}
                    </span>
                  </p>
                  <p className="text-sm text-slate-600">{o.hospital}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={o.tone}>{o.status}</Badge>
                  <span className="text-xs text-slate-600">{o.eta}</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
