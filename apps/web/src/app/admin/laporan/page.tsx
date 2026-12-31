"use client";

import { BarChart2, Download, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { getLaporanStatsAction } from "./actions";
import { toast } from "@/utils/toast";
import dynamic from "next/dynamic";
import { orderStatusLabel } from "@penjaga-hati/utils";

const LaporanChart = dynamic(() => import("./LaporanChart"), { ssr: false });

type ChartPoint = {
  date: string;
  pesanan: number;
  pendapatan: number;
};

export default function AdminLaporanPage() {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<'7days' | 'this_month' | 'last_month'>('this_month');
  const [stats, setStats] = useState<{
    totalOrders: number; totalRevenue: number; completedOrders: number; cancelledOrders: number;
    refundTotal?: number; activeMitraCount?: number;
    ordersByStatus?: Record<string, number>; avgVerifyMinutes?: number | null;
  }>({ totalOrders: 0, totalRevenue: 0, completedOrders: 0, cancelledOrders: 0 });
  const [chartData, setChartData] = useState<ChartPoint[]>([]);

  useEffect(() => {
    const fetchReport = async () => {
      setLoading(true);
      try {
        const res = await getLaporanStatsAction(period);
        if (res.success && res.data) {
          setStats(res.data.stats);
          setChartData(res.data.chartData);
        } else {
          toast.error("Gagal memuat laporan", res.error || "Coba lagi");
        }
      } catch (err) {
        console.error("Fetch laporan error:", err);
        toast.error("Gagal memuat laporan", "Koneksi bermasalah. Coba lagi.");
      } finally {
        setLoading(false);
      }
    };

    fetchReport();
  }, [period]);

  const handleExportPDF = () => {
    window.print();
  };

  const handleExportCSV = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Tanggal", "Jumlah Pesanan", "Omzet Terverifikasi (Rp)"],
      ...chartData.map((d) => [d.date, d.pesanan, d.pendapatan]),
      ["TOTAL", stats.totalOrders, stats.totalRevenue],
      ["Selesai", stats.completedOrders, ""],
      ["Dibatalkan", stats.cancelledOrders, ""],
    ];
    const csv = "\uFEFF" + rows.map((r) => r.map(esc).join(";")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getPeriodLabel = () => {
    if (period === '7days') return '7 Hari Terakhir';
    if (period === 'this_month') return 'Bulan Ini';
    if (period === 'last_month') return 'Bulan Lalu';
    return 'Bulan Ini';
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col gap-4 shrink-0 mb-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-ink text-2xl">Laporan</h1>
          <p className="text-muted text-sm">Omzet adalah pembayaran customer yang sudah terverifikasi pada periode ini, sebelum refund dan sebelum hak mitra.</p>
        </div>
        <div className="grid grid-cols-2 gap-2 print:hidden sm:flex sm:items-center sm:gap-3">
          <select
            className="col-span-2 min-h-[44px] w-full rounded py-2 px-3 bg-white border border-line text-ink font-medium text-sm hover:bg-page transition-colors outline-none cursor-pointer focus:border-ink focus:ring-1 focus:ring-ink sm:col-span-1 sm:w-auto"
            value={period}
            onChange={(e) => setPeriod(e.target.value as '7days' | 'this_month' | 'last_month')}
          >
            <option value="7days">7 Hari Terakhir</option>
            <option value="this_month">Bulan Ini</option>
            <option value="last_month">Bulan Lalu</option>
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={handleExportCSV}
            className="flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded py-2 px-3 bg-white border border-line text-ink font-medium text-sm hover:bg-page transition-colors cursor-pointer disabled:opacity-50 sm:px-4"
          >
            <Download size={16} />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleExportPDF}
            className="flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded py-2 px-3 bg-ink text-white font-medium text-sm hover:bg-blue-900 transition-colors cursor-pointer disabled:opacity-50 sm:px-4"
          >
            <Download size={16} />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
        <div className="bg-white p-4 sm:p-5 rounded border border-line flex min-w-0 flex-col gap-2 hover:shadow transition-shadow">
          <span className="text-muted text-[13px] font-medium uppercase tracking-wider">Omzet Terverifikasi</span>
          <span className="text-2xl sm:text-3xl font-bold whitespace-nowrap text-ink">{loading ? 'Memuat…' : `Rp ${stats.totalRevenue.toLocaleString('id-ID')}`}</span>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded border border-line flex min-w-0 flex-col gap-2 hover:shadow transition-shadow">
          <span className="text-muted text-[13px] font-medium uppercase tracking-wider">Total Pesanan</span>
          <span className="text-2xl sm:text-3xl font-bold whitespace-nowrap text-ink">{stats.totalOrders}</span>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded border border-line flex min-w-0 flex-col gap-2 hover:shadow transition-shadow">
          <span className="text-muted text-[13px] font-medium uppercase tracking-wider">Pesanan Selesai</span>
          <span className="text-2xl sm:text-3xl font-bold whitespace-nowrap text-success">{stats.completedOrders}</span>
        </div>
        <div className="bg-white p-4 sm:p-5 rounded border border-line flex min-w-0 flex-col gap-2 hover:shadow transition-shadow">
          <span className="text-muted text-[13px] font-medium uppercase tracking-wider">Dibatalkan</span>
          <span className="text-2xl sm:text-3xl font-bold whitespace-nowrap text-danger">{stats.cancelledOrders}</span>
        </div>
      </div>

      <section aria-label="Rincian laporan" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-card border border-line bg-surface p-4 sm:p-5 min-w-0">
          <span className="text-[13px] font-medium uppercase tracking-wide text-muted">Refund Terkirim</span>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-ink whitespace-nowrap">Rp {(stats.refundTotal ?? 0).toLocaleString("id-ID")}</p>
          <p className="text-sm text-muted">Refund berstatus terkirim pada periode ini.</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4 sm:p-5 min-w-0">
          <span className="text-[13px] font-medium uppercase tracking-wide text-muted">Mitra Aktif Sekarang</span>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-ink whitespace-nowrap">{stats.activeMitraCount ?? 0}</p>
          <p className="text-sm text-muted">Mitra terverifikasi yang sedang tersedia.</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4 sm:p-5 min-w-0">
          <span className="text-[13px] font-medium uppercase tracking-wide text-muted">Rata-rata Verifikasi Pembayaran</span>
          <p className="mt-1 text-xl sm:text-2xl font-bold text-ink whitespace-nowrap">{stats.avgVerifyMinutes == null ? "Belum ada data" : `${stats.avgVerifyMinutes} menit`}</p>
          <p className="text-sm text-muted">Dari bukti diunggah sampai pembayaran terverifikasi.</p>
        </div>
        <div className="rounded-card border border-line bg-surface p-4 sm:p-5 min-w-0">
          <span className="text-[13px] font-medium uppercase tracking-wide text-muted">Pesanan per Status</span>
          <ul className="mt-1 text-base text-ink">
            {Object.entries(stats.ordersByStatus ?? {}).length === 0 ? (
              <li className="text-muted">Belum ada pesanan pada periode ini.</li>
            ) : Object.entries(stats.ordersByStatus ?? {}).map(([status, count]) => (
              <li key={status}>{orderStatusLabel(status)}: {count}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* Grafik tren */}
      <div className="flex-1 bg-white border border-line rounded flex flex-col p-4 sm:p-6 min-h-[400px]">
        <div className="flex items-center justify-between mb-6 border-b border-line pb-4">
          <h2 className="font-bold text-xl text-ink">Tren Omzet dan Pesanan ({getPeriodLabel()})</h2>
        </div>

        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-brand mb-2" />
            <span className="text-muted text-sm">Memuat laporan</span>
          </div>
        ) : chartData.length === 0 || chartData.every((d) => d.pesanan === 0 && d.pendapatan === 0) ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center">
            <BarChart2 size={48} className="text-line mb-4" />
            <p className="text-muted text-sm">Tidak ada pesanan atau pembayaran terverifikasi pada periode ini. Coba periode lain.</p>
          </div>
        ) : (
          <div className="w-full" style={{ height: 340 }}>
            <LaporanChart chartData={chartData} />
          </div>
        )}
      </div>
    </div>
  );
}


