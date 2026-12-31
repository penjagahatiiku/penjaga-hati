"use client";

/**
 * Pendapatan mitra (PR-30, Bagian 6.3). Urutan isi: saldo bisa
 * ditarik, pendapatan bulan ini dari ledger, baris ledger per
 * segmen dan penarikan, tombol Tarik Saldo minimum Rp100.000.
 * Rekening tujuan tampil tersamar. Tanpa istilah teknis.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { toast } from "@/utils/toast";
import {
  getBalanceSummaryAction,
  getMitraExportDataAction,
  getMitraLedgerAction,
  getWithdrawalHistoryAction,
  requestWithdrawalAction,
} from "./actions";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/ui/States";
import { WithdrawalStatusBadge } from "@/components/ui/StatusBadge";
import { formatRupiah, formatTanggalJamWib, samarkanRekening } from "@/lib/format";

const MIN_TARIK = 100_000;

type LedgerRow = {
  id: string;
  entry_type: string | null;
  amount: number | null;
  balance_after: number | null;
  note: string | null;
  created_at: string | null;
  order_id: string | null;
  order_segment_id: string | null;
};

type WithdrawalRow = {
  id: string;
  bank_name: string | null;
  bank_account_number: string | null;
  amount: number | null;
  status: string | null;
  rejection_reason: string | null;
  created_at: string | null;
  requested_at: string | null;
};

type MitraLite = {
  id: string;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_name: string | null;
};

const LEDGER_LABEL: Record<string, string> = {
  earning: "Hak segmen masuk",
  withdrawal: "Penarikan saldo",
  refund: "Pengembalian dana",
  adjustment: "Penyesuaian saldo",
};

function awalBulanWib(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" }).format(now);
  return new Date(`${parts}-01T00:00:00+07:00`).getTime();
}

export default function MitraPendapatanPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mitra, setMitra] = useState<MitraLite | null>(null);
  const [summary, setSummary] = useState({ available_balance: 0, pending_balance: 0, total_earned: 0 });
  const [ledger, setLedger] = useState<LedgerRow[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRow[]>([]);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [amountText, setAmountText] = useState("");
  const [amountError, setAmountError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [withdrawLoadFailed, setWithdrawLoadFailed] = useState(false);
  const withdrawDialogRef = useRef<HTMLDivElement>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError("Sesi berakhir. Login kembali untuk melihat pendapatan.");
        return;
      }
      const { data: mitraData } = await supabase
        .from("mitras")
        .select("id, bank_name, bank_account_number, bank_account_name")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!mitraData) {
        setError("Profil mitra tidak ditemukan. Hubungi admin Penjaga Hati.");
        return;
      }
      setMitra(mitraData);
      const [summaryRes, ledgerRes, withdrawRes] = await Promise.all([
        getBalanceSummaryAction(mitraData.id),
        getMitraLedgerAction(mitraData.id, 100),
        getWithdrawalHistoryAction(mitraData.id, 50, 0),
      ]);
      if (!summaryRes.success || !ledgerRes.success) {
        setError("Data pendapatan gagal dimuat. Coba lagi beberapa saat.");
        return;
      }
      setError(null);
      if (summaryRes.data) setSummary(summaryRes.data);
      setLedger((ledgerRes.data as LedgerRow[]) ?? []);
      // Status penarikan gagal dimuat tidak boleh disamarkan jadi
      // "tidak ada penarikan berjalan": tombol tarik dinonaktifkan.
      if (withdrawRes.success && withdrawRes.data) {
        setWithdrawals((withdrawRes.data.withdrawals as WithdrawalRow[]) ?? []);
        setWithdrawLoadFailed(false);
      } else {
        setWithdrawals([]);
        setWithdrawLoadFailed(true);
      }
    } catch {
      setError("Data pendapatan gagal dimuat. Coba lagi beberapa saat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat halaman dibuka
    void fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!showWithdraw) return;
    withdrawDialogRef.current?.querySelector<HTMLElement>("input, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) setShowWithdraw(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showWithdraw, submitting]);

  const bulanIni = ledger
    .filter((row) => row.entry_type === "earning" && row.created_at && new Date(row.created_at).getTime() >= awalBulanWib(new Date()))
    .reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
  const saldo = summary.available_balance;
  const kurang = Math.max(0, MIN_TARIK - saldo);
  const adaPenarikanBerjalan = withdrawals.some((row) => row.status === "pending" || row.status === "approved");
  const rekeningTersamar = samarkanRekening(mitra?.bank_name, mitra?.bank_account_number);
  const hasBank = Boolean(mitra?.bank_name && mitra?.bank_account_number && mitra?.bank_account_name);

  const submitWithdraw = async () => {
    const amount = Number(amountText.replace(/\D/g, ""));
    if (!amount || amount < MIN_TARIK) {
      setAmountError(`Nominal minimum ${formatRupiah(MIN_TARIK)}.`);
      return;
    }
    if (amount > saldo) {
      setAmountError(`Nominal melebihi saldo bisa ditarik ${formatRupiah(saldo)}.`);
      return;
    }
    if (!mitra || !hasBank) {
      setAmountError("Lengkapi data rekening di Profil Saya terlebih dahulu.");
      return;
    }
    setAmountError(undefined);
    setSubmitting(true);
    try {
      const res = await requestWithdrawalAction(mitra.id, {
        amount,
        bank_name: mitra.bank_name ?? "",
        bank_account_number: mitra.bank_account_number ?? "",
        bank_account_name: mitra.bank_account_name ?? "",
      });
      if (res.success) {
        toast.success("Penarikan diajukan", "Owner memeriksa dan mengirim dana ke rekening Anda. Status tampil sama di layar ini dan layar owner.");
        setShowWithdraw(false);
        setAmountText("");
        await fetchData();
      } else {
        setAmountError(res.error || "Penarikan belum bisa diajukan. Coba lagi beberapa saat.");
      }
    } catch {
      setAmountError("Penarikan belum bisa diajukan. Coba lagi beberapa saat.");
    } finally {
      setSubmitting(false);
    }
  };

  const exportCsv = async () => {
    if (!mitra || exporting) return;
    setExporting(true);
    try {
      const res = await getMitraExportDataAction(mitra.id);
      if (!res.success || !res.data) {
        toast.error("Ekspor gagal", res.error || "Coba lagi beberapa saat.");
        return;
      }
      const esc = (value: string | number) => `"${String(value ?? "").replace(/"/g, '""')}"`;
      const rows = ledger.map((row) => [
        formatTanggalJamWib(row.created_at),
        LEDGER_LABEL[row.entry_type ?? ""] ?? "Catatan saldo",
        row.order_id ?? "-",
        Number(row.amount ?? 0),
        Number(row.balance_after ?? 0),
      ]);
      const csv = [["Tanggal", "Keterangan", "Nomor Pesanan", "Nominal", "Saldo Sesudahnya"], ...rows]
        .map((row) => row.map(esc).join(";"))
        .join("\n");
      const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = "pendapatan-mitra.csv";
      link.click();
      URL.revokeObjectURL(url);
      toast.success("CSV pendapatan diunduh");
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingState label="Memuat pendapatan dan saldo" />;
  if (error) {
    return <ErrorState title="Pendapatan gagal dimuat" description={error} onRetry={() => void fetchData()} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-bold leading-[1.25] text-ink">Pendapatan</h1>
        <p className="mt-1 text-base text-muted">Saldo dan riwayat uang Anda dari catatan segmen selesai dan penarikan.</p>
      </div>

      <section aria-label="Saldo bisa ditarik" className="rounded-card border border-line bg-surface p-5">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <dt className="text-sm font-semibold text-muted">Saldo bisa ditarik</dt>
            <dd className="mt-1 text-3xl font-bold text-brand-strong">{formatRupiah(saldo)}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">
              Pendapatan bulan ini, dari segmen selesai
              {ledger.length >= 100 ? " (dihitung dari 100 catatan terakhir yang dimuat)" : ""}
            </dt>
            <dd className="mt-1 text-2xl font-bold text-ink">{formatRupiah(bulanIni)}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">Rekening tujuan</dt>
            <dd className="mt-1 text-lg font-bold text-ink">{rekeningTersamar}</dd>
            <dd className="text-sm text-muted">Ubah rekening lewat Profil Saya, lalu verifikasi admin bila diminta.</dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button onClick={() => setShowWithdraw(true)} disabled={kurang > 0 || adaPenarikanBerjalan || !hasBank || withdrawLoadFailed} className="w-full sm:w-auto">
            Tarik Saldo
          </Button>
          <Button variant="secondary" onClick={exportCsv} disabled={exporting} className="w-full sm:w-auto">
            {exporting ? "Menyiapkan CSV..." : "Ekspor CSV"}
          </Button>
        </div>
        {kurang > 0 ? (
          <p className="mt-3 text-base text-muted">
            Minimum penarikan {formatRupiah(MIN_TARIK)}. Saldo Anda kurang {formatRupiah(kurang)} lagi.
          </p>
        ) : null}
        {withdrawLoadFailed ? (
          <div className="mt-3">
            <Notice tone="warning">
              Status penarikan gagal dimuat, jadi Tarik Saldo dinonaktifkan sementara agar tidak terjadi
              pengajuan ganda. Muat ulang halaman untuk mencoba lagi.
            </Notice>
          </div>
        ) : null}
        {adaPenarikanBerjalan ? (
          <div className="mt-3"><Notice>Satu pengajuan penarikan sedang berjalan. Pengajuan berikutnya bisa dibuat sesudah yang ini selesai.</Notice></div>
        ) : null}
        {!hasBank ? (
          <div className="mt-3">
            <Notice tone="warning">
              Data rekening belum lengkap. Lengkapi di <span className="font-semibold">Profil Saya</span> sebelum menarik saldo.
            </Notice>
          </div>
        ) : null}
      </section>

      <section aria-label="Riwayat saldo" className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Riwayat Saldo</h2>
        {ledger.length >= 100 ? (
          <p className="text-base text-muted">
            Menampilkan 100 catatan terakhir. Ekspor CSV berisi catatan yang sama dengan yang tampil di sini.
          </p>
        ) : null}
        {ledger.length === 0 ? (
          <EmptyState title="Belum ada riwayat saldo" description="Hak segmen yang selesai dan penarikan Anda akan tercatat di sini." />
        ) : (
          <div className="overflow-hidden rounded-card border border-line bg-surface">
            <ul className="divide-y divide-line">
              {ledger.map((row) => (
                <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="text-base font-semibold text-ink">{LEDGER_LABEL[row.entry_type ?? ""] ?? "Catatan saldo"}</p>
                    <p className="text-sm text-muted">
                      {formatTanggalJamWib(row.created_at)}
                      {row.order_id ? ` · Pesanan ${row.order_id.slice(0, 8).toUpperCase()}` : ""}
                      {row.order_segment_id ? " · per segmen" : ""}
                    </p>
                    {row.note ? <p className="text-sm text-muted">{row.note}</p> : null}
                  </div>
                  <div className="text-right">
                    <p className={`text-base font-bold ${Number(row.amount ?? 0) < 0 ? "text-danger" : "text-success"}`}>
                      {row.amount == null
                        ? "Nominal belum tercatat"
                        : `${Number(row.amount) < 0 ? "- " : "+ "}${formatRupiah(Math.abs(Number(row.amount)))}`}
                    </p>
                    <p className="text-sm text-muted">
                      Saldo {row.balance_after == null ? "belum tercatat" : formatRupiah(row.balance_after)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-label="Riwayat penarikan" className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Riwayat Penarikan</h2>
        {withdrawals.length === 0 ? (
          <EmptyState title="Belum ada penarikan" description="Penarikan yang Anda ajukan tampil di sini dengan status yang sama seperti di layar owner." />
        ) : (
          <div className="overflow-hidden rounded-card border border-line bg-surface">
            <ul className="divide-y divide-line">
              {withdrawals.map((row) => (
                <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div>
                    <p className="text-base font-semibold text-ink">
                      Penarikan ke {samarkanRekening(row.bank_name, row.bank_account_number)}
                    </p>
                    <p className="text-sm text-muted">{formatTanggalJamWib(row.requested_at ?? row.created_at)}</p>
                    {row.rejection_reason ? <p className="text-sm text-danger">Alasan ditolak: {row.rejection_reason}</p> : null}
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <p className="text-base font-bold text-ink">
                      {row.amount == null ? "Nominal belum tercatat" : formatRupiah(row.amount)}
                    </p>
                    <WithdrawalStatusBadge status={row.status} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-label="Cara penarikan bekerja" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Cara Penarikan Bekerja</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-base leading-relaxed text-muted">
          <li>
            Hak Anda 85% dari harga tiap segmen, platform 15%. Rincian persis per segmen tampil di kartu
            tawaran dan detail tugas dari snapshot saat pesanan dibuat.
          </li>
          <li>Hak segmen masuk saldo sesudah shift selesai dan pesanan ditutup sesuai alur.</li>
          <li>Tekan Tarik Saldo bila saldo mencapai {formatRupiah(MIN_TARIK)}, lalu ajukan nominalnya.</li>
          <li>Owner memeriksa pengajuan dan mengirim dana ke rekening tersamar di atas, perkiraan 1 kali 24 jam kerja.</li>
          <li>Bila ditolak, saldo kembali dan alasannya tampil di riwayat penarikan.</li>
        </ol>
        <div className="mt-4">
          <ButtonLink href="/mitra/profil" variant="secondary">Periksa Rekening di Profil Saya</ButtonLink>
        </div>
      </section>

      {showWithdraw ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="tarik-judul">
          <div ref={withdrawDialogRef} className="w-full max-w-md rounded-modal bg-surface p-6 shadow-xl">
            <h2 id="tarik-judul" className="text-lg font-bold text-ink">Tarik Saldo</h2>
            <dl className="mt-3 space-y-2 text-base text-muted">
              <div className="flex justify-between gap-3"><dt>Saldo bisa ditarik</dt><dd className="font-bold text-ink">{formatRupiah(saldo)}</dd></div>
              <div className="flex justify-between gap-3"><dt>Rekening tujuan</dt><dd className="font-bold text-ink">{rekeningTersamar}</dd></div>
              <div className="flex justify-between gap-3"><dt>Biaya penarikan</dt><dd className="font-bold text-ink">Tidak ada biaya tercatat</dd></div>
              <div className="flex justify-between gap-3"><dt>Perkiraan cair</dt><dd className="font-bold text-ink">1 kali 24 jam kerja</dd></div>
            </dl>
            <div className="mt-4">
              <TextField
                id="nominal-tarik"
                label="Nominal penarikan (rupiah)"
                help={`Minimum ${formatRupiah(MIN_TARIK)}, tidak melebihi saldo.`}
                required
                error={amountError}
                inputMode="numeric"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value.replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, "."))}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {[100_000, 250_000, 500_000].map((value) => (
                <Button
                  key={value}
                  variant="secondary"
                  disabled={value > saldo}
                  onClick={() => setAmountText(value.toLocaleString("id-ID"))}
                >
                  {formatRupiah(value)}
                </Button>
              ))}
            </div>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setShowWithdraw(false)} disabled={submitting}>Batal</Button>
              <Button onClick={submitWithdraw} disabled={submitting}>
                {submitting ? "Mengajukan..." : "Ajukan Penarikan"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
