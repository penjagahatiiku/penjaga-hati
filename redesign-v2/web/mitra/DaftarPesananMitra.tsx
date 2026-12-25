/**
 * Web Mitra — Daftar Pesanan Masuk.
 * Tabs status + kartu daftar dengan aksi utama tunggal (Terima / Detail).
 */
import Link from "next/link";
import { MapPin, Clock, ArrowRight } from "lucide-react";
import { Badge, SampleNote } from "../../shared/primitives";

const ITEMS = [
  {
    id: "TR-901",
    patient: "Bapak Yusuf, 72",
    hospital: "RS Telogorejo",
    condition: "Rawat inap pasca-stroke",
    schedule: "Besok, 08.00–20.00",
    pay: "Rp180.000",
    status: "Tawaran baru",
    tone: "amber" as const,
    sisa: "Sisa 04:32",
  },
  {
    id: "TR-788",
    patient: "Ibu Sari, 68",
    hospital: "RS St. Elisabeth",
    condition: "Pendampingan rawat inap",
    schedule: "Hari ini, 10.00–22.00",
    pay: "Rp150.000",
    status: "Berjalan",
    tone: "blue" as const,
    sisa: "Tiba 09.40",
  },
];

export default function DaftarPesananMitra() {
  return (
    <div className="min-h-full bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <h1 className="text-lg font-semibold">Pesanan Masuk</h1>
        <p className="text-sm text-slate-600">
          Respons tawaran dalam 5 menit agar tidak berstatus lewat SLA.
        </p>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 px-6 py-6">
        <SampleNote />
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter status pesanan">
          {[
            { label: "Tawaran baru (1)", active: true },
            { label: "Berjalan (1)", active: false },
            { label: "Selesai", active: false },
            { label: "Batal", active: false },
          ].map((t) => (
            <button
              key={t.label}
              type="button"
              role="tab"
              aria-selected={t.active}
              className={`min-h-11 rounded-md px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
                t.active
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <ul className="space-y-4">
          {ITEMS.map((o) => (
            <li
              key={o.id}
              className="rounded-lg border border-slate-200 bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {o.patient}{" "}
                    <span className="font-normal text-slate-500 tabular-nums">
                      · {o.id}
                    </span>
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                    <MapPin size={15} aria-hidden="true" /> {o.hospital} ·{" "}
                    {o.condition}
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                    <Clock size={15} aria-hidden="true" /> {o.schedule}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-600">Pembayaran bersih</p>
                  <p className="text-lg font-semibold tabular-nums text-emerald-800">
                    {o.pay}
                  </p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="flex items-center gap-2">
                  <Badge tone={o.tone}>{o.status}</Badge>
                  <span className="text-xs font-semibold text-slate-600 tabular-nums">
                    {o.sisa}
                  </span>
                </div>
                <div className="flex gap-2">
                  {o.status === "Tawaran baru" ? (
                    <>
                      <button
                        type="button"
                        className="min-h-11 rounded-md bg-emerald-700 px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
                      >
                        Terima Tugas
                      </button>
                      <button
                        type="button"
                        className="min-h-11 rounded-md border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                      >
                        Tolak
                      </button>
                    </>
                  ) : (
                    <Link
                      href="/preview"
                      className="inline-flex min-h-11 items-center gap-2 rounded-md bg-slate-900 px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                    >
                      Detail Tugas <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
