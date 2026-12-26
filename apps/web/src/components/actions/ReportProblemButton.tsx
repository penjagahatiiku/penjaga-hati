"use client";

import { useState } from "react";
import { createDisputeAction } from "@/utils/server/disputes";
import { Button } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/States";

/**
 * Ajukan Sengketa (PR-29, Bagian 6.2): label persis rencana, alasan
 * dan detail berlabel permanen, hasil tampil di halaman.
 */
export default function ReportProblemButton({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [desc, setDesc] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit() {
    if (reason.trim().length < 3) {
      setError("Tulis alasan sengketa, minimal 3 karakter, contoh mitra tidak datang.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const result = await createDisputeAction(orderId, reason.trim(), desc.trim());
      if (!result.success) {
        setError(result.error || "Sengketa gagal terkirim. Coba lagi, atau hubungi admin.");
        return;
      }
      setDone(true);
    } catch {
      setError("Sengketa gagal terkirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <Notice tone="warning">
        Sengketa terkirim. Admin memproses laporan Anda dan status pesanan menjadi Dalam Sengketa.
      </Notice>
    );
  }

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)} className="w-full">
        Ajukan Sengketa
      </Button>
    );
  }

  return (
    <div className="rounded-card border border-line bg-surface px-4 py-4">
      <h3 className="text-base font-bold text-ink">Ajukan Sengketa</h3>
      <p className="mt-1 text-base leading-relaxed text-muted">
        Ceritakan masalahnya. Admin memeriksa catatan shift dan pembayaran sebelum memutuskan.
      </p>
      <div className="mt-4 flex flex-col gap-4">
        <TextField
          id="disputeReason"
          label="Alasan sengketa"
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Contoh: mitra tidak datang"
          error={error || undefined}
        />
        <TextAreaField
          id="disputeDetail"
          label="Detail masalah (opsional)"
          value={desc}
          onChange={(event) => setDesc(event.target.value)}
          maxLength={1000}
        />
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button onClick={submit} disabled={pending} className="flex-1">
          {pending ? "Mengirim sengketa..." : "Kirim Sengketa"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending} className="flex-1">
          Batal
        </Button>
      </div>
    </div>
  );
}
