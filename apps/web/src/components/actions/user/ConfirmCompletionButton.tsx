"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { confirmOrderCompletionAction } from "@/app/user/orders/actions";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";

/** Konfirmasi Selesai (PR-29): konfirmasi menyebut akibatnya. */
export default function ConfirmCompletionButton({
  orderId,
  onSuccess,
  disabled = false,
}: {
  orderId: string;
  onSuccess?: () => void | Promise<void>;
  disabled?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleConfirm() {
    setPending(true);
    setError("");
    try {
      const result = await confirmOrderCompletionAction(orderId);
      if (!result.success) {
        setError(result.error || "Konfirmasi gagal. Coba lagi, atau hubungi admin.");
        return;
      }
      setDone(true);
      if (onSuccess) await onSuccess();
      else router.refresh();
    } catch {
      setError("Konfirmasi gagal terkirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <Notice tone="success">
        Pesanan terkonfirmasi selesai. Terima kasih, Anda dapat memberi ulasan di bawah.
      </Notice>
    );
  }

  if (!open) {
    return (
      <Button onClick={() => setOpen(true)} disabled={disabled} className="w-full">
        Konfirmasi Selesai
      </Button>
    );
  }

  return (
    <div className="min-w-0 rounded-tile border-2 border-brand bg-brand-tint px-4 py-4">
      <p className="text-base leading-relaxed text-ink">
        Konfirmasi bahwa pendampingan sudah selesai dilaksanakan. Sesudah dikonfirmasi, pesanan
        tercatat Selesai dan Anda dapat memberi ulasan. Bila ada masalah, jangan konfirmasi dulu,
        hubungi admin atau ajukan sengketa.
      </p>
      {error ? (
        <p role="alert" className="mt-3 text-base font-medium text-danger">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button onClick={handleConfirm} disabled={pending} className="flex-1">
          {pending ? "Mengonfirmasi..." : "Ya, Konfirmasi Selesai"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending} className="flex-1">
          Belum, Kembali
        </Button>
      </div>
    </div>
  );
}
