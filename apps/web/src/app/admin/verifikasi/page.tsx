"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  AlertTriangle,
  Check,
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
import { formatRupiah, formatTanggalJamWib, formatUmurMenunggu } from "@/lib/format";
import { PaymentStatusBadge } from "@/components/ui/StatusBadge";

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
    total_amount: number | null;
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
// Nomor pesanan penuh sama seperti yang dilihat customer (PGH-...);
// kode pendek dari UUID hanya cadangan bila order_number kosong.
const orderLabel = (p: PaymentRow) => p.orders?.order_number ?? shortId(p.orders?.id || p.order_id);
const nameOf = (value: { full_name?: string | null; name?: string | null } | { full_name?: string | null; name?: string | null }[] | null | undefined) => (Array.isArray(value) ? (value[0]?.full_name ?? value[0]?.name) : (value?.full_name ?? value?.name));

function StatusBadge({ status }: { status: string }) {
  const normalized = status === "submitted" ? "pending" : status === "completed" ? "verified" : status;
  return <PaymentStatusBadge status={normalized} />;
}

const METODE_LABEL: Record<string, string> = {
  bank_transfer: "Transfer Bank",
  transfer: "Transfer Bank",
  qris: "QRIS",
  ewallet: "Dompet Digital",
  cash: "Tunai",
};

function ProofImage({ payment, onFailedChange }: { payment: PaymentRow; onFailedChange: (failed: boolean) => void }) {
  // key pada elemen membuat state 'failed' ter-reset saat pembayaran berganti,
  // tanpa perlu setState di dalam effect.
  const [failedId, setFailedId] = useState<string | null>(null);
  const failed = failedId === payment.id;
  const path = `/api/payments/${payment.id}/proof`;

  if (!payment.proof_of_transfer_url) {
    return (
      <div className="flex h-48 items-center justify-center rounded-control border border-dashed border-line bg-page text-sm text-muted">
        Bukti transfer belum diunggah
      </div>
    );
  }

  if (failed) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-control border border-line bg-warning-soft text-center text-sm text-warning">
        <ImageIcon size={26} />
        <span>Bukti tidak dapat dimuat.</span>
        <span className="text-sm font-semibold">Verifikasi dinonaktifkan sampai bukti dapat dibuka dan diperiksa.</span>
        <a href={path} target="_blank" rel="noopener noreferrer" className="min-h-[44px] inline-flex items-center text-sm font-semibold underline">Coba buka ulang</a>
      </div>
    );
  }

  return (
    <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-control border border-line bg-page">
      <Image
        key={payment.id}
        src={path}
        width={1200}
        height={900}
        alt={`Bukti transfer ${orderLabel(payment)}`}
        unoptimized
        onError={() => { setFailedId(payment.id); onFailedChange(true); }}
        onLoad={() => onFailedChange(false)}
        className="max-h-[420px] w-full object-contain p-2"
      />
    </div>
  );
}

export default function AdminVerifikasiPage() {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Gerbang verifikasi: bukti gagal dimuat / nominal tidak cocok /
  // belum dicentang pemeriksaan manual menonaktifkan tombol verifikasi.
  const [proofFailedId, setProofFailedId] = useState<string | null>(null);
  const [checkedPaymentId, setCheckedPaymentId] = useState<string | null>(null);
  const loadedOnce = useRef(false);
  // Tick agar label "menunggu N menit" tidak basi saat halaman terbuka.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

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
      .sort((a, b) => Number(isPending(b)) - Number(isPending(a)) || new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }, [payments, filter, search]);


  const effectiveId = visible.some((p) => p.id === selectedId) ? selectedId : visible[0]?.id ?? null;
  const selected = payments.find((p) => p.id === effectiveId) ?? null;
  const tagihan = selected?.orders?.total_amount ?? null;
  const selisih = selected && tagihan != null ? Number(selected.amount) - Number(tagihan) : null;
  const proofFailed = !!selected && proofFailedId === selected.id;
  const nominalChecked = !!selected && checkedPaymentId === selected.id;
  const verifyBlockReason = !selected
    ? null
    : !selected.proof_of_transfer_url
      ? "Bukti transfer belum diunggah, verifikasi belum dapat dilakukan. Minta customer mengunggah bukti atau tolak dengan alasan."
      : proofFailed
        ? "Bukti transfer gagal dimuat, verifikasi dinonaktifkan. Coba buka ulang bukti; jangan verifikasi tanpa melihat bukti."
        : tagihan == null
          ? "Nominal tagihan pesanan belum tercatat, verifikasi dinonaktifkan sampai tagihan dapat dibandingkan."
          : selisih !== 0
            ? `Nominal pembayaran ${formatRupiah(selected.amount)} tidak sama dengan tagihan ${formatRupiah(tagihan)} (selisih ${formatRupiah(Math.abs(selisih ?? 0))}). Jangan verifikasi; tolak dengan alasan atau cek mutasi bank.`
            : !nominalChecked
              ? "Centang pemeriksaan bukti dan nominal di atas untuk mengaktifkan verifikasi."
              : null;

  // Sesudah verifikasi/tolak sukses: ubah state lokal SEKETIKA agar
  // panel tidak sesaat tetap "Menunggu Verifikasi", lalu muat ulang
  // dari server untuk angka final.
  const handleProcessed = (paymentId: string, nextStatus: string) => {
    setPayments((prev) =>
      prev.map((p) =>
        p.id === paymentId
          ? { ...p, status: nextStatus, verified_at: nextStatus === "verified" ? new Date().toISOString() : p.verified_at }
          : p,
      ),
    );
    setNow(new Date());
    void load();
  };

  const handleSelect = (id: string) => {
    setSelectedId(id);
    if (window.innerWidth < 1024) {
      requestAnimationFrame(() => document.getElementById("verifikasi-detail")?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-ink">Verifikasi Pembayaran</h1>
          <p className="mt-1 text-sm text-muted">Periksa bukti transfer urut menunggu paling lama, lalu verifikasi atau tolak dengan alasan.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-control border border-line bg-warning-soft px-2.5 py-1 font-medium text-warning">{counts.pending} menunggu</span>
          <span className="rounded-control border border-line bg-surface px-2.5 py-1 font-medium text-muted">{counts.history} riwayat</span>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Muat ulang pembayaran"
            className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-2.5 py-1 font-medium text-muted hover:bg-page disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? "animate-spin motion-reduce:animate-none" : ""} />
            Muat ulang
          </button>
        </div>
      </header>

      {error && (
        <div className="flex flex-col gap-3 rounded-card border border-line bg-danger-soft p-4 text-sm text-danger sm:flex-row sm:items-center sm:justify-between" role="alert">
          <span className="flex items-center gap-2"><AlertCircle size={16} /> {error}</span>
          <button type="button" onClick={() => void load()} className="min-h-[44px] self-start rounded-full border border-danger bg-surface px-3 py-1.5 font-semibold hover:bg-brand-soft">Coba lagi</button>
        </div>
      )}

      <div className="grid min-h-[65vh] grid-cols-1 gap-5 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        <section className="flex min-h-[280px] flex-col overflow-hidden rounded-control border border-line bg-surface " aria-label="Daftar pembayaran">
          <div className="flex flex-col gap-3 border-b border-line bg-page p-4">
            <div className="flex items-center gap-2 rounded-control border border-line bg-surface px-3 py-2 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand">
              <Search size={16} className="shrink-0 text-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nomor pesanan, nama, atau nominal"
                aria-label="Cari pembayaran"
                className="min-h-[44px] w-full bg-transparent text-base text-ink outline-none placeholder:text-muted"
              />
            </div>
            <div className="flex gap-1 rounded-control bg-line/70 p-1" role="tablist" aria-label="Filter pembayaran">
              {([
                ["pending", `Menunggu Verifikasi (${counts.pending})`],
                ["history", `Riwayat (${counts.history})`],
                ["all", `Semua (${counts.all})`],
              ] as [Filter, string][]).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={filter === value}
                  onClick={() => setFilter(value)}
                  className={`min-h-[44px] flex-1 rounded-full px-2 py-1.5 text-[13px] font-semibold transition-colors motion-reduce:transition-none ${filter === value ? "bg-brand text-white" : "text-muted hover:text-ink"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="custom-scrollbar max-h-[55vh] flex-1 overflow-y-auto lg:max-h-none">
            {loading ? (
              <div className="flex items-center justify-center gap-2 p-8 text-sm text-muted">
                <Loader2 size={18} className="animate-spin text-brand-strong motion-reduce:animate-none" /> Memuat...
              </div>
            ) : visible.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center">
                <FileCheck2 size={30} className="text-line" />
                <p className="text-sm font-medium text-ink">Tidak ada pembayaran</p>
                <p className="text-sm text-muted">Coba filter lain atau kata kunci berbeda.</p>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {visible.map((p) => {
                  const active = p.id === effectiveId;
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(p.id)}
                        aria-current={active ? "true" : undefined}
                        className={`min-h-[44px] flex w-full items-start gap-3 border-l-4 p-4 text-left transition-colors motion-reduce:transition-none ${active ? "border-ink bg-page" : "border-transparent hover:bg-page"}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold text-ink">{orderLabel(p)}</span>
                            <StatusBadge status={p.status} />
                          </div>
                          <p className="mt-1 truncate text-[13px] font-medium text-ink">{nameOf(p.orders?.users) || "Tanpa Nama"}</p>
                          <p className="mt-0.5 text-[13px] text-muted">
                            {formatRupiah(p.amount)} · {METODE_LABEL[(p.method ?? "").toLowerCase()] ?? "Transfer Bank"} · {formatTanggalJamWib(p.created_at)}
                          </p>
                          {isPending(p) ? (
                            <p className="mt-0.5 text-[13px] font-semibold text-warning">{formatUmurMenunggu(p.created_at, now)}</p>
                          ) : null}
                          {p.duplicate_flag && <span className="mt-1 inline-flex items-center gap-1 rounded-control border border-line bg-danger-soft px-1.5 py-0.5 text-[13px] font-bold text-danger"><AlertTriangle size={10} /> Bukti/nominal sama</span>}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        <section id="verifikasi-detail" className="custom-scrollbar flex min-h-[420px] flex-col overflow-y-auto rounded-card border border-line bg-surface p-5  sm:p-7" aria-label="Detail pembayaran">
          {!selected ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted">
              <FileCheck2 size={44} className="opacity-40" />
              <p className="font-medium text-ink">Pilih pembayaran untuk melihat detail</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="text-xl font-bold text-ink">
                    Pesanan <span className="font-mono">{orderLabel(selected)}</span>
                  </h2>
                  <p className="mt-1 text-sm text-muted">
                    Diunggah {formatTanggalJamWib(selected.created_at)} · {formatUmurMenunggu(selected.created_at, now)}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <span className="block text-[13px] font-bold uppercase tracking-wider text-muted">Nominal Dibayar</span>
                  <span className="text-2xl font-bold text-ink">{formatRupiah(selected.amount)}</span>
                  <span className="block text-sm text-muted">
                    Tagihan pesanan: {tagihan == null ? "belum tercatat" : formatRupiah(tagihan)}
                    {selisih != null ? (selisih === 0 ? " · nominal sama" : ` · selisih ${formatRupiah(Math.abs(selisih))}`) : ""}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 border-b border-line py-5 sm:grid-cols-2 sm:gap-8">
                <div className="flex flex-col gap-3">
                  <h3 className="text-[13px] font-bold uppercase tracking-wider text-muted">Rincian Pesanan</h3>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-muted">Nama Pemesan</dt><dd className="text-right font-medium text-ink">{nameOf(selected.orders?.users) || "-"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted">Nama Pasien</dt><dd className="text-right font-medium text-ink">{selected.orders?.patient_name || "-"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted">Paket</dt><dd className="text-right font-medium text-ink">{nameOf(selected.orders?.service_packages) || "-"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted">Tagihan Pesanan</dt><dd className="text-right font-bold text-ink">{tagihan == null ? "belum tercatat" : formatRupiah(tagihan)}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted">Selisih Dibayar</dt><dd className={`text-right font-bold ${selisih === 0 ? "text-success" : "text-danger"}`}>{selisih == null ? "belum dapat dihitung" : selisih === 0 ? "Rp0, sama" : selisih < 0 ? `-${formatRupiah(Math.abs(selisih))}` : formatRupiah(selisih)}</dd></div>
                  </dl>
                </div>
                <div className="flex flex-col gap-3">
                  <h3 className="text-[13px] font-bold uppercase tracking-wider text-muted">Rincian Transfer</h3>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between gap-3"><dt className="text-muted">Metode</dt><dd className="text-right font-medium text-ink">{METODE_LABEL[(selected.method ?? "").toLowerCase()] ?? "Transfer Bank"}</dd></div>
                    <div className="flex justify-between gap-3"><dt className="text-muted">Status</dt><dd className="text-right"><StatusBadge status={selected.status} /></dd></div>
                    {selected.bank_name_from && <div className="flex justify-between gap-3"><dt className="text-muted">Bank Pengirim</dt><dd className="text-right font-medium text-ink">{selected.bank_name_from}</dd></div>}
                    {selected.bank_account_name_from && <div className="flex justify-between gap-3"><dt className="text-muted">Nama Pengirim</dt><dd className="text-right font-medium text-ink">{selected.bank_account_name_from}</dd></div>}
                    {selected.reference_number && <div className="flex justify-between gap-3"><dt className="text-muted">Referensi</dt><dd className="text-right font-medium text-ink">{selected.reference_number}</dd></div>}
                    {selected.verified_at && <div className="flex justify-between gap-3"><dt className="text-muted">Diverifikasi</dt><dd className="text-right font-medium text-ink">{formatTanggalJamWib(selected.verified_at)}</dd></div>}
                  </dl>
                </div>
              </div>

              <div className="flex flex-col gap-3 py-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-bold uppercase tracking-wider text-muted">Bukti Pembayaran</h3>
                  {selected.proof_of_transfer_url ? (
                    <a href={`/api/payments/${selected.id}/proof`} target="_blank" rel="noopener noreferrer" className="min-h-[44px] inline-flex items-center text-sm font-semibold text-brand-strong hover:underline">Lihat Bukti</a>
                  ) : (
                    <span className="text-sm font-semibold text-danger">Bukti belum diunggah</span>
                  )}
                </div>
                <ProofImage
                  key={selected.id}
                  payment={selected}
                  onFailedChange={(failed) => setProofFailedId(failed ? selected.id : null)}
                />
                {selected.duplicate_flag && (
                  <p className="flex items-center gap-2 rounded-control border border-line bg-danger-soft p-3 text-sm font-semibold text-danger" role="alert">
                    <AlertTriangle size={16} /> Kemungkinan bukti duplikat: referensi/bukti atau nominal+pengirim yang sama dipakai pembayaran lain. Cek mutasi bank sebelum menyetujui.
                  </p>
                )}
              </div>

              {isPending(selected) ? (
                <div className="mt-auto flex flex-col gap-3 border-t border-line pt-5">
                  <label className="flex min-h-[48px] cursor-pointer items-start gap-3 rounded-control border border-line bg-page p-3 text-base text-ink">
                    <input
                      type="checkbox"
                      checked={nominalChecked}
                      disabled={!selected.proof_of_transfer_url || proofFailed || selisih !== 0}
                      onChange={(e) => setCheckedPaymentId(e.target.checked ? selected.id : null)}
                      className="mt-1 h-5 w-5 shrink-0 accent-brand disabled:opacity-50"
                    />
                    <span>
                      Saya sudah membuka bukti transfer dan membandingkan nominalnya dengan tagihan {tagihan == null ? "pesanan" : formatRupiah(tagihan)}
                      {selected.duplicate_flag ? ", termasuk memeriksa mutasi bank karena bukti/nominal terflag duplikat" : ""}.
                    </span>
                  </label>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <RejectPaymentButton paymentId={selected.id} onSuccess={() => handleProcessed(selected.id, "rejected")} />
                    <VerifyPaymentButton
                      paymentId={selected.id}
                      orderId={selected.order_id}
                      disabled={!!verifyBlockReason}
                      disabledReason={verifyBlockReason}
                      confirmDescription={`Tagihan ${tagihan == null ? "belum tercatat" : formatRupiah(tagihan)}, nominal dibayar ${formatRupiah(selected.amount)}${selisih === 0 ? ", nominal sama" : ""}. ${selected.duplicate_flag ? "PERINGATAN DUPLIKAT: referensi/bukti atau nominal+pengirim sama dengan pembayaran lain, pastikan mutasi bank sudah dicek. " : ""}Verifikasi memicu pencarian mitra per segmen dan notifikasi customer.`}
                      onSuccess={() => handleProcessed(selected.id, "verified")}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-auto flex items-center gap-2 rounded-control border border-line bg-page p-3 text-sm text-muted">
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



