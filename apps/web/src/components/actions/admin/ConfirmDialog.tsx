"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

/**
 * Dialog konfirmasi aksi admin (audit UI 31 Des, area C): menggantikan
 * toast.confirm untuk aksi utama/destruktif. Fokus masuk ke dialog,
 * Escape dan klik latar membatalkan, Tab berputar di dalam dialog,
 * label tombol menyebut aksinya (bukan "Ya, Lanjutkan").
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  danger = false,
  pending = false,
  confirmDisabled = false,
  onCancel,
  onConfirm,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  pending?: boolean;
  confirmDisabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    // Fokus awal ke Batal agar Enter tidak langsung menjalankan aksi
    // destruktif; bila ada isian (textarea), fokus ke isian pertama.
    const field = panelRef.current?.querySelector<HTMLElement>("textarea, input, select");
    (field ?? cancelRef.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pending) {
        e.preventDefault();
        onCancel();
      }
      if (e.key === "Tab" && panelRef.current) {
        const focusable = Array.from(
          panelRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), textarea, input, select, a[href]',
          ),
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, pending, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4"
      onClick={() => { if (!pending) onCancel(); }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-card border border-line bg-white p-6 shadow-xl sm:rounded-card"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId} className="text-lg font-bold text-ink">{title}</h2>
        <p id={descId} className="mt-2 text-base leading-relaxed text-muted">{description}</p>
        {children ? <div className="mt-4">{children}</div> : null}
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            disabled={pending}
            className="inline-flex min-h-[48px] items-center justify-center rounded-control border border-line bg-surface px-5 text-base font-semibold text-ink hover:bg-brand-soft disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending || confirmDisabled}
            className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-control px-5 text-base font-semibold text-white disabled:opacity-50 ${
              danger ? "bg-danger hover:bg-danger/90" : "bg-brand hover:bg-brand-strong"
            }`}
          >
            {pending ? <Loader2 size={18} className="animate-spin motion-reduce:animate-none" /> : null}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
