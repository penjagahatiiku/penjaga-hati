"use client";

import { useEffect, useState } from "react";
import { History, Loader2, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { getActivityLogAction } from "./actions";

const PAGE_SIZE = 50;

type AuditLog = { id: string; action?: string | null; resource_type?: string | null; resource_id?: string | null; changes?: unknown; new_values?: unknown; created_at?: string | null; users?: { full_name?: string | null; email?: string | null } | { full_name?: string | null; email?: string | null }[] | null };

export default function AdminAuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async (p: number) => {
    setLoading(true);
    setError(null);
    const res = await getActivityLogAction(PAGE_SIZE, p * PAGE_SIZE);
    if (res.success) {
      setLogs(res.data);
      setTotal(res.total ?? 0);
      setPage(p);
    } else {
      setError(res.error || "Gagal memuat audit log.");
      setLogs([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    void load(0);
  }, []);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="flex flex-col flex-1 gap-6 p-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif font-bold text-brand-navy text-2xl flex items-center gap-2">
          <History size={24} /> Log Aktivitas Admin
        </h1>
        <p className="text-gray-500 text-sm">Siapa melakukan apa, kapan. Sumber: admin_activity_log.</p>
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded border border-red-200 bg-red-50 p-10 text-center flex-1">
          <AlertCircle size={36} className="text-red-400" />
          <p className="font-bold text-red-700">{error}</p>
          <button
            onClick={() => void load(page)}
            className="text-xs font-bold py-2 px-4 rounded-xl bg-brand-evergreen text-white hover:bg-brand-evergreen/90"
          >
            Coba Lagi
          </button>
        </div>
      ) : loading ? (
        <div className="flex flex-col items-center justify-center py-20 flex-1">
          <Loader2 className="w-8 h-8 animate-spin text-brand-evergreen" />
          <p className="mt-4 text-gray-500 font-medium">Memuat log aktivitas...</p>
        </div>
      ) : logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded border border-slate-200 flex-1">
          <History size={40} className="text-slate-300 mb-3" />
          <p className="font-bold text-brand-navy">Belum ada aktivitas tercatat</p>
          <p className="text-gray-500 text-sm mt-1">Aksi admin akan muncul di sini setelah tercatat.</p>
        </div>
      ) : (
        <div className="flex flex-col rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Waktu</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Admin</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Aksi</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Sumber Daya</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => {
                  const admin = Array.isArray(log.users) ? log.users[0] : log.users;
                  const summary = [log.changes, log.new_values]
                    .filter(Boolean)
                    .map((v) => (typeof v === "object" ? JSON.stringify(v) : String(v)))
                    .join(" â†’ ");
                  return (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                        {new Date(log.created_at ?? "").toLocaleString("id-ID", {
                          day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
                        })}
                      </td>
                      <td className="py-3 px-4 text-sm text-brand-navy font-medium">{admin?.full_name || admin?.email || "â€”"}</td>
                      <td className="py-3 px-4">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{log.action}</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        {log.resource_type || "â€”"}
                        {log.resource_id ? <span className="block font-mono text-[10px] text-gray-400">{String(log.resource_id).slice(0, 8)}</span> : null}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-gray-500 max-w-[320px] truncate" title={summary || undefined}>
                        {summary || "â€”"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-sm text-gray-600">
            <span>Halaman {page + 1} dari {totalPages} ({total} catatan)</span>
            <div className="flex gap-2">
              <button
                disabled={page <= 0}
                onClick={() => void load(page - 1)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 font-medium disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft size={14} /> Sebelumnya
              </button>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => void load(page + 1)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-1.5 font-medium disabled:opacity-40 hover:bg-slate-50"
              >
                Berikutnya <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




