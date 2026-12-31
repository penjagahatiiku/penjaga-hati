"use client";

/**
 * Kartu langkah berikutnya mitra (PR-30, Bagian 6.3): satu tombol
 * langkah saja mengikuti status, label persis rencana. GPS hanya
 * memberi keterangan jarak, tidak mengeksekusi langkah.
 */
import { isAtHospital, type GeoPoint } from "@/utils/geo/distance";
import { Notice } from "@/components/ui/States";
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
  hasNextSegment?: boolean;
  onSuccess: () => void | Promise<void>;
  onRejected: () => void | Promise<void>;
}

const STEP_COPY: Record<string, { title: string; hint: string }> = {
  waiting_mitra: {
    title: "Keputusan Anda",
    hint: "Terima untuk mulai bersiap, atau tolak dengan alasan bila benar-benar berhalangan. Menolak tawaran tidak dikenai catatan pelanggaran.",
  },
  accepted: {
    title: "Langkah berikutnya: berangkat",
    hint: "Tekan Mulai Perjalanan saat Anda berangkat ke rumah sakit.",
  },
  in_transit: {
    title: "Langkah berikutnya: tiba",
    hint: "Tekan Saya Tiba di Rumah Sakit dan unggah foto bukti tiba. Foto wajib.",
  },
  arrived: {
    title: "Langkah berikutnya: mulai mendampingi",
    hint: "Tekan Mulai Pendampingan setelah Anda bersama pasien. Foto wajib.",
  },
  in_progress: {
    title: "Langkah berikutnya: akhiri shift",
    hint: "Akhiri shift dengan foto dan catatan wajib. Bila ada mitra berikutnya, label tombol menjadi Serah Terima Shift.",
  },
  service_done: {
    title: "Menunggu konfirmasi",
    hint: "Shift selesai dikerjakan dan menunggu konfirmasi keluarga. Bila tidak ada respons, sistem menyelesaikan otomatis setelah batas waktu.",
  },
  completed: {
    title: "Selesai",
    hint: "Pendampingan selesai. Hak segmen tercatat di Pendapatan.",
  },
  cancelled: {
    title: "Pesanan dibatalkan",
    hint: "Pesanan ini dibatalkan. Hak dan refund mengikuti catatan segmen di Pendapatan bila ada.",
  },
};

export default function MitraNextStepCard({
  orderId,
  mitraId,
  status,
  mitraPoint,
  hospitalPoint,
  hasNextSegment = false,
  onSuccess,
  onRejected,
}: MitraNextStepCardProps) {
  const copy = STEP_COPY[status];
  if (!copy) return null;
  const atHospital = status === "in_transit" ? isAtHospital(mitraPoint, hospitalPoint) : null;

  return (
    <section aria-label="Langkah berikutnya" className="rounded-card border-2 border-brand bg-brand-soft p-5">
      <h2 className="text-lg font-bold text-ink">{copy.title}</h2>
      <p className="mt-1 text-base leading-relaxed text-muted">{copy.hint}</p>
      {atHospital === true ? (
        <div className="mt-3"><Notice>Titik GPS Anda dalam radius 300 meter dari rumah sakit. Ini bukan bukti tiba, foto tetap wajib.</Notice></div>
      ) : null}
      {atHospital === false ? (
        <div className="mt-3"><Notice tone="warning">Titik GPS terakhir masih di luar area rumah sakit. Pastikan Anda memang sudah tiba sebelum mengunggah foto.</Notice></div>
      ) : null}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        {status === "waiting_mitra" ? (
          <>
            <AcceptOrderButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} />
            <RejectOrderButton orderId={orderId} mitraId={mitraId} onSuccess={onRejected} />
          </>
        ) : null}
        {status === "accepted" ? <StartTransitButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} /> : null}
        {status === "in_transit" ? <ArriveAtLocationButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} /> : null}
        {status === "arrived" ? <StartServiceButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} /> : null}
        {status === "in_progress" ? (
          <CompleteServiceButton orderId={orderId} mitraId={mitraId} onSuccess={onSuccess} hasNextSegment={hasNextSegment} />
        ) : null}
      </div>
    </section>
  );
}
