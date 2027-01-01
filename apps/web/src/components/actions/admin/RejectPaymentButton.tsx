"use client";

import { useEffect, useState } from "react";
import { Loader2, X, AlertTriangle } from "lucide-react";
import { adminPost } from "@/utils/admin/api";
import { toast } from "@/utils/toast";

export interface RejectPaymentButtonProps {
  paymentId: string;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
}

export default function RejectPaymentButton({
  paymentId,
  onSuccess,
  disabled = false,
}: RejectPaymentButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [refundUser, setRefundUser] = useState(false);

  const closeModal = () => {
    if (isPending) return;
    setIsOpen(false);
  };
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeModal(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- closeModal stabil per render
  }, [isOpen, isPending]);

  const handleSubmit = async () => {
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 5) {
      toast.warning("Alasan Kurang Jelas", "Alasan penolakan minimal harus 5 karakter.");
      return;
    }

    setIsPending(true);
    try {
      const res = await adminPost(`/api/admin/payments/${paymentId}/reject`, {
        rejectionReason: trimmedReason,
        refundUser,
      });
      if (res.success) {
        toast.success("Bukti ditolak", "Alasan terkirim ke customer untuk unggah ulang.");
        setIsOpen(false);
        await onSuccess();
      } else {
        toast.error("Gagal Menolak Pembayaran", res.error || "Terjadi kesalahan.");
      }
    } catch (err) {
      toast.error("Gagal menghubungi server", err instanceof Error ? err.message : "Gagal menghubungi server.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setReason(""); setRefundUser(false); setIsOpen(true); }}
        disabled={isPending || disabled}
        className="flex-1 flex items-center justify-center rounded-full min-h-[48px] py-3 px-6 gap-2 border-2 border-danger text-danger hover:bg-danger-soft transition-colors active:scale-95 disabled:opacity-50 disabled:pointer-events-none font-semibold text-sm motion-reduce:transition-none"
      >
        <X size={18} />
        <span>Bukti Tidak Cocok</span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-ink/40  animate-[fadeIn_0.2s_ease-out] motion-reduce:animate-none"
          onClick={closeModal}
        >
          <div
            className="w-full max-w-md rounded-card bg-surface  border border-line overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Bukti Tidak Cocok"
          >
            <div className="flex items-start gap-4 p-6 border-b border-line">
              <div className="flex items-center justify-center w-12 h-12 rounded-full bg-danger-soft shrink-0">
                <AlertTriangle size={22} className="text-danger" />
              </div>
              <div className="flex flex-col gap-0.5 flex-1">
                <h3 className="font-bold text-ink text-lg">Bukti Tidak Cocok</h3>
                <p className="text-muted text-sm leading-relaxed">
                  Alasan wajib diisi dan terkirim ke customer. Customer dapat mengunggah ulang bukti pembayaran.
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                disabled={isPending}
                aria-label="Tutup"
                className="min-h-[44px] text-muted hover:text-muted transition-colors disabled:opacity-50"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="reject-reason" className="text-sm font-bold text-muted uppercase tracking-wider">
                  Alasan bukti tidak cocok (wajib)
                </label>
                <textarea
                  id="reject-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={4}
                  autoFocus
                  placeholder="Contoh: Bukti transfer tidak sesuai dengan nominal tagihan."
                  className="min-h-[48px] w-full rounded-control border border-line p-3 text-base text-ink placeholder:text-muted outline-none focus:border-danger focus:ring-2 focus:ring-line transition-colors resize-none"
                />
                <span className="text-[13px] text-muted">Minimal 5 karakter.</span>
              </div>

              <label className="min-h-[44px] flex items-center gap-3 rounded-control border border-line p-3 cursor-pointer hover:bg-page transition-colors">
                <input
                  type="checkbox"
                  checked={refundUser}
                  onChange={(e) => setRefundUser(e.target.checked)}
                  className="w-4 h-4 accent-danger"
                />
                <span className="flex flex-col">
                  <span className="text-sm font-medium text-ink">Tandai untuk pengembalian dana</span>
                  <span className="text-[13px] text-muted">Aktifkan bila pemesan sudah terlanjur mentransfer.</span>
                </span>
              </label>
            </div>

            <div className="flex gap-3 p-6 pt-0">
              <button
                type="button"
                onClick={closeModal}
                disabled={isPending}
                className="min-h-[44px] flex-1 rounded-full py-3 px-4 font-semibold text-sm text-muted border border-line hover:bg-page transition-colors disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isPending}
                className="min-h-[44px] flex-1 flex items-center justify-center gap-2 rounded-full py-3 px-4 font-semibold text-sm text-white bg-danger hover:bg-danger transition-colors active:scale-95 disabled:opacity-50 disabled:pointer-events-none"
              >
                {isPending ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> : <X size={16} />}
                Bukti Tidak Cocok
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
