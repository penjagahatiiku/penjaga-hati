/**
 * Kartu "Langkah Berikutnya" mitra (Fase A): SATU tombol primer yang
 * mengikuti status order. GPS tidak mengeksekusi langkah — hanya
 * menonjolkan teks bantuan bila mitra sudah dalam radius RS (≤300 m)
 * untuk status in_transit. Foto bukti tetap wajib di modal langkah
 * arrived/in_progress/service_done (perilaku tombol existing tidak diubah).
 */
"use client";

import { isAtHospital } from "@/utils/geo/distance";
import type { GeoPoint } from "@/utils/geo/distance";
import AcceptOrderButton from "./AcceptOrderButton";
import RejectOrderButton from "./RejectOrderButton";
import StartTransitButton from "./StartTransitButton";
import ArriveAtLocationButton from "./ArriveAtLocationButton";
import StartServiceButton from "./StartServiceButton";
import CompleteServiceButton from "./CompleteServiceButton";

export interface MitraNextStepCardProps {
  orderId: string;
  mitraId: string;
  status: string;
  mitraPoint: GeoPoint;
  hospitalPoint: GeoPoint;
  onSuccess: () => void | Promise<void>;
  onRejected: () => void | Promise<void>;
}

const STEP_COPY: Record<string, { title: string; hint: string }> = {
  waiting_mitra: {
    title: "Keputusan Anda",
    hint: "Terima untuk mulai bersiap, atau tolak bila benar-benar berhalangan. Penolakan tercatat sebagai strike sesuai aturan.",
  },
  accepted: {
    title: "Berangkat sekarang",
    hint: "Tekan tombol untuk menandai Anda dalam perjalanan ke lokasi pasien.",
  },
  in_transit: {
    title: "Tiba di lokasi",
    hint: "Unggah foto bukti tiba. Bila GPS Anda sudah di area RS, tombol ini yang paling relevan sekarang.",
  },
  arrived: {
    title: "Mulai pendampingan",
    hint: "Mulai setelah Anda benar-benar bersama pasien di lokasi.",
  },
  in_progress: {
    title: "Selesaikan layanan",
    hint: "Unggah foto penutup sebagai bukti layanan selesai dikerjakan.",
  },
  service_done: {
    title: "Menunggu keluarga",
    hint: "Pesanan menunggu konfirmasi keluarga. Bila tidak ada respons, sistem menyelesaikan otomatis setelah batas waktu.",
  },
  completed: {
    title: "Selesai",
    hint: "Saldo mitra sudah dikreditkan. Terima kasih sudah mendampingi.",
  },
};

export default function MitraNextStepCard({
  orderId,
  mitraId,
  status,
  mitraPoint,
  hospitalPoint,
  onSuccess,
  onRejected,
}: MitraNextStepCardProps) {
  const copy = STEP_COPY[status];
  if (!copy) return null;

  const atHospital = status === "in_transit" ? isAtHospital(mitraPoint, hospitalPoint) : null;

  return (
    <section
      aria-label="Langkah berikutnya"
      className="flex flex-col gap-3 rounded-2xl border-2 border-brand-evergreen/30 bg-emerald-50/50 p-5 shadow-sm"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-black text-brand-navy">{copy.title}</h2>
        <p className="text-sm leading-relaxed text-gray-600">{copy.hint}</p>
        {atHospital === true && (
          <p className="text-sm font-bold text-brand-evergreen">
            Titik GPS Anda terdeteksi di area RS. Unggah foto tiba sekarang.
          </p>
        )}
        {atHospital === false && (
          <p className="text-sm font-semibold text-amber-700">
            Titik GPS terakhir masih di luar area RS. Pastikan Anda memang sudah tiba sebelum mengunggah foto.
          </p>
        )}
      </div>

      {status === "waiting_mitra" && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <AcceptOrderButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} />
          <RejectOrderButton orderId={orderId} mitraId={mitraId} onSuccess={onRejected} />
        </div>
      )}
      {status === "accepted" && (
        <StartTransitButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} />
      )}
      {status === "in_transit" && (
        <ArriveAtLocationButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} />
      )}
      {status === "arrived" && (
        <StartServiceButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} />
      )}
      {status === "in_progress" && (
        <CompleteServiceButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} />
      )}
    </section>
  );
}
