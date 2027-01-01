"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { adminPost } from "@/utils/admin/api";
import { toast } from "@/utils/toast";
import ConfirmDialog from "./ConfirmDialog";

export interface CancelOrderButtonProps {
  orderId: string;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
  /** Admin memakai dialog; jalur customer tetap seperti semula. */
  useDialog?: boolean;
}

export default function CancelOrderButton({
  orderId,
  onSuccess,
  disabled = false,
  useDialog = false,
}: CancelOrderButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleAction = async () => {
    if (!useDialog) {
      const isConfirmed = await toast.confirm("Konfirmasi Batal", "Apakah Anda yakin ingin membatalkan pesanan ini?");
      if (!isConfirmed) return;
    }
    setConfirmOpen(false);
    setIsPending(true);
    try {
      const res = await adminPost(`/api/admin/orders/${orderId}/status`, { status: "cancelled" });
      if (res.success) {
        toast.success("Pesanan Dibatalkan", "Status pesanan berhasil diubah menjadi dibatalkan.");
        await onSuccess();
      } else {
        toast.error("Gagal Memperbarui Status", res.error || "Terjadi kesalahan.");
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
      onClick={() => (useDialog ? setConfirmOpen(true) : void handleAction())}
      disabled={isPending || disabled}
      className="min-h-[44px] flex items-center justify-center py-3 rounded-full border border-danger-soft text-danger font-bold text-sm hover:bg-danger-soft transition-colors disabled:opacity-50 w-full"
    >
      {isPending && <Loader2 size={16} className="animate-spin mr-2" />}
      <span>Batalkan Pesanan</span>
    </button>
    {useDialog ? (
      <ConfirmDialog
        open={confirmOpen}
        title="Batalkan Pesanan Ini?"
        description="Pesanan dibatalkan dan mitra tidak lagi ditugaskan. Bila pembayaran sudah terverifikasi, refund customer masuk antrean proses."
        confirmLabel="Batalkan Pesanan"
        danger
        pending={isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleAction()}
      />
    ) : null}
    </>
  );
}

