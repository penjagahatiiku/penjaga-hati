/**
 * Preview mobile di browser: bingkai HP untuk meninjau layar React Native
 * di redesign-v2/mobile/ tanpa menjalankan Expo. Isi mengikuti layar RN.
 */
import { Wifi, Battery } from "lucide-react";

function PhoneFrame({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3">
      <p className="text-xs font-semibold text-slate-600">{title}</p>
      <div className="w-[340px] rounded-[2rem] border-[10px] border-slate-900 bg-white shadow-sm">
        <div className="flex items-center justify-between rounded-t-[1.4rem] bg-white px-5 pt-2 text-[10px] font-semibold text-slate-700">
          <span>09.41</span>
          <span className="flex items-center gap-1">
            <Wifi size={11} aria-hidden="true" />
            <Battery size={11} aria-hidden="true" />
          </span>
        </div>
        <div className="max-h-[640px] overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

export function MobilePelangganPreview() {
  return (
    <PhoneFrame title="Mobile · Pelanggan">
      <div className="space-y-4 bg-[#FBF9F4] p-1 text-slate-900">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold tracking-wide text-teal-700">
              PENJAGA HATI
            </p>
            <p className="text-lg font-bold">Selamat pagi, Nia</p>
          </div>
          <span className="rounded-md bg-teal-700 px-3 py-2 text-xs font-bold text-white">
            + Pesan
          </span>
        </div>
        <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900">
          Contoh data — bukan data produksi.
        </p>
        <div className="rounded-lg border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">Pendampingan berjalan</p>
            <span className="rounded bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-700">
              Mitra menuju RS
            </span>
          </div>
          <p className="mt-2 text-base font-bold">Ibu Sari, 68 tahun</p>
          <p className="text-xs text-slate-600">
            RS St. Elisabeth — Kamar 204
          </p>
          <p className="text-xs text-slate-600">Hari ini, 10.00–22.00</p>
          <p className="mt-3 rounded-md border border-stone-200 py-2 text-center text-xs font-bold">
            Lacak Pendampingan
          </p>
        </div>
        <div className="rounded-lg border border-stone-200 bg-white p-4">
          <p className="text-sm font-bold">Perlu tindakan Anda</p>
          <p className="mt-2 text-xs font-semibold">Unggah bukti transfer</p>
          <p className="text-xs text-slate-600">
            Pesanan Bapak Yusuf menunggu pembayaran.
          </p>
        </div>
      </div>
    </PhoneFrame>
  );
}

export function MobileMitraPreview() {
  return (
    <PhoneFrame title="Mobile · Mitra">
      <div className="space-y-3 bg-[#F4F6F8] p-1 text-slate-900">
        <div className="flex items-center justify-between rounded-xl bg-[#1E3A5F] p-4 text-white">
          <div>
            <p className="text-base font-bold">Status: Offline</p>
            <p className="text-[11px] text-slate-300">
              Aktifkan untuk menerima tawaran.
            </p>
          </div>
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-12 items-center rounded-full bg-slate-500 p-1"
          >
            <span className="h-5 w-5 rounded-full bg-white" />
          </span>
        </div>
        <p className="rounded-md border border-slate-200 bg-white py-2 text-center text-xs font-bold text-[#1E3A5F]">
          Perbarui GPS
        </p>
        <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900">
          Contoh data — bukan data produksi.
        </p>
        <div className="rounded-lg border border-amber-300 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">Tawaran baru</p>
            <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800">
              Sisa 04:32
            </span>
          </div>
          <p className="mt-2 text-base font-bold">Bapak Yusuf, 72 tahun</p>
          <p className="text-xs text-slate-600">
            RS Telogorejo · 3,1 km · Silver 12 jam
          </p>
          <p className="mt-1 text-sm font-bold text-teal-700">
            Rp180.000 bersih
          </p>
          <div className="mt-2 h-2 rounded-full bg-slate-200">
            <div className="h-2 w-[9%] rounded-full bg-amber-600" />
          </div>
          <div className="mt-3 flex gap-2">
            <span className="flex-1 rounded-md bg-teal-700 py-2 text-center text-xs font-bold text-white">
              Terima
            </span>
            <span className="rounded-md border border-slate-200 bg-white px-4 py-2 text-center text-xs font-bold">
              Tolak
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">Tugas aktif</p>
            <span className="rounded bg-sky-50 px-2 py-0.5 text-[10px] font-bold text-sky-800">
              Menuju RS
            </span>
          </div>
          <p className="mt-2 text-base font-bold">Ibu Sari, 68 tahun</p>
          <p className="text-xs text-slate-600">RS St. Elisabeth · 2,4 km</p>
          <p className="mt-2 rounded-md bg-teal-700 py-2 text-center text-xs font-bold text-white">
            Buka Tugas
          </p>
        </div>
      </div>
    </PhoneFrame>
  );
}
