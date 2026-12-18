"use client";

import { useState } from "react";
import { CalendarClock, Loader2 } from "lucide-react";
import { toast } from "@/utils/toast";
import { rescheduleOrderAction } from "@/app/user/orders/actions";

export default function RescheduleButton({ orderId, currentStart }: { orderId: string; currentStart: string | null }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [minWhen] = useState(() => new Date(Date.now() + 3600000).toISOString().slice(0, 16));

  async function submit() {
    if (!value) return;
    setSaving(true);
    const when = new Date(value);
    const res = await rescheduleOrderAction(orderId, when.toISOString());
    setSaving(false);
    if (res.success) {
      toast.success("Berhasil", "Jadwal pesanan diubah.");
      setOpen(false);
      window.location.reload();
    } else {
      toast.error("Gagal", res.error || "Gagal menjadwal ulang.");
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm font-bold text-brand-navy shadow-sm hover:bg-slate-50"
      >
        <CalendarClock size={16} /> Jadwal Ulang
        {currentStart ? <span className="font-medium text-slate-400">Â· {new Date(currentStart).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span> : null}
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <label htmlFor="reschedule-when" className="text-sm font-bold text-brand-navy">Jadwal baru</label>
      <input
        id="reschedule-when"
        type="datetime-local"
        value={value}
        min={minWhen}
        onChange={(e) => setValue(e.target.value)}
        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-evergreen focus:outline-none"
      />
      <div className="flex gap-2">
        <button
          type="button"
          disabled={saving || !value}
          onClick={submit}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand-evergreen px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {saving ? <Loader2 size={14} className="animate-spin" /> : null} Simpan Jadwal
        </button>
        <button type="button" disabled={saving} onClick={() => setOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-bold text-slate-600 disabled:opacity-50">
          Batal
        </button>
      </div>
    </div>
  );
}


