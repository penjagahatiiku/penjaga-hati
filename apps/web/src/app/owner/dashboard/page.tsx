import { createAdminClient } from "@/utils/supabase/admin";
import { getOwnerFinanceTotals } from "@/utils/server/ownerFinance";
import { redirect } from "next/navigation";
import { requireOwner } from "@/utils/auth/admin";
import Link from "next/link";
import { 
  TrendingUp, 
  Users as UsersIcon, 
  ShoppingBag, 
  Briefcase, 
  CreditCard, 
  ArrowUpRight,
  ShieldCheck,
  Clock,
  CheckCircle2,
  XCircle,
  Percent
} from "lucide-react";
import DashboardChartsClient from "./DashboardChartsClient";
import { distributeOrderStatuses } from "./orderDistribution";
import { ErrorState } from "@/components/ui/States";
import { PaymentStatusBadge } from "@/components/ui/StatusBadge";
import { buttonClass } from "@/components/ui/Button";

// Grafik dan tanggal dashboard dihitung dalam WIB, bukan zona server
// (UTC di Cloudflare) yang menggeser omzet tengah malam ke hari lain
// (audit UI 31 Des 2026 D-Tinggi).
const WIB = "Asia/Jakarta";

function wibParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: WIB, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { year: get("year"), month: get("month"), day: get("day") };
}

function dateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function wibDateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const { year, month, day } = wibParts(date);
  return dateKey(year, month, day);
}

function shiftDateKey(key: string, deltaDays: number): string {
  const [year, month, day] = key.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + deltaDays, 12));
  return dateKey(shifted.getUTCFullYear(), shifted.getUTCMonth() + 1, shifted.getUTCDate());
}

function dateKeyLabel(key: string): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).toLocaleDateString("id-ID", {
    day: "numeric", month: "short", timeZone: "UTC",
  });
}

// Query tanpa limit diam-diam terpotong di batas baris PostgREST dan
// total jadi salah; ambil per halaman sampai habis.
async function fetchAllRows<T>(
  makeQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
): Promise<{ rows: T[]; error: unknown }> {
  const PAGE_SIZE = 1000;
  const rows: T[] = [];
  for (let page = 0; page < 100; page += 1) {
    const { data, error } = await makeQuery(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (error) return { rows, error };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return { rows, error: null };
  }
  return { rows, error: new Error("Data melebihi batas halaman dashboard") };
}

export const revalidate = 0; // Disable caching to fetch real-time dashboard data

export default async function OwnerDashboardPage() {
  const auth = await requireOwner();
  if ("error" in auth) redirect(auth.error === "Unauthorized" ? "/user/dashboard" : "/auth/login");

  const adminClient = createAdminClient();

  // Komisi snapshot + refund processed dari helper satu sumber.
  const { totalCommissions, totalRefundsProcessed } = await getOwnerFinanceTotals(adminClient);

  // 2. Ambil semua data dashboard terpaginasi; error tidak disamarkan
  // jadi angka nol/kosong.
  type PaymentAggRow = { amount: number | string | null; status: string | null; created_at: string | null };
  const paymentsResult = await fetchAllRows<PaymentAggRow>((from, to) =>
    adminClient.from("payments").select("amount, status, created_at").range(from, to),
  );
  const withdrawalsResult = await fetchAllRows<{ amount: number | string | null; status: string | null }>((from, to) =>
    adminClient.from("mitra_withdrawals").select("amount, status").range(from, to),
  );
  const usersResult = await fetchAllRows<{ role: string | null }>((from, to) =>
    adminClient.from("users").select("role").range(from, to),
  );
  const ordersResult = await fetchAllRows<{ status: string | null }>((from, to) =>
    adminClient.from("orders").select("status").range(from, to),
  );
  const { count: activeMitras, error: activeMitrasError } = await adminClient
    .from("mitras")
    .select("*", { count: 'exact', head: true })
    .eq("is_verified", true);
  const { count: pendingMitras, error: pendingMitrasError } = await adminClient
    .from("mitras")
    .select("*", { count: 'exact', head: true })
    .eq("is_verified", false);
  const { data: recentPaymentRows, error: recentPaymentsError } = await adminClient
    .from("payments")
    .select("id, amount, status, created_at, method, orders ( users:user_id (full_name) )")
    .order("created_at", { ascending: false })
    .limit(5);

  const loadError =
    paymentsResult.error || withdrawalsResult.error || usersResult.error ||
    ordersResult.error || activeMitrasError || pendingMitrasError || recentPaymentsError;
  if (loadError) {
    console.error("Gagal mengambil data dashboard owner:", loadError);
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-3xl font-extrabold text-ink tracking-tight">Ikhtisar</h1>
        </div>
        <ErrorState
          title="Data ikhtisar gagal dimuat"
          description="Sebagian data dashboard tidak bisa diambil dari server, jadi angka di halaman ini belum tentu nol. Muat ulang halaman sebelum mengambil keputusan keuangan atau verifikasi."
          action={
            <a href="/owner/dashboard" className={buttonClass("secondary")}>
              Muat Ulang
            </a>
          }
        />
      </div>
    );
  }

  const verifiedPayments = paymentsResult.rows.filter((p) => p.status === 'verified');
  const totalRevenue = verifiedPayments.reduce((acc, p) => acc + Number(p.amount), 0);

  // --- AGGREGATION LOGIC FOR CHARTS (WIB) ---
  const todayParts = wibParts(new Date());
  const todayKey = dateKey(todayParts.year, todayParts.month, todayParts.day);
  const paymentDayKey = (p: PaymentAggRow) => wibDateKey(p.created_at);

  // A. Daily Data (Last 7 Days, WIB)
  const dailyData = Array.from({ length: 7 }).map((_, i) => {
    const key = shiftDateKey(todayKey, -(6 - i));
    const amount = verifiedPayments
      .filter((p) => paymentDayKey(p) === key)
      .reduce((sum, p) => sum + Number(p.amount), 0);
    return { label: dateKeyLabel(key), amount };
  });

  // B. Weekly Data (Last 4 Weeks, WIB): ember 7 hari berakhir hari ini.
  const weeklyData = Array.from({ length: 4 }).map((_, i) => {
    const endKey = shiftDateKey(todayKey, -(3 - i) * 7);
    const startKey = shiftDateKey(endKey, -6);
    const label = i === 3 ? "Minggu Ini" : `${3 - i} Mgg Lalu`;
    const amount = verifiedPayments
      .filter((p) => {
        const key = paymentDayKey(p);
        return key !== null && key >= startKey && key <= endKey;
      })
      .reduce((sum, p) => sum + Number(p.amount), 0);
    return { label, amount };
  });

  // C. Monthly Data (Last 6 Months, WIB)
  const monthlyData = Array.from({ length: 6 }).map((_, i) => {
    const monthDate = new Date(Date.UTC(todayParts.year, todayParts.month - 1 - (5 - i), 15, 12));
    const year = monthDate.getUTCFullYear();
    const month = monthDate.getUTCMonth() + 1;
    const label = monthDate.toLocaleDateString("id-ID", { month: 'short', year: '2-digit', timeZone: "UTC" });
    const amount = verifiedPayments
      .filter((p) => {
        const key = paymentDayKey(p);
        return key !== null && key.startsWith(`${year}-${String(month).padStart(2, "0")}-`);
      })
      .reduce((sum, p) => sum + Number(p.amount), 0);
    return { label, amount };
  });

  const pendingWithdrawals = withdrawalsResult.rows.filter((w) => w.status === 'pending');
  const totalPendingWithdrawalsAmount = pendingWithdrawals.reduce((acc, w) => acc + Number(w.amount), 0);

  // Net Profit: komisi snapshot dikurangi refund yang sudah dieksekusi.
  const netProfit = totalCommissions - totalRefundsProcessed;

  // Total pengguna semua peran (customer, mitra, admin, owner,
  // keuangan), bukan hanya role 'user' — labelnya "Total Pengguna".
  const userRoles = usersResult.rows;
  const totalUsers = userRoles.length;
  const customerCount = userRoles.filter((u) => u.role === 'user').length;
  const mitraUserCount = userRoles.filter((u) => u.role === 'mitra').length;
  const staffCount = totalUsers - customerCount - mitraUserCount;

  const distribution = distributeOrderStatuses(ordersResult.rows);
  const totalOrders = distribution.total;
  const completedOrders = distribution.completed;
  const activeOrders = distribution.active;
  const pendingOrders = distribution.pending;
  const cancelledOrders = distribution.cancelled;
  const disputedOrders = distribution.disputed;
  const otherOrders = distribution.other;

  // Rasio sukses hanya dari pesanan yang sudah berakhir; tanpa pesanan
  // berakhir tampil "belum ada data", bukan 100% (audit D-Tinggi).
  const finishedOrders = completedOrders + cancelledOrders;
  const successRate = finishedOrders > 0 ? Math.round((completedOrders / finishedOrders) * 100) : null;

  type RecentPaymentRow = {
    id: string; amount: number | null; status: string | null;
    created_at: string | null; method: string | null;
    orders: { users: { full_name: string | null } | { full_name: string | null }[] | null }
      | { users: { full_name: string | null } | { full_name: string | null }[] | null }[] | null;
  };
  const recentPayments = ((recentPaymentRows ?? []) as unknown as RecentPaymentRow[]).map((p) => {
    const order = Array.isArray(p.orders) ? p.orders[0] : p.orders;
    const payer = Array.isArray(order?.users) ? order.users[0] : order?.users;
    return { ...p, payerName: payer?.full_name || 'Pelanggan' };
  });

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(val);
  };

  const statsCards = [
    {
      title: "Omzet",
      value: formatCurrency(totalRevenue),
      desc: "Definisi: pembayaran customer yang sudah terverifikasi, sebelum refund dan sebelum hak mitra",
      icon: TrendingUp,
      color: "bg-brand",
      textColor: "text-white"
    },
    {
      title: "Komisi Penjaga Hati",
      value: formatCurrency(totalCommissions),
      desc: "Tercatat per pesanan saat pembayaran terverifikasi, tidak berubah saat pengaturan berubah",
      icon: Percent,
      color: "bg-brand-deep",
      textColor: "text-white"
    },
    {
      title: "Komisi Bersih",
      value: formatCurrency(netProfit),
      desc: "Komisi dikurangi refund yang sudah terkirim",
      icon: CreditCard,
      color: netProfit >= 0 ? "bg-surface border border-line" : "bg-danger-soft border border-danger",
      textColor: netProfit >= 0 ? "text-ink" : "text-danger"
    },
    {
      title: "Payout Menunggu Keputusan",
      value: formatCurrency(totalPendingWithdrawalsAmount),
      desc: `${pendingWithdrawals.length} pengajuan penarikan dana`,
      icon: Clock,
      color: "bg-warning-soft border border-warning",
      textColor: "text-warning"
    }
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-ink tracking-tight">Ikhtisar</h1>
          <p className="text-muted text-sm mt-1">Antrean keputusan lebih dulu, lalu omzet dan rasio dengan definisi tertulis.</p>
        </div>
        <div className="flex items-center gap-3">
          <Link 
            href="/owner/keuangan"
            className="flex min-h-[52px] items-center gap-2 rounded-full bg-brand px-6 py-3 text-base font-bold text-white transition-colors hover:bg-brand-strong"
          >
            Buka Keuangan dan Payout <ArrowUpRight size={16} />
          </Link>
        </div>
      </div>

      {/* Antrean keputusan owner */}
      <section aria-label="Antrean keputusan" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Antrean Keputusan</h2>
        <ul className="mt-3 grid grid-cols-1 gap-2 text-base md:grid-cols-3">
          <li>
            <Link href="/owner/keuangan" className="tile-press flex min-h-[56px] items-center rounded-tile bg-warning-soft px-4 py-2 font-bold text-warning">
              Payout menunggu keputusan: {pendingWithdrawals.length} pengajuan, {formatCurrency(totalPendingWithdrawalsAmount)}
            </Link>
          </li>
          <li>
            <Link href="/owner/mitra" className="tile-press flex min-h-[56px] items-center rounded-tile bg-brand-tint px-4 py-2 font-bold text-brand-strong">
              Mitra menunggu verifikasi: {pendingMitras || 0}
            </Link>
          </li>
          <li>
            <Link href="/owner/pesanan" className="tile-press flex min-h-[56px] items-center rounded-tile bg-brand-tint px-4 py-2 font-bold text-brand-strong">
              Pesanan menunggu pembayaran atau mitra: {pendingOrders}
            </Link>
          </li>
        </ul>
        <p className="mt-3 text-base text-muted">
          {successRate === null
            ? "Rasio sukses belum ada datanya: belum ada pesanan yang selesai atau batal/ditolak."
            : `Rasio sukses ${successRate}% berarti ${completedOrders} pesanan selesai dari ${finishedOrders} pesanan yang sudah berakhir (selesai atau batal/ditolak); pesanan berjalan dan sengketa tidak dihitung.`}
          {" "}Omzet adalah pembayaran pelanggan yang sudah terverifikasi, sebelum refund dan sebelum hak mitra. Grafik dihitung per hari WIB.
        </p>
      </section>

      {/* Kartu angka utama */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
        {statsCards.map((card, idx) => (
          <div 
            key={idx}
            className={`flex min-h-[160px] flex-col justify-between rounded-hero p-5 sm:p-6 ${card.color} ${card.textColor} ${["lg:col-span-3", "lg:col-span-3", "lg:col-span-2", "lg:col-span-4"][idx]}`}
          >

            <div className="flex items-center justify-between">
              <span className="text-sm font-extrabold uppercase tracking-wider">{card.title}</span>
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-tile ${card.textColor === "text-white" ? "bg-brand-strong text-white" : "bg-brand-soft text-brand-strong"}`}>
                <card.icon size={20} />
              </div>
            </div>
            
            <div className="flex flex-col mt-4">
              <span className="break-words text-2xl font-extrabold lg:text-[32px] lg:leading-tight">{card.value}</span>
              <span className={`mt-1 text-sm font-medium ${card.textColor === "text-white" ? "text-white/85" : "text-muted"}`}>{card.desc}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Secondary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        {[
          { label: "Total Pengguna", value: totalUsers, icon: UsersIcon, sub: `${customerCount} pelanggan, ${mitraUserCount} mitra, ${staffCount} staf` },
          { label: "Mitra Terverifikasi", value: activeMitras || 0, icon: Briefcase, sub: `${pendingMitras || 0} belum terverifikasi`, link: "/owner/mitra" },
          { label: "Total Pesanan", value: totalOrders, icon: ShoppingBag, sub: `${activeOrders} aktif berjalan`, link: "/owner/pesanan" },
          { label: "Rasio Sukses", value: successRate === null ? "Belum ada data" : `${successRate}%`, icon: ShieldCheck, sub: `${completedOrders} selesai, ${cancelledOrders} batal/ditolak` }
        ].map((item, i) => (
          <div key={i} className="bg-surface rounded-hero p-5 border border-line  flex flex-col justify-between min-h-[110px]">
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="text-[13px] font-bold text-muted uppercase tracking-wider">{item.label}</span>
                <span className="text-2xl font-extrabold text-ink mt-1">{item.value}</span>
              </div>
              <div className="flex h-11 w-11 items-center justify-center rounded-tile bg-brand-soft text-brand-strong">
                <item.icon size={16} />
              </div>
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-line">
              <span className="text-[13px] text-muted font-medium truncate">{item.sub}</span>
              {item.link && (
                <Link href={item.link} className="min-h-[44px] text-[13px] font-bold text-brand-strong hover:underline flex items-center gap-0.5">
                  Detail →
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Main Content Grid: Chart/Breakdowns & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Cols: Orders & Operations */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          {/* Transaction Trend Graph */}
          <DashboardChartsClient 
            dailyData={dailyData} 
            weeklyData={weeklyData} 
            monthlyData={monthlyData} 
          />

          {/* Order Status distribution */}
          <div className="bg-surface rounded-card p-5 sm:p-6 border border-line flex flex-col gap-6 min-w-0">
            <div>
              <h3 className="font-extrabold text-ink text-lg">Distribusi Status Pesanan</h3>
              <p className="text-muted text-sm mt-0.5">Ringkasan kondisi seluruh transaksi yang berjalan dalam platform.</p>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
              {[
                { status: "Menunggu Pembayaran / Mitra", count: pendingOrders, color: "bg-warning", icon: Clock },
                { status: "Pesanan Aktif (Berjalan)", count: activeOrders, color: "bg-success", icon: ShieldCheck },
                { status: "Selesai", count: completedOrders, color: "bg-brand-deep", icon: CheckCircle2 },
                { status: "Dalam Sengketa", count: disputedOrders, color: "bg-danger", icon: XCircle },
                { status: "Dibatalkan / Ditolak", count: cancelledOrders, color: "bg-muted", icon: XCircle }
              ].map((item, idx) => (
                <div key={idx} className="bg-page rounded-card p-4 flex flex-col gap-2">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${item.color}`} />
                    <span className="text-[13px] font-extrabold uppercase text-muted tracking-wider truncate block w-full">{item.status}</span>
                  </div>
                  <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-2xl font-extrabold text-ink">{item.count}</span>
                    <span className="text-sm text-muted">pesanan</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Overview Graph helper */}
            <div className="mt-2 flex flex-col gap-2">
              <span className="text-[13px] font-bold text-muted uppercase tracking-wider">Rasio Pesanan Selesai</span>
              <div className="w-full h-3 rounded-full bg-page flex overflow-hidden">
                {totalOrders > 0 ? (
                  <>
                    <div style={{ width: `${(pendingOrders / totalOrders) * 100}%` }} className="bg-warning h-full" title="Menunggu" />
                    <div style={{ width: `${(activeOrders / totalOrders) * 100}%` }} className="bg-success h-full" title="Aktif" />
                    <div style={{ width: `${(completedOrders / totalOrders) * 100}%` }} className="bg-brand-deep h-full" title="Selesai" />
                    <div style={{ width: `${(disputedOrders / totalOrders) * 100}%` }} className="bg-danger h-full" title="Sengketa" />
                    <div style={{ width: `${(cancelledOrders / totalOrders) * 100}%` }} className="bg-muted h-full" title="Batal" />
                    <div style={{ width: `${(otherOrders / totalOrders) * 100}%` }} className="bg-muted h-full" title="Status lainnya" />
                  </>
                ) : (
                  <div className="w-full bg-page h-full" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-muted">
                  <div className="w-2.5 h-2.5 rounded-control bg-warning" /> Menunggu ({totalOrders > 0 ? Math.round((pendingOrders/totalOrders)*100) : 0}%)
                </div>
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-muted">
                  <div className="w-2.5 h-2.5 rounded-control bg-success" /> Aktif ({totalOrders > 0 ? Math.round((activeOrders/totalOrders)*100) : 0}%)
                </div>
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-muted">
                  <div className="w-2.5 h-2.5 rounded-control bg-brand-deep" /> Selesai ({totalOrders > 0 ? Math.round((completedOrders/totalOrders)*100) : 0}%)
                </div>
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-muted">
                  <div className="w-2.5 h-2.5 rounded-control bg-danger" /> Sengketa ({totalOrders > 0 ? Math.round((disputedOrders/totalOrders)*100) : 0}%)
                </div>
                <div className="flex items-center gap-1.5 text-[13px] font-bold text-muted">
                  <div className="w-2.5 h-2.5 rounded-control bg-muted" /> Batal ({totalOrders > 0 ? Math.round((cancelledOrders/totalOrders)*100) : 0}%)
                </div>
                {otherOrders > 0 && (
                  <div className="flex items-center gap-1.5 text-[13px] font-bold text-muted">
                    <div className="w-2.5 h-2.5 rounded-control bg-muted" /> Status lainnya ({otherOrders} pesanan, perlu diperiksa)
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right 1 Col: Recent Payments */}
        <div className="bg-surface rounded-card p-5 sm:p-6 border border-line flex flex-col gap-6 min-w-0">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-extrabold text-ink text-lg">Histori Pembayaran</h3>
              <p className="text-muted text-sm mt-0.5">Pembayaran pelanggan terbaru (tanggal WIB).</p>
            </div>
            <Link href="/owner/keuangan" className="min-h-[44px] inline-flex items-center text-sm font-bold text-brand-strong hover:underline">
              Semua →
            </Link>
          </div>

          <div className="flex flex-col gap-4">
            {recentPayments && recentPayments.length > 0 ? (
              recentPayments.map((p, idx) => (
                <div key={idx} className="flex items-center justify-between gap-3 p-3 rounded-tile bg-surface border border-line hover:bg-brand-tint transition-colors">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-tile flex items-center justify-center text-sm font-bold ${
                      p.status === 'verified' 
                        ? 'bg-success-soft text-brand-strong' 
                        : p.status === 'pending'
                        ? 'bg-warning-soft text-warning'
                        : 'bg-danger-soft text-danger'
                    }`}>
                      {p.method?.substring(0,2)?.toUpperCase() || 'TR'}
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-bold text-sm text-ink truncate">
                        {p.payerName}
                      </span>
                      <span className="text-[13px] text-muted font-medium">
                        {p.created_at ? new Date(p.created_at).toLocaleDateString("id-ID", { day: 'numeric', month: 'short', timeZone: WIB }) : '-'}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="font-extrabold text-sm text-ink">{formatCurrency(Number(p.amount))}</span>
                    <span className="mt-1">
                      <PaymentStatusBadge status={p.status === 'completed' ? 'verified' : p.status} />
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-6 text-muted text-sm">Belum ada pembayaran tercatat.</div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
