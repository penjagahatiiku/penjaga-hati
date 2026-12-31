"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw } from "lucide-react";
import { retryDispatchAction } from "./actions";
import { toast } from "@/utils/toast";

/**
 * Tombol Coba Dispatch Lagi untuk segmen exhausted. Hasil/alasan
 * segar dari server ditampilkan; halaman disegarkan agar antrean
 * dan detail tidak menampilkan alasan lama.
 */
export default function RetryDispatchButton({
  orderId,
  segmentId,
  onDone,
}: {
  orderId: string;
  segmentId?: string;
  onDone?: () => void | Promise<void>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  async function handleRetry() {
    setBusy(true);
    setResult(null);
    try {
      const res = await retryDispatchAction(orderId, segmentId);
      if (!res.success) {
        toast.error("Dispatch gagal dicoba lagi", res.error ?? "Terjadi kesalahan.");
        setResult(res.error ?? "Dispatch gagal dicoba lagi.");
        return;
      }
      const reasons = (res.data?.segments ?? [])
        .filter((s) => s.reasonLabel)
        .map((s) => `Segmen ${s.segment_index}: ${s.reasonLabel}`)
        .join(" ");
      const text = [res.message, reasons].filter(Boolean).join(" ");
      setResult(text);
      toast.success("Dispatch dicoba lagi", text);
      router.refresh();
      await onDone?.();
    } catch {
      setResult("Dispatch gagal dicoba lagi. Periksa koneksi lalu coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="flex w-full flex-col items-stretch gap-1 sm:inline-flex sm:w-auto sm:items-start">
      <button
        type="button"
        onClick={() => void handleRetry()}
        disabled={busy}
        className="inline-flex min-h-[44px] w-full justify-center sm:w-auto items-center gap-2 rounded-control border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft disabled:opacity-50"
      >
        {busy ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" /> : <RefreshCw size={16} />}
        {busy ? "Mencoba dispatch" : "Coba Dispatch Lagi"}
      </button>
      {result ? (
        <span role="status" className="max-w-sm text-left text-sm text-muted">{result}</span>
      ) : null}
    </span>
  );
}
