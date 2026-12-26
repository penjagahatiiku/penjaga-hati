"use client";

import { AlertCircle, CheckCircle2, Loader2, XCircle } from "lucide-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { toast } from "@/utils/toast";
import { resolveDisputeAction, getDisputesAction } from "@/utils/server/disputes";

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
  const [disputes, setDisputes] = useState<DisputeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState<"open" | "all">("open");
  const [resolutions, setResolutions] = useState<Record<string, string>>({});
  const [isPending, startTransition] = useTransition();

  const fetchDisputes = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const res = await getDisputesAction();
    if (!res.success) {
      console.error("fetch disputes:", res.error);
      setErrorMsg(res.error ?? "Gagal memuat laporan sengketa.");
    } else {
      setDisputes((res.data || []) as unknown as DisputeRow[]);
    }
    setLoading(false);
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
      toast.error("Keputusan wajib ditulis", "Isi catatan keputusan minimal 5 karakter, termasuk refund penuh, sebagian, atau ditolak.");
      return;
    }
    startTransition(async () => {
      const res = await resolveDisputeAction(dispute.id, decision, resolution);
      if (!res.success) {
        toast.error(res.error ?? "Gagal memutus laporan.");
        return;
      }
      toast.success(decision === "resolved" ? "Sengketa diputuskan" : "Sengketa ditolak", "Keputusan tercatat di log aktivitas.");
      await fetchDisputes();
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-ink font-bold text-lg font-serif">Sengketa</h1>
          <p className="text-muted text-sm">Laporan masalah dari customer dan mitra. Keputusan tercatat; refund bila disetujui diproses dari detail pesanan.</p>
        </div>
        <label className="flex items-center gap-2 text-sm font-bold text-muted bg-white border border-line rounded-control px-3 py-2">
          <input type="checkbox" checked={filter === "open"} onChange={(e) => setFilter(e.target.checked ? "open" : "all")} />
          Hanya yang terbuka
        </label>
      </div>

      {loading ? (
        <div className="flex flex-1 items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-brand" />
        </div>
      ) : errorMsg ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded border border-line bg-white py-20 text-center ">
          <AlertCircle size={42} className="text-danger" />
          <p className="mt-3 font-bold text-ink">Gagal memuat sengketa</p>
          <button onClick={fetchDisputes} className="mt-4 rounded-control bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand/90">
            Coba Lagi
          </button>
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded border border-line bg-white py-16 text-center text-sm text-muted ">
          Tidak ada sengketa terbuka. Matikan filter untuk melihat sengketa selesai.
        </div>
      ) : (
        <div className="flex flex-col gap-3 overflow-y-auto">
          {visible.map((d) => {
            const order = Array.isArray(d.orders) ? d.orders[0] : d.orders;
            return (
              <article key={d.id} className="rounded border border-line bg-white p-4 ">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm">
                    <span className="font-bold text-ink">{order?.order_number || d.order_id}</span>
                    <span className="ml-2 text-sm text-muted">
                      dilaporkan {d.raised_by_role === "mitra" ? "mitra" : d.raised_by_role === "customer" || d.raised_by_role === "user" ? "customer" : d.raised_by_role || "pihak terkait"} ·{" "}
                      {d.created_at ? new Date(d.created_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) : "-"}
                    </span>
                  </div>
                  <span
                    className={
                      d.status === "open"
                        ? "rounded-full bg-warning-soft px-2 py-0.5 text-sm font-bold text-warning"
                        : d.status === "resolved"
                          ? "rounded-full bg-success-soft px-2 py-0.5 text-sm font-bold text-success"
                          : "rounded-full bg-line px-2 py-0.5 text-sm font-bold text-muted"
                    }
                  >
                    {d.status === "open" ? "Terbuka" : d.status === "resolved" ? "Selesai Diputuskan" : d.status === "rejected" ? "Ditolak" : "Status belum tercatat"}
                  </span>
                </div>
                <p className="mt-2 text-sm font-semibold text-ink">{d.reason}</p>
                {d.description ? <p className="mt-1 text-sm text-muted">{d.description}</p> : null}
                {d.resolution ? <p className="mt-2 rounded bg-page p-2 text-sm text-muted">Keputusan: {d.resolution}</p> : null}

                {d.status === "open" ? (
                  <div className="mt-3 flex flex-col gap-2">
                    <textarea
                      value={resolutions[d.id] || ""}
                      onChange={(e) => setResolutions((prev) => ({ ...prev, [d.id]: e.target.value }))}
                      placeholder="Keputusan wajib ditulis: refund penuh, refund sebagian beserta jumlah, atau alasan ditolak"
                      rows={2}
                      className="w-full rounded-control border border-line p-3 text-sm"
                    />
                    <div className="flex gap-2">
                      <button
                        disabled={isPending}
                        onClick={() => decide(d, "resolved")}
                        className="flex items-center gap-1.5 rounded-control bg-brand px-3 py-2 text-sm font-bold text-white hover:bg-brand/90 disabled:opacity-50"
                      >
                        <CheckCircle2 size={14} /> Putuskan Sengketa
                      </button>
                      <button
                        disabled={isPending}
                        onClick={() => decide(d, "rejected")}
                        className="flex items-center gap-1.5 rounded-control bg-white px-3 py-2 text-sm font-bold text-danger ring-1 ring-line hover:bg-danger-soft disabled:opacity-50"
                      >
                        <XCircle size={14} /> Tolak Sengketa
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
