"use client";

import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { adminPost } from "@/utils/admin/api";
import { toast } from "@/utils/toast";
import ConfirmDialog from "./ConfirmDialog";

export interface AssignMitraButtonProps {
  orderId: string;
  availableMitras: Array<{
    id: string;
    user_id?: string;
    users?: { full_name: string; phone?: string } | Array<{ full_name: string; phone?: string }>;
  }>;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
  disabledReason?: string | null;
  /** Nama mitra saat ini, untuk konfirmasi ganti mitra. */
  currentMitraName?: string | null;
}

export default function AssignMitraButton({
  orderId,
  availableMitras,
  onSuccess,
  disabled = false,
  disabledReason,
  currentMitraName,
}: AssignMitraButtonProps) {
  const [selectedMitraId, setSelectedMitraId] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const selectedName = (() => {
    const m = availableMitras.find((x) => x.id === selectedMitraId);
    const u = Array.isArray(m?.users) ? m?.users[0] : m?.users;
    return u?.full_name || "mitra terpilih";
  })();

  const handleAssign = async () => {
    if (!selectedMitraId) {
      toast.error("Pilih Mitra", "Silakan pilih mitra terlebih dahulu.");
      return;
    }

    setConfirmOpen(false);
    setIsPending(true);
    try {
      const res = await adminPost(`/api/admin/orders/${orderId}/mitra`, { mitraId: selectedMitraId });
      if (res.success) {
        toast.success("Mitra Ditugaskan", "Mitra berhasil ditugaskan untuk mendampingi pasien.");
        setSelectedMitraId("");
        await onSuccess();
      } else {
        toast.error("Gagal Menugaskan Mitra", res.error || "Terjadi kesalahan.");
      }
    } catch (err) {
      toast.error("Gagal menghubungi server", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menghubungi server.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex flex-col gap-5 relative z-10 w-full">
      <p className="text-muted text-sm leading-relaxed">
        Pilih salah satu mitra terverifikasi untuk mendampingi pasien ini.
      </p>

      <div className="flex flex-col gap-2">
        <label htmlFor={`assign-mitra-${orderId}`} className="text-[13px] font-extrabold uppercase text-muted tracking-widest">Pilih Mitra</label>
        <select
          id={`assign-mitra-${orderId}`}
          value={selectedMitraId}
          onChange={(e) => setSelectedMitraId(e.target.value)}
          disabled={isPending || disabled}
          className="min-h-[48px] w-full rounded-control border border-line bg-surface px-4 text-base text-ink disabled:opacity-50"
        >
          <option value="" className="text-ink">Pilih...</option>
          {availableMitras.map((m) => {
            const user = Array.isArray(m.users) ? m.users[0] : m.users;
            return (
              <option key={m.id} value={m.id} className="text-ink">
                {user?.full_name || "Tanpa Nama"}
              </option>
            );
          })}
        </select>
      </div>

      {disabled && disabledReason ? (
        <p role="status" className="rounded-control border border-line bg-warning-soft p-3 text-base font-semibold text-warning">{disabledReason}</p>
      ) : null}
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={isPending || !selectedMitraId || disabled}
        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong disabled:opacity-50"
      >
        {isPending ? (
          <Loader2 size={20} className="animate-spin" />
        ) : (
          <UserPlus size={20} />
        )}
        <span>{currentMitraName ? "Ganti Mitra" : "Tugaskan Mitra"}</span>
      </button>
      <ConfirmDialog
        open={confirmOpen}
        title={currentMitraName ? "Ganti Mitra Pesanan Ini?" : "Tugaskan Mitra Ini?"}
        description={currentMitraName
          ? `${currentMitraName} diganti ${selectedName}. Beri tahu customer dan mitra sebelumnya; segmen yang sudah berjalan mengikuti aturan serah terima.`
          : `${selectedName} ditugaskan mendampingi pasien untuk pesanan ini dan menerima pemberitahuan tugas.`}
        confirmLabel={currentMitraName ? "Ganti Mitra" : "Tugaskan Mitra"}
        pending={isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleAssign()}
      />
    </div>
  );
}

