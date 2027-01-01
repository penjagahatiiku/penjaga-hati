import type { ReactNode } from "react";
import { Button } from "./Button";

/**
 * Keadaan kosong, loading, dan error bersama (PR-27, Bagian 5.3).
 * Kosong: kalimat keadaan, sebab bila diketahui, satu tombol langkah
 * berikutnya. Loading: teks menyebut data apa yang dimuat, bukan
 * "Memuat" tanpa henti. Error: apa yang gagal, apa yang bisa
 * dilakukan, tombol coba lagi. Nama tabel dan pesan teknis tidak
 * tampil ke pengguna.
 */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-line bg-brand-tint px-5 py-8 text-center">
      <p className="text-lg font-extrabold text-ink">{title}</p>
      {description ? <p className="mx-auto mt-2 max-w-md text-base leading-relaxed text-muted">{description}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="rounded-card border border-line bg-surface px-5 py-8">
      <p className="text-base font-medium text-ink">{label}</p>
      <div aria-hidden="true" className="mt-4 flex flex-col gap-3">
        <span className="h-4 w-3/4 animate-pulse rounded-full bg-brand-soft" />
        <span className="h-4 w-1/2 animate-pulse rounded-full bg-brand-soft" />
        <span className="h-4 w-2/3 animate-pulse rounded-full bg-brand-soft" />
      </div>
    </div>
  );
}

export function ErrorState({
  title,
  description,
  onRetry,
  action,
}: {
  title: string;
  description: string;
  onRetry?: () => void;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className="rounded-card border border-danger bg-danger-soft px-5 py-6">
      <p className="text-lg font-extrabold text-danger">{title}</p>
      <p className="mt-2 text-base leading-relaxed text-ink">{description}</p>
      {onRetry || action ? (
        <div className="mt-4 flex flex-wrap gap-3">
          {onRetry ? (
            <Button variant="secondary" onClick={onRetry}>
              Coba Lagi
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}

/** Panel informasi dan peringatan satu kolom, bahasa polos. */
export function Notice({
  tone = "info",
  children,
}: {
  tone?: "info" | "warning" | "danger" | "success";
  children: ReactNode;
}) {
  const toneClass = {
    info: "border-line bg-brand-tint text-ink",
    warning: "border-warning bg-warning-soft text-warning",
    danger: "border-danger bg-danger-soft text-danger",
    success: "border-success bg-success-soft text-brand-strong",
  }[tone];
  return (
    <div role="note" className={`rounded-tile border px-4 py-3 text-[15px] leading-relaxed font-medium ${toneClass}`}>
      {children}
    </div>
  );
}
