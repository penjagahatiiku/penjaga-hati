"use client";

import { useState } from "react";
import { CheckCircle, Loader2 } from "lucide-react";
import { approveMitraAction } from "@/app/admin/mitra/actions";
import { toast } from "@/utils/toast";
import ConfirmDialog from "./ConfirmDialog";

export interface ApproveMitraButtonProps {
  mitraId: string;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
  mitraName?: string;
}

export default function ApproveMitraButton({
  mitraId,
  onSuccess,
  disabled = false,
  mitraName,
}: ApproveMitraButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleVerify = async () => {
    setConfirmOpen(false);
    setIsPending(true);
    try {
      const result = await approveMitraAction(mitraId, "Disetujui oleh admin");
      if (result.success) {
        toast.success("Mitra Disetujui", "Mitra berhasil disetujui.");
        await onSuccess();
      } else {
        toast.error("Gagal Menyetujui Mitra", result.error || "Terjadi kesalahan.");
      }
    } catch (err) {
      toast.error("Gagal menghubungi server", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menghubungi server.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <>
    <button
      type="button"
      onClick={() => { if (!disabled) setConfirmOpen(true); }}
      disabled={isPending || disabled}
      className="inline-flex min-h-[48px] items-center px-4 py-2 bg-brand text-white rounded-full  text-sm font-semibold hover:bg-brand-strong transition-colors disabled:opacity-50 flex items-center gap-2"
    >
      {isPending ? (
        <Loader2 size={16} className="animate-spin" />
      ) : (
        <CheckCircle size={16} />
      )}
      <span>Setujui Mitra</span>
    </button>
    <ConfirmDialog
      open={confirmOpen}
      title="Setujui Mitra Ini?"
      description={`${mitraName ? `${mitraName} ` : "Mitra ini "}akan berlabel terverifikasi dan dapat menerima penugasan. Pastikan dokumen di atas sudah diperiksa satu per satu.`}
      confirmLabel="Setujui Mitra"
      pending={isPending}
      onCancel={() => setConfirmOpen(false)}
      onConfirm={() => void handleVerify()}
    />
    </>
  );
}

