"use client";

import { useEffect, useState } from "react";
import { rejectOrderAction } from "@/app/mitra/pesanan/actions";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { toast } from "@/utils/toast";

export interface RejectOrderButtonProps {
  orderId: string;
  mitraId: string;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
}

const ALASAN = [
  "Jadwal bentrok dengan tugas lain",
  "Sedang sakit atau berhalangan",
  "Lokasi rumah sakit terlalu jauh",
  "Alasan lain",
] as const;

/** Tolak tawaran dengan pilihan alasan (Bagian 6.3). Menolak tidak dihukum catatan pelanggaran. */
export default function RejectOrderButton({ orderId, mitraId, onSuccess, disabled = false }: RejectOrderButtonProps) {
  const [open, setOpen] = useState(false);
  const [alasan, setAlasan] = useState<string>(ALASAN[0]);
  const [lainnya, setLainnya] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [isPending, setIsPending] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isPending) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, isPending]);

  const close = () => setOpen(false);

  const handleReject = async () => {
    const reason = alasan === "Alasan lain" ? lainnya.trim() : alasan;
    if (!reason) {
      setError("Tulis alasan penolakan agar admin tahu sebabnya.");
      return;
    }
    setError(undefined);
    setIsPending(true);
    try {
      const res = await rejectOrderAction(orderId, mitraId, reason);
      if (res.success) {
        toast.success("Tawaran ditolak", "Segmen ditawarkan ke mitra berikutnya. Menolak tawaran tidak dikenai catatan pelanggaran.");
        setOpen(false);
        await onSuccess();
      } else {
        toast.error("Tawaran belum bisa ditolak", res.error || "Coba lagi beberapa saat.");
      }
    } catch {
      toast.error("Tawaran belum bisa ditolak", "Gagal menghubungi server. Coba lagi beberapa saat.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)} disabled={disabled} className="min-h-[52px] w-full flex-1 sm:w-auto">
        Tolak
      </Button>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="tolak-judul">
          <div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-modal bg-surface p-5 sm:p-6">
            <h3 id="tolak-judul" className="text-lg font-bold text-ink">Tolak Tawaran Ini?</h3>
            <p className="mt-2 text-base leading-relaxed text-muted">
              Segmen akan ditawarkan ke mitra berikutnya. Menolak tawaran yang belum diterima tidak dikenai catatan pelanggaran.
            </p>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold text-ink">Alasan penolakan (wajib)</legend>
              <div className="mt-2 flex flex-col gap-2">
                {ALASAN.map((item) => (
                  <label key={item} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-control border border-line px-3 text-base text-ink has-checked:border-brand has-checked:bg-brand-soft">
                    <input
                      type="radio"
                      name="alasan-tolak"
                      value={item}
                      checked={alasan === item}
                      onChange={() => setAlasan(item)}
                      className="h-5 w-5 accent-brand"
                    />
                    {item}
                  </label>
                ))}
              </div>
            </fieldset>
            {alasan === "Alasan lain" ? (
              <div className="mt-3">
                <TextAreaField
                  id="alasan-tolak-lainnya"
                  label="Tulis alasan penolakan"
                  required
                  error={error}
                  value={lainnya}
                  onChange={(e) => setLainnya(e.target.value)}
                  rows={3}
                />
              </div>
            ) : error ? (
              <p role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>
            ) : null}
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={close} disabled={isPending}>Batal</Button>
              <Button variant="danger" onClick={handleReject} disabled={isPending}>
                {isPending ? "Memproses..." : "Tolak Tawaran"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
