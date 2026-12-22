"use client";

import { AlertCircle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { createClient } from "@/utils/supabase/client";
import { toast } from "@/utils/toast";
import { resolveDisputeAction } from "@/utils/server/disputes";

type DisputeRow = {
  id: string;
  order_id: string;
  raised_by_role: string | null;
  reason: string | null;
  description: string | null;
  status: string | null;
  resolution: string | null;
  created_at: string | null;
  orders?: { order_number?: string | null; status?: string | null }[] | { order_number?: string | null; status?: string | null } | null;
};

export default function AdminSengketaPage() {
  const supabase = createClient();
  const [disputes, setDisputes] = useState<DisputeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from("order_disputes")
        .select("id, order_id, raised_by_role, reason, description, status, resolution, created_at, orders:order_id (order_number, status)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setDisputes((data || []) as unknown as DisputeRow[]);
    } catch (err) {
      console.error("fetch disputes:", err);
      setErrorMsg("Gagal memuat laporan sengketa.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    fetchDisputes();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch sekali saat mount
  }, []);

  const visible = disputes.filter((d) => filter === "all" || d.status === "open");

  const decide = (dispute: DisputeRow, decision: "resolved" | "rejected") => {
    const resolution = (resolutions[dispute.id] || "").trim();
    if (resolution.length < 5) {
      toast.error("Catatan resolusi wajib diisi minimal 5 karakter.");
      return;
    }
    startTransition(async () => {
      const res = await resolveDisputeAction(dispute.id, decision, resolution);
      if (!res.success) {
        toast.error(res.error ?? "Gagal memutus laporan.");
        return;
      }
      toast.success(decision === "resolved" ? "Laporan diselesaikan." : "Laporan ditolak.");
      await fetchDisputes();
    });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 lg:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-brand-navy font-bold text-lg font-serif">Sengketa Pesanan</h1>
          <p className="text-slate-500 text-sm">Laporan masalah dari user dan mitra. Putusan dicatat di log aktivitas.</p>
        </div>
        <label className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-xl px-3 py-2">
          <input type="checkbox" checked={filter === "open"} onChange={(e) => setFilter(e.target.checked ? "open" : "all")} />
          Hanya yang terbuka
        </label>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-brand-evergreen" />
        </div>
      ) : errorMsg ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded border border-slate-200 bg-white py-20 text-center shadow-sm">
          <AlertCircle size={42} className="text-red-400" />
          <p className="mt-3 font-bold text-brand-navy">Gagal Memuat Sengketa</p>
          <button onClick={fetchDisputes} className="mt-4 rounded-xl bg-brand-evergreen px-4 py-2 text-xs font-bold text-white hover:bg-brand-evergreen/90">
            Coba Lagi
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded border border-slate-200 bg-white py-16 text-center text-sm text-slate-500 shadow-sm">
          Tidak ada laporan untuk filter ini.
        </div>
      ) : (
        <div className="flex flex-col gap-3 overflow-y-auto">
          {visible.map((d) => {
            const order = Array.isArray(d.orders) ? d.orders[0] : d.orders;
            return (
              <article key={d.id} className="rounded border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-bold text-brand-navy">{order?.order_number || d.order_id}</span>
                    <span className="ml-2 text-xs text-slate-500">
                      status order: {order?.status || "-"} · dilaporkan {d.raised_by_role || "-"} ·{" "}
                      {d.created_at ? new Date(d.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-"}
                    </span>
                  </div>
                  <span
                    className={
                      d.status === "open"
                        ? "rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700"
                        : d.status === "resolved"
                          ? "rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700"
                          : "rounded-full bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600"
                    }
                  >
                    {d.status}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-slate-800">{d.reason}</p>
                {d.description ? <p className="mt-1 text-sm text-slate-600">{d.description}</p> : null}
                {d.resolution ? <p className="mt-2 rounded bg-slate-50 p-2 text-xs text-slate-600">Resolusi: {d.resolution}</p> : null}

                {d.status === "open" ? (
                  <div className="mt-3 flex flex-col gap-2">
                    <textarea
                      value={resolutions[d.id] || ""}
                      onChange={(e) => setResolutions((prev) => ({ ...prev, [d.id]: e.target.value }))}
                      placeholder="Catatan resolusi (wajib, minimal 5 karakter)"
                      rows={2}
                      className="w-full rounded-xl border border-slate-200 p-3 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        disabled={isPending}
                        onClick={() => decide(d, "resolved")}
                        className="flex items-center gap-1.5 rounded-xl bg-brand-evergreen px-3 py-2 text-xs font-bold text-white hover:bg-brand-evergreen/90 disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} /> Selesaikan
                      </button>
                      <button
                        disabled={isPending}
                        onClick={() => decide(d, "rejected")}
                        className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-red-600 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-50"
                      >
                        <XCircle size={14} /> Tolak laporan
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
