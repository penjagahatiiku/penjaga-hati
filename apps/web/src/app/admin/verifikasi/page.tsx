"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { adminFetch } from "@/utils/admin/api";
import VerifyPaymentButton from "@/components/actions/admin/VerifyPaymentButton";
import RejectPaymentButton from "@/components/actions/admin/RejectPaymentButton";

type PaymentRow = {
  id: string;
  order_id: string;
  amount: number;
  method: string | null;
  status: string;
  proof_of_transfer_url: string | null;
  created_at: string;
  verified_at: string | null;
  bank_name_from: string | null;
  bank_account_name_from: string | null;
  reference_number: string | null;
  duplicate_flag?: boolean;
  orders: {
    id: string;
    order_number: string | null;
    patient_name: string | null;
    users: { full_name: string } | { full_name: string }[] | null;
    service_packages: { name: string } | { name: string }[] | null;
  } | null;
};

type Filter = "pending" | "history" | "all";

const PENDING = ["pending", "submitted"];
const APPROVED = ["verified", "completed"];

const isPending = (p: PaymentRow) => PENDING.includes(p.status);
const isApproved = (p: PaymentRow) => APPROVED.includes(p.status);
const shortId = (id?: string | null) => `#${(id || "").slice(0, 8).toUpperCase()}`;
const nameOf = (value: { full_name?: string | null; name?: string | null } | { full_name?: string | null; name?: string | null }[] | null | undefined) => (Array.isArray(value) ? (value[0]?.full_name ?? value[0]?.name) : (value?.full_name ?? value?.name));

function StatusBadge({ status }: { status: string }) {
  const pending = isPending({ status } as PaymentRow);
  const approved = isApproved({ status } as PaymentRow);
  const cls = pending
    ? "bg-amber-50 text-amber-700 border-amber-200"
    : approved
      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
      : "bg-red-50 text-red-700 border-red-200";
  const label = pending ? "Menunggu" : approved ? "Terverifikasi" : "Ditolak";
  return <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${cls}`}>
    {pending ? <Clock3 size={11} /> : approved ? <CheckCircle2 size={11} /> : <X size={11} />}
    {label}
  </span>;
}

function ProofImage({ payment }: { payment: PaymentRow }) {
  // key pada elemen membuat state 'failed' ter-reset saat pembayaran berganti,
  // tanpa perlu setState di dalam effect.
  const [failedId, setFailedId] = useState<string | null>(null);
  const failed = failedId === payment.id;
  const path = `/api/payments/${payment.id}/proof`;

  if (!payment.proof_of_transfer_url) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500">
        Bukti transfer belum diunggah
      </div>
    );
  }

  if (failed) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 text-center text-sm text-amber-700">
        <ImageIcon size={26} />
        <span>Bukti tidak dapat dimuat.</span>
        <span className="text-xs">Status pembayaran tetap dapat diverifikasi.</span>
        <a href={path} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold underline">Coba buka ulang</a>
      </div>
    );
  }

  return (
    <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <Image
        key={payment.id}
        src={path}
        width={1200}
        height={900}
        alt={`Bukti transfer ${shortId(payment.order_id)}`}
        onError={() => setFailedId(payment.id)}
        className="max-h-[420px] w-full object-contain p-2"
      />
    </div>
  );
}

export default function AdminVerifikasiPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("pending");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const loadedOnce = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const result = await adminFetch<PaymentRow[]>("/api/admin/payments");
    if (!result.success || !result.data) {
      setError(result.error || "Gagal mengambil data pembayaran.");
      setPayments([]);
      setLoading(false);
      return;
    }

    const data = result.data;
    setPayments(data);
    const preselected = new URLSearchParams(window.location.search).get("payment");
    const preferred = data.find((p) => p.id === preselected);
    if (preferred) {
      setFilter("all");
      setSelectedId(preferred.id);
    } else {
      // Pertahankan pilihan yang masih ada; jika tidak, pilih pending pertama.
      setSelectedId((prev) =>
        prev && data.some((p) => p.id === prev)
          ? prev
          : data.find((p) => isPending(p))?.id ?? data[0]?.id ?? null
      );
    }
    loadedOnce.current = true;
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!loadedOnce.current) void load();
  }, [load]);

  const counts = useMemo(() => ({
    pending: payments.filter(isPending).length,
    history: payments.filter((p) => !isPending(p)).length,
    all: payments.length,
  }), [payments]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return payments
      .filter((p) => filter === "all" || (filter === "pending" ? isPending(p) : !isPending(p)))
      .filter((p) => !term || [
        p.orders?.id,
        p.orders?.order_number,
        nameOf(p.orders?.users),
        nameOf(p.orders?.service_packages),
        String(p.amount),
      ].some((v) => String(v ?? "").toLowerCase().includes(term)))
      .sort((a, b) => Number(isPending(b)) - Number(isPending(a)) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [payments, filter, search]);


  const effectiveId = visible.some((p) => p.id === selectedId) ? selectedId : visible[0]?.id ?? null;
  const selected = payments.find((p) => p.id === effectiveId) ?? null;

  const handleSelect = (id: string) => {
    setSelectedId(id);
    if (window.innerWidth < 1024) {
      requestAnimationFrame(() => document.getElementById("verifikasi-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  };

  return (
    <div className="flex min-h-full flex-col gap-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-serif text-2xl font-bold text-brand-navy">Verifikasi Pembayaran</h1>
          <p className="mt-1 text-sm text-slate-500">Periksa bukti transfer, lalu setujui atau tolak pembayaran.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1 font-medium text-amber-700">{counts.pending} menunggu</span>
          <span className="rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600">{counts.history} riwayat</span>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Muat ulang pembayaran"
            className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? "animate-spin motion-reduce:animate-none" : ""} />
            Muat ulang
          </button>
        </div>
      </header>

      {error && (
        <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between" role="alert">
          <span className="flex items-center gap-2"><AlertCircle size={16} /> {error}</span>
          <button type="button" onClick={() => void load()} className="self-start rounded border border-red-300 bg-white px-3 py-1.5 font-semibold hover:bg-red-100">Coba lagi</button>
        </div>
      )}

      <div className="grid min-h-[65vh] grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        <section className="flex min-h-[280px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm" aria-label="Daftar pembayaran">
          <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 focus-within:border-brand-navy focus-within:ring-1 focus-within:ring-brand-navy">
              <Search size={16} className="shrink-0 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari ID, nama, atau nominal..."
                aria-label="Cari pembayaran"
                className="w-full bg-transparent text-sm text-brand-navy outline-none placeholder:text-slate-400"
              />
            </div>
            <div className="flex gap-1 rounded-lg bg-slate-200/70 p-1" role="tablist" aria-label="Filter pembayaran">
              {([
                ["pending", `Pending (${counts.pending})`],
                ["history", `Riwayat (${counts.history})`],
                ["all", `Semua (${counts.all})`],
              ] as [Filter, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                  className={`flex-1 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors motion-reduce:transition-none ${filter === value ? "bg-white text-brand-navy shadow-sm" : "text-slate-500 hover:text-brand-navy"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="custom-scrollbar max-h-[55vh] flex-1 overflow-y-auto lg:max-h-none">
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-8 text-sm text-slate-500">
                <Loader2 size={18} className="animate-spin text-brand-evergreen motion-reduce:animate-none" /> Memuat...
              </div>
            ) : visible.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center">
                <FileCheck2 size={30} className="text-slate-300" />
                <p className="text-sm font-medium text-brand-navy">Tidak ada pembayaran</p>
                <p className="text-xs text-slate-500">Coba filter lain atau kata kunci berbeda.</p>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {visible.map((p) => {
                  const active = p.id === effectiveId;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(p.id)}
                        aria-current={active ? "true" : undefined}
                        className={`flex w-full items-start gap-3 border-l-4 p-4 text-left transition-colors motion-reduce:transition-none ${active ? "border-brand-navy bg-slate-50" : "border-transparent hover:bg-slate-50"}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold text-brand-navy">{shortId(p.orders?.id || p.order_id)}</span>
                            <StatusBadge status={p.status} />
                          </div>
                          <p className="mt-1 truncate text-[13px] font-medium text-brand-navy">{nameOf(p.orders?.users) || "Tanpa Nama"}</p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Rp {Number(p.amount || 0).toLocaleString("id-ID")} Ã‚Â· {new Date(p.created_at).toLocaleDateString("id-ID")}
                          </p>
                          {p.duplicate_flag && <span className="mt-1 inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-600"><AlertTriangle size={10} /> Bukti/nominal sama</span>}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section id="verifikasi-detail" className="custom-scrollbar flex min-h-[420px] flex-col overflow-y-auto rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-7" aria-label="Detail pembayaran">
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-slate-400">
              <FileCheck2 size={44} className="opacity-40" />
              <p className="font-medium text-brand-navy">Pilih pembayaran untuk melihat detail</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3 border-b border-slate-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="font-serif text-xl font-bold text-brand-navy">
                    Pesanan <span className="font-mono">{shortId(selected.orders?.id || selected.order_id)}</span>
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Diunggah {new Date(selected.created_at).toLocaleString("id-ID", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" })} WIB
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Nominal</span>
                  <span className="text-2xl font-bold text-brand-navy">Rp {Number(selected.amount || 0).toLocaleString("id-ID")}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 border-b border-slate-200 py-5 sm:grid-cols-2 sm:gap-8">
                <div className="flex flex-col gap-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Info Pemesan</h3>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">Nama Pemesan</dt><dd className="text-right font-medium text-brand-navy">{nameOf(selected.orders?.users) || "-"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">Nama Pasien</dt><dd className="text-right font-medium text-brand-navy">{selected.orders?.patient_name || "-"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">Paket</dt><dd className="text-right font-medium text-brand-navy">{nameOf(selected.orders?.service_packages) || "-"}</dd></div>
                  </dl>
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Info Transfer</h3>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">Metode</dt><dd className="text-right font-medium text-brand-navy">{selected.method?.toUpperCase() || "Transfer Bank"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-slate-500">Status</dt><dd className="text-right"><StatusBadge status={selected.status} /></dd></div>
                    {selected.bank_name_from && <div className="flex justify-between gap-3"><dt className="text-slate-500">Bank Pengirim</dt><dd className="text-right font-medium text-brand-navy">{selected.bank_name_from}</dd></div>}
                    {selected.bank_account_name_from && <div className="flex justify-between gap-3"><dt className="text-slate-500">Nama Pengirim</dt><dd className="text-right font-medium text-brand-navy">{selected.bank_account_name_from}</dd></div>}
                    {selected.reference_number && <div className="flex justify-between gap-3"><dt className="text-slate-500">Referensi</dt><dd className="text-right font-medium text-brand-navy">{selected.reference_number}</dd></div>}
                    {selected.verified_at && <div className="flex justify-between gap-3"><dt className="text-slate-500">Diverifikasi</dt><dd className="text-right font-medium text-brand-navy">{new Date(selected.verified_at).toLocaleDateString("id-ID")}</dd></div>}
                  </dl>
                </div>
              </div>

              <div className="flex flex-col gap-3 py-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Bukti Transfer</h3>
                  <a href={`/api/payments/${selected.id}/proof`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-brand-evergreen hover:underline">Buka gambar</a>
                </div>
                <ProofImage payment={selected} />
                {selected.duplicate_flag && (
                  <p className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700" role="alert">
                    <AlertTriangle size={16} /> Kemungkinan bukti duplikat: referensi/bukti atau nominal+pengirim yang sama dipakai pembayaran lain. Cek mutasi bank sebelum menyetujui.
                  </p>
                )}
              </div>

              {isPending(selected) ? (
                <div className="mt-auto flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row">
                  <RejectPaymentButton paymentId={selected.id} onSuccess={() => void load()} />
                  <VerifyPaymentButton paymentId={selected.id} orderId={selected.order_id} onSuccess={() => void load()} />
                </div>
              ) : (
                <div className="mt-auto flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
                  <Check size={16} /> Pembayaran sudah diproses. Perubahan status tidak tersedia.
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}



