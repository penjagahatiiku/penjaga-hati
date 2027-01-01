"use client";

import { useEffect, useState } from "react";
import { History, Loader2, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import { getActivityLogAction } from "./actions";

const PAGE_SIZE = 50;

const ACTION_LABEL: Record<string, string> = {
  register_mitra: "Mengundang mitra",
  approve_mitra: "Memverifikasi mitra",
  reject_mitra: "Menolak mitra",
  suspend_mitra: "Menangguhkan mitra",
  suspend_user: "Menangguhkan akun pelanggan",
  reactivate_user: "Mengaktifkan akun pelanggan",
  hide_review: "Menyembunyikan ulasan",
  publish_review: "Menampilkan ulasan",
  verify_payment: "Memverifikasi pembayaran",
  reject_payment: "Menolak bukti pembayaran",
  assign_mitra: "Menugaskan mitra",
  resolve_dispute: "Memutuskan sengketa",
  update_setting: "Mengubah pengaturan",
};
const RESOURCE_LABEL: Record<string, string> = {
  mitra: "Mitra",
  mitras: "Mitra",
  user: "Pelanggan",
  users: "Pelanggan",
  reviews: "Ulasan",
  orders: "Pesanan",
  order: "Pesanan",
  payments: "Pembayaran",
  payment: "Pembayaran",
  disputes: "Sengketa",
  system_settings: "Pengaturan",
};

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
        <h1 className="font-bold text-ink text-2xl flex items-center gap-2">
          <History size={24} /> Log Aktivitas Admin
        </h1>
        <p className="text-muted text-sm">Siapa melakukan apa, pada objek apa, dan kapan.</p>
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-control border border-line bg-danger-soft p-10 text-center flex-1">
          <AlertCircle size={36} className="text-danger" />
          <p className="font-bold text-danger">{error}</p>
          <button
            onClick={() => void load(page)}
            className="min-h-[44px] text-sm font-bold py-2 px-4 rounded-full bg-brand text-white hover:bg-brand/90"
          >
            Coba Lagi
          </button>
        </div>
      ) : loading ? (
        <div className="flex flex-col items-center justify-center py-20 flex-1">
          <Loader2 className="w-8 h-8 animate-spin text-brand-strong" />
          <p className="mt-4 text-muted font-medium">Memuat log aktivitas</p>
        </div>
      ) : logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-surface rounded-card border border-line flex-1">
          <History size={40} className="text-line mb-3" />
          <p className="font-bold text-ink">Belum ada aktivitas tercatat</p>
          <p className="text-muted text-sm mt-1">Tindakan staf muncul di sini setelah tercatat.</p>
        </div>
      ) : (
        <div className="flex flex-col rounded-card bg-surface border border-line  overflow-hidden">
          <div className="table-scroll max-w-full">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead className="bg-brand-tint border-b border-line">
                <tr>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Waktu</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Admin</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Tindakan</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Objek</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Rincian Perubahan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {logs.map((log) => {
                  const admin = Array.isArray(log.users) ? log.users[0] : log.users;
                  const summary = [log.changes, log.new_values]
                    .filter(Boolean)
                    .map((v) => (typeof v === "object" ? JSON.stringify(v) : String(v)))
                    .join(" → ");
                  return (
                    <tr key={log.id} className="hover:bg-page">
                      <td className="py-3 px-4 text-sm text-muted whitespace-nowrap">
                        {new Date(log.created_at ?? "").toLocaleString("id-ID", {
                          day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
                        })}
                      </td>
                      <td className="py-3 px-4 text-sm text-ink font-medium">{admin?.full_name || admin?.email || "—"}</td>
                      <td className="py-3 px-4">
                        <span className="text-[13px] font-bold px-2 py-0.5 rounded-control bg-line text-ink">{ACTION_LABEL[log.action ?? ""] ?? "Tindakan admin"}</span>
                      </td>
                      <td className="py-3 px-4 text-sm text-muted">
                        {RESOURCE_LABEL[log.resource_type ?? ""] ?? "Objek tercatat"}
                        {log.resource_id ? <span className="block font-mono text-[13px] text-muted">{String(log.resource_id).slice(0, 8)}</span> : null}
                      </td>
                      <td className="py-3 px-4 text-[13px] text-muted max-w-[320px] truncate" title={summary || undefined}>
                        {summary || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-muted">
            <span>Halaman {page + 1} dari {totalPages} ({total} catatan)</span>
            <div className="flex gap-2">
              <button
                disabled={page <= 0}
                onClick={() => void load(page - 1)}
                className="min-h-[44px] inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 font-medium disabled:opacity-40 hover:bg-page"
              >
                <ChevronLeft size={14} /> Sebelumnya
              </button>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => void load(page + 1)}
                className="min-h-[44px] inline-flex items-center gap-1 rounded-full border border-line px-3 py-1.5 font-medium disabled:opacity-40 hover:bg-page"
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




