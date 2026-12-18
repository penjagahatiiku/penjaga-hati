"use client";

import { useCallback, useEffect, useState } from "react";
import { Wallet, Loader2, AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import { toast } from "@/utils/toast";
import { getWithdrawalsAction, approveWithdrawalAction, rejectWithdrawalAction } from "./actions";

type WithdrawalRow = { id: string; amount?: number | null; bank_name?: string | null; bank_account_number?: string | null; bank_account_name?: string | null; status?: string | null; requested_at?: string | null; mitra_name?: string | null; mitra_phone?: string | null; rejection_reason?: string | null };

export default function AdminPenarikanPage() {
  const [rows, setRows] = useState<WithdrawalRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await getWithdrawalsAction();
    if (res.success) setRows(res.data);
    else { setError(res.error || "Gagal memuat penarikan."); setRows([]); }
    setLoading(false);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
  useEffect(() => { void load(); }, [load]);

  const pending = rows.filter((r) => (r.status ?? "pending") === "pending");
  const rest = rows.filter((r) => r.status !== "pending");

  const handleApprove = async (id: string) => {
    const ok = await toast.confirm("Konfirmasi Pencairan", "Tandai penarikan ini sudah dibayar ke mitra?");
    if (!ok) return;
    setProcessing(id);
    const res = await approveWithdrawalAction(id);
    if (res.success) { toast.success("Penarikan dicairkan"); void load(); }
    else toast.error("Gagal", res.error);
    setProcessing(null);
  };

  const handleReject = async (id: string) => {
    const reason = window.prompt("Alasan penolakan (min 5 karakter):");
    if (!reason || reason.trim().length < 5) { toast.error("Alasan terlalu pendek"); return; }
    setProcessing(id);
    const res = await rejectWithdrawalAction(id, reason);
    if (res.success) { toast.success("Penarikan ditolak, saldo dikembalikan"); void load(); }
    else toast.error("Gagal", res.error);
    setProcessing(null);
  };

  const badge = (s: string) => {
    const map: Record<string, { cls: string; label: string }> = {
      pending: { cls: "bg-amber-100 text-amber-800 border-amber-200", label: "Menunggu" },
      completed: { cls: "bg-emerald-100 text-emerald-800 border-emerald-200", label: "Selesai" },
      approved: { cls: "bg-blue-100 text-blue-800 border-blue-200", label: "Disetujui" },
      rejected: { cls: "bg-red-100 text-red-800 border-red-200", label: "Ditolak" },
      failed: { cls: "bg-red-100 text-red-800 border-red-200", label: "Gagal" },
    };
    const b = map[s];
    return <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${b?.cls ?? "bg-gray-100 text-gray-700 border-gray-200"}`}>{b?.label ?? s}</span>;
  };

  const renderRow = (r: WithdrawalRow) => (
    <tr key={r.id} className="hover:bg-slate-50">
      <td className="py-3 px-4">
        <span className="font-bold text-brand-navy text-sm">{r.mitra_name}</span>
        <span className="block text-[11px] text-gray-500">{r.mitra_phone}</span>
      </td>
      <td className="py-3 px-4 font-bold text-brand-navy">Rp {Number(r.amount).toLocaleString("id-ID")}</td>
      <td className="py-3 px-4 text-sm text-gray-600">
        {r.bank_name} · <span className="font-mono">{r.bank_account_number}</span>
        <span className="block text-[11px] text-gray-500">a.n. {r.bank_account_name}</span>
      </td>
      <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
        {new Date(r.requested_at ?? "").toLocaleString("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
      </td>
      <td className="py-3 px-4">{badge(r.status ?? "-")}</td>
      <td className="py-3 px-4 text-right">
        {(r.status ?? "pending") === "pending" ? (
          <div className="flex items-center justify-end gap-2">
            <button
              disabled={processing === r.id}
              onClick={() => void handleApprove(r.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-brand-evergreen px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {processing === r.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} Cairkan
            </button>
            <button
              disabled={processing === r.id}
              onClick={() => void handleReject(r.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-100 disabled:opacity-60"
            >
              <XCircle size={14} /> Tolak
            </button>
          </div>
        ) : (
          <span className="text-[11px] text-gray-400">{r.rejection_reason || "—"}</span>
        )}
      </td>
    </tr>
  );

  return (
    <div className="flex flex-col flex-1 gap-6 p-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-serif font-bold text-brand-navy text-2xl flex items-center gap-2">
          <Wallet size={24} /> Antrean Penarikan Mitra
        </h1>
        <p className="text-gray-500 text-sm">Saldo dipotong saat pengajuan. Setujui untuk menandai sudah dibayar, atau tolak untuk mengembalikan saldo.</p>
      </div>

      {error ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded border border-red-200 bg-red-50 p-10 text-center flex-1">
          <AlertCircle size={36} className="text-red-400" />
          <p className="font-bold text-red-700">{error}</p>
          <button onClick={() => void load()} className="text-xs font-bold py-2 px-4 rounded-xl bg-brand-evergreen text-white hover:bg-brand-evergreen/90">Coba Lagi</button>
        </div>
      ) : loading ? (
        <div className="flex flex-col items-center justify-center py-20 flex-1">
          <Loader2 className="w-8 h-8 animate-spin text-brand-evergreen" />
          <p className="mt-4 text-gray-500 font-medium">Memuat penarikan...</p>
        </div>
      ) : (
        <>
          <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
            <h2 className="px-4 py-3 border-b border-slate-100 font-bold text-brand-navy">Menunggu ({pending.length})</h2>
            {pending.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-500">Tidak ada penarikan menunggu.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[900px]">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Mitra</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Nominal</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Rekening</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Diminta</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Status</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">{pending.map(renderRow)}</tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded bg-white border border-slate-200 shadow-sm overflow-hidden">
            <h2 className="px-4 py-3 border-b border-slate-100 font-bold text-brand-navy">Riwayat ({rest.length})</h2>
            {rest.length === 0 ? (
              <p className="py-10 text-center text-sm text-gray-500">Belum ada riwayat.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[900px]">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Mitra</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Nominal</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Rekening</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Diminta</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium">Status</th>
                      <th className="py-2 px-4 text-[11px] uppercase tracking-wider text-gray-500 font-medium text-right">Ket.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">{rest.map(renderRow)}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}








