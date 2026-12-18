"use client";

import { useState } from "react";
import { Flag, Loader2 } from "lucide-react";
import { createDisputeAction } from "@/app/admin/sengketa/actions";
import { toast } from "@/utils/toast";

export default function ReportProblemButton({ orderId }: { orderId: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [desc, setDesc] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async () => {
    if (reason.trim().length < 3) { toast.error("Alasan laporan terlalu pendek"); return; }
    setPending(true);
    const res = await createDisputeAction(orderId, reason, desc);
    setPending(false);
    if (res.success) {
      toast.success("Laporan terkirim", "Admin akan menindaklanjuti laporan Anda.");
      setOpen(false); setReason(""); setDesc("");
    } else {
      toast.error("Gagal mengirim laporan", res.error || "Terjadi kesalahan");
    }
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50">
        <Flag size={14} /> Laporkan Masalah
      </button>
    );
  }

  return (
    <div className="w-full rounded-xl border border-slate-200 bg-white p-4 space-y-3">
      <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Alasan laporan (mis. mitra tidak datang)" className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
      <textarea value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Detail masalah (opsional)" rows={3} className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
      <div className="flex gap-2">
        <button type="button" onClick={submit} disabled={pending} className="flex items-center gap-2 rounded-lg bg-red-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50">
          {pending && <Loader2 size={14} className="animate-spin" />} Kirim Laporan
        </button>
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600">Batal</button>
      </div>
    </div>
  );
}
