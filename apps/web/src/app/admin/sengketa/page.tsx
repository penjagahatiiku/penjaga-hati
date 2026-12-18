"use client";

import { useCallback, useEffect, useState } from "react";
import { Scale } from "lucide-react";
import { getDisputesAction, resolveDisputeAction } from "./actions";
import { toast } from "@/utils/toast";

type Dispute = {
  id: string;
  order_id: string;
  raised_by: string;
  raised_by_role: string;
  reason: string;
  description: string | null;
  status: string;
  resolution: string | null;
  created_at: string;
  orders?: { order_no?: string; status?: string; total_amount?: number } | null;
};

const STATUS_LABEL: Record<string, string> = { open: "Terbuka", resolved: "Selesai", rejected: "Ditolak" };

export default function AdminSengketaPage() {
  const [items, setItems] = useState<Dispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getDisputesAction();
    if (res.success) { setItems(res.data as Dispute[]); setErrorMsg(null); }
    else setErrorMsg(res.error || "Gagal memuat sengketa");
    setLoading(false);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
  useEffect(() => { load(); }, [load]);

  const handle = async (id: string, outcome: "resolved" | "rejected") => {
    if (processingId) return;
    const note = window.prompt(outcome === "resolved" ? "Catatan penyelesaian:" : "Alasan menolak laporan:");
    if (!note || note.trim().length < 5) { if (note !== null) toast.error("Catatan terlalu pendek", "Minimal 5 karakter"); return; }
    setProcessingId(id);
    try {
      const res = await resolveDisputeAction(id, outcome, note);
      if (res.success) { toast.success("Sengketa diperbarui"); load(); }
      else toast.error("Gagal", res.error || "Terjadi kesalahan");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <Scale className="w-6 h-6 text-emerald-600" />
        <h1 className="text-2xl font-bold">Sengketa Pesanan</h1>
      </div>
      {loading && <p className="text-sm text-slate-500">Memuat…</p>}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
          <button onClick={load} className="ml-3 underline font-semibold">Coba Lagi</button>
        </div>
      )}
      {!loading && !errorMsg && items.length === 0 && <p className="text-sm text-slate-500">Belum ada laporan sengketa.</p>}
      <div className="space-y-3">
        {items.map((d) => (
          <div key={d.id} className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <div className="font-semibold text-sm">
                {d.orders?.order_no ?? d.order_id} · {d.reason}
              </div>
              <span className="text-xs px-2 py-1 rounded-full bg-slate-100">{STATUS_LABEL[d.status] ?? d.status}</span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Dilaporkan {d.raised_by_role} · {new Date(d.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} · Status pesanan: {d.orders?.status ?? "-"}
            </p>
            {d.description && <p className="text-sm mt-2">{d.description}</p>}
            {d.resolution && <p className="text-sm mt-2 text-slate-600"><span className="font-semibold">Penyelesaian:</span> {d.resolution}</p>}
            {d.status === "open" && (
              <div className="flex gap-2 mt-3">
                <button disabled={processingId !== null} onClick={() => handle(d.id, "resolved")} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold disabled:opacity-50">Selesaikan</button>
                <button disabled={processingId !== null} onClick={() => handle(d.id, "rejected")} className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold disabled:opacity-50">Tolak Laporan</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
