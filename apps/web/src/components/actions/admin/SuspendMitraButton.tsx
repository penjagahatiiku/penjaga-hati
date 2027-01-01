"use client";

import { useEffect, useState } from "react";
import { ShieldAlert, Loader2 } from "lucide-react";
import { suspendMitraAction } from "@/app/admin/mitra/actions";
import { toast } from "@/utils/toast";

export interface SuspendMitraButtonProps {
  mitraId: string;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
}

export default function SuspendMitraButton({
  mitraId,
  onSuccess,
  disabled = false,
}: SuspendMitraButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [isPending, setIsPending] = useState(false);
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !isPending) setIsOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, isPending]);

  const handleSuspendConfirm = async () => {
    if (!reason || reason.length < 5) {
      toast.error("Format Salah", "Alasan minimal 5 karakter.");
      return;
    }
    setIsPending(true);
    try {
      const result = await suspendMitraAction(mitraId, reason);
      if (result.success) {
        toast.success("Mitra Ditangguhkan", "Mitra berhasil ditangguhkan.");
        setIsOpen(false);
        setReason("");
        await onSuccess();
      } else {
        toast.error("Gagal Menangguhkan Mitra", result.error || "Terjadi kesalahan.");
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
        onClick={() => setIsOpen(true)}
        disabled={disabled}
        className="inline-flex min-h-[48px] items-center px-4 py-2 border border-line text-danger bg-danger-soft rounded-full  text-sm font-semibold hover:bg-brand-soft transition-colors disabled:opacity-50 flex items-center gap-2"
      >
        <ShieldAlert size={16} />
        <span>Tangguhkan Mitra</span>
      </button>

      {isOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-end sm:items-center justify-center z-[100] p-0 sm:p-4" onClick={() => { if (!isPending) setIsOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label="Tangguhkan Mitra" className="bg-surface rounded-t-card sm:rounded-card max-w-md w-full p-6 text-ink" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-ink mb-4">
              Tangguhkan Mitra
            </h3>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-ink mb-2">
                  Alasan *
                </label>
                <textarea
                  autoFocus
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Jelaskan alasan penangguhan..."
                  className="min-h-[48px] w-full px-4 py-3 border border-line rounded-control focus:outline-none focus:ring-2 focus:ring-brand outline-none"
                  rows={4}
                />
                <span className="text-sm text-muted mt-1 block">Minimal 5 karakter</span>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setReason("");
                  }}
                  className="min-h-[44px] flex-1 px-4 py-2 bg-brand-tint text-brand-strong rounded-full font-bold hover:bg-brand-soft transition-colors"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSuspendConfirm}
                  disabled={isPending || reason.length < 5}
                  className="min-h-[44px] flex-1 px-4 py-2 bg-danger text-white rounded-full font-semibold hover:bg-danger transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isPending && <Loader2 size={16} className="animate-spin" />}
                  <span>Tangguhkan Mitra</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

