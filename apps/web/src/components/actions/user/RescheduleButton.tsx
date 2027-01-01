"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { rescheduleOrderAction } from "@/app/user/orders/actions";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/States";
import { formatTanggalJamWib } from "@/lib/format";

/** Jadwal ulang pesanan yang belum berjalan (PR-29). */
export default function RescheduleButton({
  orderId,
  currentStart,
}: {
  orderId: string;
  currentStart: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit() {
    if (!value) {
      setError("Pilih tanggal dan jam mulai yang baru.");
      return;
    }
    const when = new Date(value);
    if (Number.isNaN(when.getTime()) || when.getTime() <= Date.now()) {
      setError("Jadwal baru harus di masa depan. Pilih tanggal dan jam lain.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const result = await rescheduleOrderAction(orderId, when.toISOString());
      if (!result.success) {
        setError(result.error || "Jadwal ulang gagal. Coba lagi, atau hubungi admin.");
        return;
      }
      setDone(true);
      router.refresh();
    } catch {
      setError("Jadwal ulang gagal terkirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setSaving(false);
    }
  }

  if (done) return <Notice tone="success">Jadwal pesanan berhasil diubah.</Notice>;

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)} className="w-full">
        Jadwal Ulang
        {currentStart ? (
          <span className="font-medium text-muted">· {formatTanggalJamWib(currentStart)}</span>
        ) : null}
      </Button>
    );
  }

  return (
    <div className="min-w-0 rounded-tile border border-line bg-brand-tint px-4 py-4">
      <TextField
        id="rescheduleWhen"
        label="Tanggal dan jam mulai baru (WIB)"
        required
        type="datetime-local"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        error={error || undefined}
      />
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button onClick={submit} disabled={saving} className="flex-1">
          {saving ? "Menyimpan jadwal..." : "Simpan Jadwal"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving} className="flex-1">
          Batal
        </Button>
      </div>
    </div>
  );
}
