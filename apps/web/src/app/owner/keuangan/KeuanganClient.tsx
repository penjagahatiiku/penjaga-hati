"use client";

import { useEffect, useRef, useState } from "react";
import { 
  TrendingUp, 
  CreditCard, 
  Clock,

  Search, 
  X,
  AlertTriangle,
  Download,
  Percent
} from "lucide-react";
import { approveWithdrawal, rejectWithdrawal } from "../actions";
import { toast } from "@/utils/toast";
import { samarkanRekening } from "@/lib/format";
import { PaymentStatusBadge, WithdrawalStatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

type WithdrawalUser = {
  full_name: string | null;
  email: string | null;
  phone: string | null;
};

export type WithdrawalRow = {
  id: string;
  amount: number | string | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_name: string | null;
  status: string | null;
  requested_at: string | null;
  completed_at: string | null;
  created_at?: string | null;
  approved_at?: string | null;
  rejection_reason: string | null;
  mitras?: { users: WithdrawalUser[] | null }[] | null;
};

export type PaymentRow = {
  id: string;
  amount: number | string | null;
  status: string | null;
  method: string | null;
  created_at: string | null;
  users?: { full_name: string | null }[] | null;
};

interface KeuanganClientProps {
  withdrawals: WithdrawalRow[];
  payments: PaymentRow[];
  /** Komisi snapshot per order, dihitung server. */
  totalCommissions: number;
  /** Refund yang sudah dieksekusi (order_cancellations processed). */
  totalRefundsProcessed: number;
  /** Total saldo mitra yang masih tertahan (liabilitas, bukan biaya). */
  totalMitraLiability: number;
  ownerId: string;
}

export default function KeuanganClient({
  withdrawals,
  payments,
  totalCommissions,
  totalRefundsProcessed,
  totalMitraLiability,
  ownerId,
}: KeuanganClientProps) {
  const [activeTab, setActiveTab] = useState<"withdrawals" | "payments">("withdrawals");
  const [withdrawalFilter, setWithdrawalFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [loadingActionId, setLoadingActionId] = useState<string | null>(null);
  
  // Rejection modal state
  const [rejectingWithdrawalId, setRejectingWithdrawalId] = useState<string | null>(null);
  const [approvingWithdrawal, setApprovingWithdrawal] = useState<WithdrawalRow | null>(null);
  const rejectTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!rejectingWithdrawalId) return;
    rejectTextareaRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setRejectingWithdrawalId(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [rejectingWithdrawalId]);
  const [rejectionReason, setRejectionReason] = useState("");

  // Currency Formatter
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(val);
  };

  // 1. Calculate financial statistics
  const verifiedPayments = payments.filter((p) => p.status === "verified");
  const totalRevenue = verifiedPayments.reduce((acc, p) => acc + Number(p.amount), 0);

  const pendingWithdrawals = withdrawals.filter((w) => w.status === "pending");
  const totalPendingWithdrawals = pendingWithdrawals.reduce((acc, w) => acc + Number(w.amount), 0);

  // Penarikan mitra adalah pokok pendapatan mitra, bukan biaya platform.
  const netProfit = totalCommissions - totalRefundsProcessed;

  // 2. Filter withdrawals
  const filteredWithdrawals = withdrawals.filter((w) => {
    const user = w.mitras?.[0]?.users?.[0];
    const matchesSearch =
      user?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.bank_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.bank_account_number?.includes(searchTerm);

    if (withdrawalFilter === "pending") {
      return matchesSearch && w.status === "pending";
    } else if (withdrawalFilter === "completed") {
      return matchesSearch && w.status === "completed";
    } else if (withdrawalFilter === "rejected") {
      return matchesSearch && w.status === "rejected";
    }
    return matchesSearch;
  });

  // 3. Filter payments
  const filteredPayments = payments.filter((p) => {
    return (
      p.users?.[0]?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.method?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.status?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  // Action handlers
  const handleExportCSV = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = activeTab === "withdrawals"
      ? [
          ["ID", "Mitra", "Bank", "Nomor Rekening", "Atas Nama", "Nominal", "Status", "Alasan Tolak", "Diajukan", "Disetujui"],
          ...filteredWithdrawals.map((w) => [w.id, w.mitras?.[0]?.users?.[0]?.full_name ?? "-", w.bank_name ?? "-", w.bank_account_number ?? "-", w.bank_account_name ?? "-", Number(w.amount ?? 0), w.status ?? "-", w.rejection_reason ?? "-", w.requested_at ?? w.created_at ?? "-", w.approved_at ?? w.completed_at ?? "-"]),
        ]
      : [
          ["ID", "Pelanggan", "Metode", "Nominal", "Status", "Tanggal"],
          ...filteredPayments.map((p) => [p.id, p.users?.[0]?.full_name ?? "-", p.method ?? "-", Number(p.amount ?? 0), p.status ?? "-", p.created_at ?? "-"]),
        ];
    const csv = "﻿" + rows.map((r: unknown[]) => r.map(esc).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `keuangan-${activeTab}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApprove = async (id: string) => {
    setApprovingWithdrawal(null);
    setLoadingActionId(id);
    try {
      const res = await approveWithdrawal(id, ownerId);
      if (res.success) {
        toast.success(
          "Payout terkirim",
          "Dana berhasil ditandai sebagai selesai ditransfer."
        );
      } else {
        toast.error("Gagal Menyetujui", res.error || "Gagal memperbarui status penarikan.");
      }
    } catch (err) {
      toast.error("Terjadi Kesalahan", (err instanceof Error ? err.message : null) || "Gagal menghubungi server.");
    } finally {
      setLoadingActionId(null);
    }
  };

  const handleOpenRejectModal = (id: string) => {
    setRejectingWithdrawalId(id);
    setRejectionReason("");
  };

  const handleRejectSubmit = async () => {
    if (!rejectionReason.trim()) {
      toast.error("Alasan Ditolak", "Silakan masukkan alasan penolakan.");
      return;
    }

    if (!rejectingWithdrawalId) return;

    setLoadingActionId(rejectingWithdrawalId);
    const targetId = rejectingWithdrawalId;
    setRejectingWithdrawalId(null);

    try {
      const res = await rejectWithdrawal(targetId, rejectionReason, ownerId);
      if (res.success) {
        toast.success(
          "Penarikan ditolak, saldo kembali",
          "Permintaan penarikan berhasil ditolak dengan alasan tercatat."
        );
      } else {
        toast.error("Gagal Menolak", res.error || "Gagal memperbarui status penarikan.");
      }
    } catch (err) {
      toast.error("Terjadi Kesalahan", (err instanceof Error ? err.message : null) || "Gagal menghubungi server.");
    } finally {
      setLoadingActionId(null);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
        {[
          {
            title: "Total Omzet",
            value: formatCurrency(totalRevenue),
            desc: "Semua pembayaran terverifikasi",
            icon: TrendingUp,
            color: "bg-brand",
          },
          {
            title: "Komisi Platform",
            value: formatCurrency(totalCommissions),
            desc: "Snapshot per order (tetap saat setting berubah)",
            icon: Percent,
            color: "bg-brand-deep",
          },
          {
            title: "Profit Bersih Platform",
            value: formatCurrency(netProfit),
            desc: "Komisi dikurangi refund yang sudah dieksekusi",
            icon: CreditCard,
            color: netProfit >= 0 ? "bg-surface border border-line" : "bg-danger-soft border border-danger",
            neutral: true,
          },
          {
            title: "Payout Menunggu Keputusan",
            value: formatCurrency(totalPendingWithdrawals),
            desc: `${pendingWithdrawals.length} pengajuan penarikan aktif`,
            icon: Clock,
            color: "bg-warning-soft border border-warning",
            neutral: true,
          },
          {
            title: "Saldo Mitra Tertahan",
            value: formatCurrency(totalMitraLiability),
            desc: "Liabilitas — bukan pengurang profit",
            icon: CreditCard,
            color: "bg-surface border border-line",
            neutral: true,
          },
        ].map((card, idx) => (
          <div 
            key={idx}
            className={`flex min-h-[160px] flex-col justify-between rounded-hero p-5 sm:p-6 ${card.color} ${"neutral" in card && card.neutral ? "text-ink" : "text-white"} ${["lg:col-span-3", "lg:col-span-3", "lg:col-span-2", "lg:col-span-2", "lg:col-span-2"][idx]}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase tracking-wider">{card.title}</span>
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-tile ${"neutral" in card && card.neutral ? "bg-brand-soft text-brand-strong" : "bg-brand-strong text-white"}`}>
                <card.icon size={20} />
              </div>
            </div>
            <div className="flex flex-col mt-4">
              <span className="break-words text-2xl font-extrabold lg:text-[32px] lg:leading-tight">{card.value}</span>
              <span className={`mt-1 text-sm font-medium ${"neutral" in card && card.neutral ? "text-muted" : "text-white/85"}`}>{card.desc}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-end shrink-0">
        <button onClick={handleExportCSV} className="min-h-[44px] flex items-center gap-2 rounded-tile bg-surface border border-line px-4 py-2 text-sm font-bold text-ink  hover:bg-page">
          <Download size={16} /> Ekspor CSV
        </button>
      </div>

      {/* Tabs Control */}
      <div className="flex border-b border-line gap-4 shrink-0">
        <button
          onClick={() => { setActiveTab("withdrawals"); setSearchTerm(""); }}
          className={`min-h-[44px] pb-4 text-sm font-bold border-b-2 px-2 transition-colors cursor-pointer ${
            activeTab === "withdrawals"
              ? "border-brand text-ink"
              : "border-transparent text-muted hover:text-muted"
          }`}
        >
          Pengajuan Penarikan Mitra ({withdrawals.length})
        </button>
        <button
          onClick={() => { setActiveTab("payments"); setSearchTerm(""); }}
          className={`min-h-[44px] pb-4 text-sm font-bold border-b-2 px-2 transition-colors cursor-pointer ${
            activeTab === "payments"
              ? "border-brand text-ink"
              : "border-transparent text-muted hover:text-muted"
          }`}
        >
          Histori Transaksi Masuk ({payments.length})
        </button>
      </div>

      {/* Toolbar / Search & Filter */}
      <div className="bg-surface rounded-hero p-5 border border-line  flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <div className="flex items-center gap-2 w-full md:max-w-md bg-page border border-line/80 rounded-card px-4 py-2.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/10 transition-colors">
          <Search size={18} className="text-muted shrink-0" />
          <input
            type="text"
            placeholder={
              activeTab === "withdrawals"
                ? "Cari nama mitra, bank, atau rekening..."
                : "Cari pelanggan, metode pembayaran, status..."
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-h-[44px] bg-transparent outline-none text-base text-ink placeholder:text-muted w-full"
          />
        </div>

        {/* Filter Quick Switcher (Only for Withdrawals) */}
        {activeTab === "withdrawals" && (
          <div className="flex items-center gap-1 bg-page p-1 rounded-card border border-line/50 self-start md:self-auto">
            {[
              { label: "Semua", value: "all" },
              { label: "Menunggu Persetujuan", value: "pending" },
              { label: "Terkirim", value: "completed" },
              { label: "Ditolak", value: "rejected" }
            ].map((item) => (
              <button
                key={item.value}
                onClick={() => setWithdrawalFilter(item.value)}
                className={`min-h-[44px] px-4 py-2 rounded-tile text-sm font-bold transition-colors cursor-pointer ${
                  withdrawalFilter === item.value
                    ? "bg-brand text-white"
                    : "text-muted hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Listings */}
      {activeTab === "withdrawals" ? (
        <div className="bg-surface rounded-card border border-line overflow-hidden">
          <div className="table-scroll max-w-full">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-page/50 text-[13px] font-extrabold uppercase tracking-wider text-muted">
                  <th className="px-6 py-4">Nama Mitra</th>
                  <th className="px-6 py-4">Rekening Tujuan</th>
                  <th className="px-6 py-4">Nominal Penarikan</th>
                  <th className="px-6 py-4">Tanggal Pengajuan</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filteredWithdrawals.length > 0 ? (
                  filteredWithdrawals.map((w) => {
                    const user = w.mitras?.[0]?.users?.[0];
                    const isPending = w.status === "pending";
                    const isProcessing = loadingActionId === w.id;

                    return (
                      <tr key={w.id} className="hover:bg-page/30 transition-colors">
                        {/* Name & Contact */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-bold text-muted text-[13px]">
                              {user?.full_name || "Tanpa Nama"}
                            </span>
                            <span className="text-[13px] text-muted mt-0.5">
                              {user?.phone || user?.email || "-"}
                            </span>
                          </div>
                        </td>

                        {/* Bank Details */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-muted text-sm uppercase">
                              {w.bank_name}
                            </span>
                            <span className="font-bold text-muted mt-0.5">
                              {samarkanRekening(w.bank_name, w.bank_account_number)}
                            </span>
                            <span className="text-[13px] text-muted italic">
                              a.n. {w.bank_account_name}
                            </span>
                          </div>
                        </td>

                        {/* Amount */}
                        <td className="px-6 py-4">
                          <span className="font-extrabold text-ink text-[13px]">
                            {formatCurrency(Number(w.amount))}
                          </span>
                        </td>

                        {/* Date Requested */}
                        <td className="px-6 py-4 font-semibold text-muted">
                          {new Date(w.requested_at ?? "").toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit"
                          })}
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1 items-start">
                            <WithdrawalStatusBadge status={w.status} />
                            {w.rejection_reason && (
                              <span className="text-[13px] text-muted italic block mt-1 max-w-xs truncate" title={w.rejection_reason}>
                                Ket: &quot;{w.rejection_reason}&quot;
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Actions */}
                        <td className="px-6 py-4 text-right">
                          {isPending ? (
                            <div className="flex justify-end items-center gap-2">
                              <button
                                onClick={() => setApprovingWithdrawal(w)}
                                disabled={isProcessing}
                                className="min-h-[44px] px-3 py-1.5 rounded-tile bg-brand hover:bg-brand-strong disabled:opacity-50 text-white font-bold text-sm   cursor-pointer"
                              >
                                Setujui dan Tandai Terkirim
                              </button>
                              <button
                                onClick={() => handleOpenRejectModal(w.id)}
                                disabled={isProcessing}
                                className="min-h-[44px] px-3 py-1.5 rounded-tile bg-danger-soft hover:bg-danger-soft disabled:opacity-50 text-danger border border-danger font-bold text-sm cursor-pointer"
                              >
                                Tolak Penarikan
                              </button>
                            </div>
                          ) : (
                            <span className="text-[13px] font-semibold text-muted">Tidak ada aksi</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-muted text-sm font-semibold">
                      Tidak ada pengajuan penarikan dana ditemukan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Payments Tab content */
        <div className="bg-surface rounded-card border border-line overflow-hidden">
          <div className="table-scroll max-w-full">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-line bg-page/50 text-[13px] font-extrabold uppercase tracking-wider text-muted">
                  <th className="px-6 py-4">Nomor Transaksi</th>
                  <th className="px-6 py-4">Pembayar</th>
                  <th className="px-6 py-4">Metode & Waktu</th>
                  <th className="px-6 py-4">Nominal</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-sm">
                {filteredPayments.length > 0 ? (
                  filteredPayments.map((p) => {
                    return (
                      <tr key={p.id} className="hover:bg-page/30 transition-colors">
                        <td className="px-6 py-4 font-bold text-brand-strong">
                          #{p.id.slice(0, 8).toUpperCase()}
                        </td>
                        <td className="px-6 py-4">
                          <span className="font-bold text-muted text-[13px]">
                            {p.users?.[0]?.full_name || "Tanpa Nama"}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col">
                            <span className="font-semibold text-muted text-sm uppercase">
                              {p.method || "Transfer Bank"}
                            </span>
                            <span className="text-[13px] text-muted mt-0.5">
                              {new Date(p.created_at ?? "").toLocaleString("id-ID")}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-extrabold text-ink text-[13px]">
                          {formatCurrency(Number(p.amount))}
                        </td>
                        <td className="px-6 py-4">
                          <PaymentStatusBadge status={p.status === "completed" ? "verified" : p.status} />
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="text-center py-12 text-muted text-sm font-semibold">
                      Tidak ada catatan transaksi pembayaran masuk.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectingWithdrawalId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60  transition-colors duration-300" onClick={() => setRejectingWithdrawalId(null)}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tolak-penarikan-judul"
            className="relative w-full max-w-md bg-surface rounded-hero  border border-line p-6 flex flex-col gap-4"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-2 text-danger font-bold">
                <AlertTriangle size={20} />
                <h3 id="tolak-penarikan-judul" className="text-base font-extrabold text-ink">Tolak Penarikan</h3>
              </div>
              <button
                onClick={() => setRejectingWithdrawalId(null)}
                aria-label="Tutup dialog tolak penarikan"
                className="min-h-[44px] p-1 rounded-control text-muted hover:bg-page transition-colors cursor-pointer min-w-[44px]"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-muted text-sm leading-relaxed">
              Silakan tuliskan alasan mengapa Anda menolak permintaan penarikan dana ini. Alasan ini akan terlihat oleh mitra pendamping terkait.
            </p>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="alasan-penolakan" className="text-[13px] font-extrabold uppercase text-muted tracking-wider">
                Alasan Penolakan
              </label>
              <textarea
                id="alasan-penolakan"
                ref={rejectTextareaRef}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Contoh: Nomor rekening tidak cocok, saldo tidak mencukupi, dll."
                rows={3}
                className="min-h-[48px] w-full bg-page border border-line rounded-tile p-3 text-base outline-none focus:ring-2 focus:ring-brand/20"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setRejectingWithdrawalId(null)}
                className="min-h-[44px] px-4 py-2 rounded-tile text-sm font-bold text-muted hover:bg-page transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                onClick={handleRejectSubmit}
                disabled={!rejectionReason.trim()}
                className="min-h-[44px] px-5 py-2.5 rounded-tile text-sm font-bold text-white bg-danger hover:bg-danger disabled:opacity-50   transition-colors cursor-pointer"
              >
                Tolak Penarikan
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={approvingWithdrawal !== null}
        title={`Tandai penarikan ${approvingWithdrawal?.mitras?.[0]?.users?.[0]?.full_name || "mitra ini"} terkirim?`}
        description={
          approvingWithdrawal
            ? `Pastikan transfer ${formatCurrency(Number(approvingWithdrawal.amount))} ke ${samarkanRekening(approvingWithdrawal.bank_name, approvingWithdrawal.bank_account_number)} a.n. ${approvingWithdrawal.bank_account_name || "-"} sudah dilakukan. Pengajuan ditandai terkirim dan saldo mitra berkurang sebesar nominal ini.`
            : ""
        }
        confirmLabel="Setujui dan Tandai Terkirim"
        tone="primary"
        busy={loadingActionId !== null}
        onConfirm={() => approvingWithdrawal && handleApprove(approvingWithdrawal.id)}
        onCancel={() => setApprovingWithdrawal(null)}
      />
    </div>
  );
}




















