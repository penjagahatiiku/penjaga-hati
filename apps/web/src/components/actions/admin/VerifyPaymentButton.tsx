"use client";

import { useState } from "react";
import { Loader2, Check } from "lucide-react";
import { adminPost } from "@/utils/admin/api";
import { toast } from "@/utils/toast";
import ConfirmDialog from "./ConfirmDialog";

export interface VerifyPaymentButtonProps {
  paymentId: string;
  orderId: string;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
  /** Alasan gerbang (bukti/nominal) ditampilkan di bawah tombol. */
  disabledReason?: string | null;
  /** Isi konfirmasi: nominal tagihan vs bukti, peringatan duplikat. */
  confirmDescription?: string;
}

export default function VerifyPaymentButton({
  paymentId,
  onSuccess,
  disabled = false,
  disabledReason,
  confirmDescription,
}: VerifyPaymentButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const handleVerify = async () => {
    if (disabled) return;
    setConfirmOpen(false);

    setIsPending(true);
    try {
      const res = await adminPost(`/api/admin/payments/${paymentId}/verify`);
      if (res.success) {
        toast.success("Pembayaran terverifikasi", "Pencarian mitra per segmen dimulai dan customer diberi tahu.");
        await onSuccess();
      } else {
        toast.error("Gagal Memverifikasi", res.error || "Terjadi kesalahan.");
      }
    } catch (err) {
      toast.error("Gagal menghubungi server", err instanceof Error ? err.message : "Gagal menghubungi server.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="flex flex-[2] flex-col gap-2">
    <button
      type="button"
      onClick={() => { if (!disabled) setConfirmOpen(true); }}
      disabled={isPending || disabled}
      className={`flex-[2] flex items-center justify-center rounded-control min-h-[48px] py-3 px-6 gap-2 ${disabled ? 'bg-line text-muted border border-line cursor-not-allowed' : 'bg-brand hover:bg-success text-white  hover:shadow-emerald-900/35 active:scale-95 disabled:opacity-50 disabled:pointer-events-none'} font-semibold text-sm transition-colors disabled:opacity-50 disabled:pointer-events-none motion-reduce:transition-none`}
    >
      {isPending ? (
        <Loader2 size={18} className="animate-spin motion-reduce:animate-none" />
      ) : (
        <Check size={18} />
      )}
      <span>Pembayaran Cocok, Verifikasi</span>
    </button>
    {disabled && disabledReason ? (
      <p role="status" className="text-sm font-semibold text-danger">{disabledReason}</p>
    ) : null}
    <ConfirmDialog
      open={confirmOpen}
      title="Verifikasi Pembayaran Ini?"
      description={confirmDescription ?? "Nominal dan bukti cocok? Verifikasi memicu pencarian mitra per segmen dan notifikasi customer."}
      confirmLabel="Verifikasi Pembayaran"
      pending={isPending}
      onCancel={() => setConfirmOpen(false)}
      onConfirm={() => void handleVerify()}
    />
    </div>
  );
}
