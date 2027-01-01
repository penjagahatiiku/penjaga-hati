"use client";

import { useEffect, useState } from "react";
import { formatTanggalJamWib } from "@/lib/format";
import { toast } from "@/utils/toast";
import { handoverCheckInAction } from "../actions";

const ITEMS = [
  { key: "kondisi_pasien", label: "Kondisi pasien sudah saya terima dari mitra sebelumnya" },
  { key: "obat_terakhir", label: "Obat terakhir dan jadwal berikutnya sudah jelas" },
  { key: "pesan_dokter_keluarga", label: "Pesan dokter / keluarga sudah saya terima" },
] as const;

/**
 * Konfirmasi serah terima mitra pengganti (PR-18): tampil hanya untuk mitra
 * segmen berikutnya yang belum check-in. Daftar periksa minimal wajib lengkap;
 * target check-in 15 menit sebelum segmen sebelumnya berakhir.
 */
export default function HandoverCheckInCard({
  orderId,
  mitraId,
  segmentIndex,
  segmentStartsAt,
  previousSegmentEndsAt,
  onSuccess,
}: {
  orderId: string;
  mitraId: string;
  segmentIndex: number;
  /** Jam mulai segmen Anda. */
  segmentStartsAt?: string | null;
  /** Jam berakhir segmen mitra sebelumnya, bila tercatat. */
  previousSegmentEndsAt?: string | null;
  onSuccess: () => void | Promise<void>;
}) {
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const complete = ITEMS.every((item) => checked[item.key]);
  // Target: 15 menit sebelum segmen sebelumnya berakhir (atau segmen
  // Anda mulai). Checklist tidak bisa dikirim lebih dari 2 jam sebelum
  // target agar tidak terkonfirmasi sebelum benar-benar bertemu mitra
  // sebelumnya.
  const targetMs = previousSegmentEndsAt
    ? new Date(previousSegmentEndsAt).getTime() - 15 * 60_000
    : segmentStartsAt
      ? new Date(segmentStartsAt).getTime() - 15 * 60_000
      : null;
  const tooEarly = targetMs != null && Number.isFinite(targetMs) && now < targetMs - 2 * 3_600_000;

  const submit = async () => {
    setBusy(true);
    try {
      const res = await handoverCheckInAction(orderId, mitraId, checked, note);
      if (res.success) {
        toast.success("Konfirmasi serah terima tercatat.");
        await onSuccess();
      } else {
        toast.error(res.error || "Konfirmasi serah terima gagal.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Konfirmasi serah terima shift"
      className="flex flex-col gap-3 rounded-card border-2 border-warning bg-warning-soft p-5"
    >
      <h2 className="text-base font-extrabold text-ink">
        Serah terima shift segmen {segmentIndex}
      </h2>
      <p className="text-sm leading-relaxed text-ink">
        Konfirmasi sebelum mitra sebelumnya selesai, idealnya 15 menit sebelum
        segmennya berakhir. Segmen sebelumnya tidak bisa ditutup sebelum Anda
        konfirmasi dengan daftar periksa lengkap.
        {targetMs != null && Number.isFinite(targetMs)
          ? ` Jam target konfirmasi: ${formatTanggalJamWib(new Date(targetMs).toISOString())}.`
          : ""}
        {segmentStartsAt ? ` Shift Anda mulai ${formatTanggalJamWib(segmentStartsAt)}.` : ""}
      </p>
      {tooEarly ? (
        <p className="rounded-control bg-warning-soft px-3 py-2 text-sm font-semibold text-warning">
          Masih terlalu dini untuk konfirmasi. Tombol aktif mulai 2 jam sebelum jam target, sesudah Anda
          bertemu mitra sebelumnya dan menerima kondisinya langsung.
        </p>
      ) : null}
      {ITEMS.map((item) => (
        <label key={item.key} className="flex items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0"
            checked={!!checked[item.key]}
            onChange={(e) => setChecked((c) => ({ ...c, [item.key]: e.target.checked }))}
          />
          <span>{item.label}</span>
        </label>
      ))}
      <label className="flex flex-col gap-1 text-sm text-ink">
        Catatan serah terima (opsional)
        <textarea
          className="min-h-[48px] rounded-control border border-line bg-surface px-3 py-2"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Kondisi pasien, obat terakhir, pesan dokter atau keluarga"
        />
      </label>
      <button
        type="button"
        disabled={!complete || busy || tooEarly}
        onClick={submit}
        className="min-h-12 rounded-full bg-brand px-4 font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "Menyimpan..." : "Kirim Serah Terima"}
      </button>
      {!complete && !tooEarly && (
        <p className="text-sm text-muted">Centang ketiga butir daftar periksa untuk mengaktifkan tombol.</p>
      )}
    </section>
  );
}
