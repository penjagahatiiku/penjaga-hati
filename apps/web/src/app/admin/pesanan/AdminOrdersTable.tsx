"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { adminPost } from "@/utils/admin/api";
import { 
  Search, 
  Eye, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Calendar, 
  User, 
  Phone, 
  Hospital as HospitalIcon, 
  Package as PackageIcon, 
  CreditCard,
  X,
  ArrowUpRight
} from "lucide-react";
import AdminOrderActionButtons from "./AdminOrderActionButtons";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/StatusBadge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/States";
import { formatRupiah, formatTanggalJamWib } from "@/lib/format";

export type AdminOrderPayment = { id?: string; status?: string | null; amount?: number | null; proof_of_transfer_url?: string | null; method?: string | null; created_at?: string | null; verified_at?: string | null };
export type AdminOrderRow = {
  id: string;
  order_number?: string | null;
  status: string;
  mitra_id?: string | null;
  patient_name?: string | null;
  patient_age?: number | null;
  patient_condition?: string | null;
  created_at?: string | null;
  total_amount?: number | null;
  users?: { full_name?: string | null; email?: string | null; phone?: string | null } | null;
  mitras?: { id?: string; users?: { full_name?: string | null; phone?: string | null } | null } | null;
  hospitals?: { name?: string | null; address?: string | null } | null;
  service_packages?: { name?: string | null; base_price?: number | null } | null;
  payments?: AdminOrderPayment | AdminOrderPayment[] | null;
};
export type DispatchMitra = { id: string; dispatch?: { availableToday?: boolean | null; startTime?: string | null; endTime?: string | null; activeLoad?: number } | null; [key: string]: unknown };

interface AdminOrdersTableProps {
  initialOrders: AdminOrderRow[];
  availableMitras: DispatchMitra[];
  slaMinutes?: number;
}

export default function AdminOrdersTable({
  initialOrders,
  availableMitras,
  slaMinutes = 30,
}: AdminOrdersTableProps) {
  const [orders, setOrders] = useState(initialOrders);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRow | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!selectedOrder) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSelectedOrder(null); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selectedOrder]);
  // Ikut segar: props baru dari auto-refresh server menggantikan state
  // lokal (sebelumnya useState(initialOrders) membekukan tabel).
  useEffect(() => {
    setOrders(initialOrders);
    setSelectedOrder((prev) => (prev ? initialOrders.find((o) => o.id === prev.id) ?? null : prev));
  }, [initialOrders]);
  // Tick semenit agar umur/SLA menunggu tidak basi saat halaman terbuka.
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Badge status satu kamus bersama (PR-21/27), label tidak mentah.
  const getStatusBadge = (status: string) => <OrderStatusBadge status={status} />;
  const getPaymentBadge = (paymentsData: AdminOrderPayment | AdminOrderPayment[] | null | undefined) => {
    const payment = paymentsData ? (Array.isArray(paymentsData) ? paymentsData[0] : paymentsData) : null;
    if (!payment) return <PaymentStatusBadge status={null} />;
    const normalized = payment.status === "completed" ? "verified" : payment.status;
    return <PaymentStatusBadge status={normalized} />;
  };

  // Format IDR Currency
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(val);
  };

  // SLA segmen tanpa mitra dihitung sejak pembayaran terverifikasi
  // (bukan sejak pesanan dibuat); tick 30 detik agar tidak basi.
  const slaInfo = (order: AdminOrderRow) => {
    const payment = Array.isArray(order.payments) ? order.payments[0] : order.payments;
    const since = payment?.verified_at;
    if (!since) return null;
    const ageMin = (nowMs - new Date(since).getTime()) / 60000;
    if (ageMin < 0) return null;
    const remain = Math.round(slaMinutes - ageMin);
    return { ageMin: Math.round(ageMin), remain, overdue: remain < 0 };
  };
  const slaBadge = (order: AdminOrderRow) => {
    if (order.status !== "waiting_mitra") return null;
    const s = slaInfo(order);
    if (!s) return null;
    return s.overdue ? (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-control text-[13px] font-semibold bg-danger text-white" title={`SLA ${slaMinutes} menit terlewati ${Math.abs(s.remain)} mnt`}>
        <Clock size={12} /> Lewat SLA {Math.abs(s.remain)} mnt
      </span>
    ) : (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-control text-[13px] font-medium ${s.remain <= Math.max(5, Math.floor(slaMinutes / 3)) ? "bg-warning-soft text-warning border border-warning" : "bg-success-soft text-success border border-line"}`} title={`Batas penugasan mitra: ${slaMinutes} menit sejak pembayaran terverifikasi`}>
        <Clock size={12} /> Sisa SLA {s.remain} mnt
      </span>
    );
  };

  const paymentVerified = (order: AdminOrderRow) => {
    const pay = Array.isArray(order.payments) ? order.payments[0] : order.payments;
    return pay?.status === "verified" || pay?.status === "completed";
  };
  const handleAssigned = (order: AdminOrderRow) => (mitraId: string) => {
    const assigned = availableMitras.find((m) => m.id === mitraId);
    setOrders((prev) => prev.map((o) => o.id === order.id
      ? { ...o, mitra_id: mitraId, mitras: { id: mitraId, users: assigned?.users ?? null } } : o));
  };
  const handleStatusUpdate = (order: AdminOrderRow) => (newStatus: string) => {
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: newStatus } : o)));
  };

  // Urutan dispatch: tersedia hari ini dulu, lalu beban aktif terendah.
  const sortedMitras = [...availableMitras].sort((a, b) => {
    const av = (m: DispatchMitra) => (m.dispatch?.availableToday === true ? 0 : m.dispatch?.availableToday === false ? 2 : 1);
    const d = av(a) - av(b);
    if (d !== 0) return d;
    return (a.dispatch?.activeLoad ?? 0) - (b.dispatch?.activeLoad ?? 0);
  });

  // Satu predikat per tab: filter, penghitung tab, dan kartu statistik
  // membaca definisi yang sama dari data sebenarnya. verifying_payment
  // termasuk menunggu (sebelumnya tidak terhitung di mana pun).
  const TAB_PREDICATE: Record<string, (o: AdminOrderRow) => boolean> = {
    all: () => true,
    pending: (o) => ["pending_payment", "verifying_payment", "waiting_mitra"].includes(o.status),
    unassigned: (o) => o.status === "waiting_mitra" && !o.mitra_id,
    active: (o) => ["accepted", "in_transit", "arrived", "in_progress", "service_done"].includes(o.status),
    completed: (o) => o.status === "completed",
    cancelled: (o) => o.status === "cancelled",
  };
  const tabCount = (value: string) => orders.filter(TAB_PREDICATE[value]).length;
  const stats = {
    active: tabCount("active"),
    completed: tabCount("completed"),
    pending: tabCount("pending"),
    cancelled: tabCount("cancelled"),
  };

  // Filters application
  const filteredOrders = orders.filter((o) => {
    // Tanggal dibuat dalam hari WIB, bukan tanggal UTC mentah.
    const createdWibDate = o.created_at
      ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date(o.created_at))
      : "";
    const matchesDate = !dateFilter || createdWibDate === dateFilter;
    if (!matchesDate) return false;
    const matchesSearch =
      (o.order_number ?? "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.users?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.hospitals?.name?.toLowerCase().includes(searchTerm.toLowerCase());

    return matchesSearch && (TAB_PREDICATE[statusFilter]?.(o) ?? true);
  });

  const PAGE_SIZE = 10;
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount);
  const pageOrders = filteredOrders.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="flex flex-col gap-6">
      {/* Stats Summary for Orders */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Menunggu / Butuh Mitra", value: stats.pending, icon: Clock, color: "text-warning bg-warning-soft border-line" },
          { label: "Sedang Berlangsung", value: stats.active, icon: Calendar, color: "text-brand-strong bg-brand-soft border-line" },
          { label: "Selesai", value: stats.completed, icon: CheckCircle2, color: "text-success bg-success-soft border-line" },
          { label: "Dibatalkan", value: stats.cancelled, icon: XCircle, color: "text-danger bg-danger-soft border-line" },
        ].map((item, idx) => (
          <div key={idx} className="bg-surface p-4 rounded-card border border-line  flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-[13px] font-medium text-muted uppercase tracking-wider">{item.label}</span>
              <span className="text-2xl font-bold text-ink mt-1">{item.value}</span>
            </div>
            <div className={`w-10 h-10 rounded-control flex items-center justify-center border ${item.color}`}>
              <item.icon size={20} />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar / Search & Filter */}
      <div className="bg-surface rounded-control p-4 border border-line flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
        {/* Search */}
        <div className="flex min-w-0 w-full items-center gap-2 sm:w-auto sm:flex-1 sm:basis-64 bg-surface border border-line rounded-control px-3 py-2 focus-within:border-brand focus-within:ring-1 focus-within:ring-brand transition-colors">
          <Search size={16} className="text-muted shrink-0" />
          <input
            type="text"
            placeholder="Cari pesanan, pasien, atau RS"
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
            aria-label="Cari nomor pesanan, nama customer, pasien, atau rumah sakit" className="min-h-[44px] min-w-0 flex-1 bg-transparent outline-none text-base text-ink placeholder:text-muted"
          />
        </div>

        <label className="flex w-full flex-col gap-1 text-sm font-semibold text-ink sm:w-auto sm:flex-row sm:items-center sm:gap-2">
          Tanggal dibuat
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
            className="min-h-[44px] w-full rounded-control border border-line bg-surface px-3 text-base text-ink sm:w-auto"
          />
        </label>
        {/* Filter status */}
        <div className="grid w-full grid-cols-3 gap-1 rounded-control border border-line bg-line p-1 xl:flex xl:w-auto xl:items-center" role="group" aria-label="Filter status pesanan">
          {[
            { label: "Semua", value: "all" },
            { label: "Menunggu", value: "pending" },
            { label: "Tanpa Mitra", value: "unassigned" },
            { label: "Berlangsung", value: "active" },
            { label: "Selesai", value: "completed" },
            { label: "Batal", value: "cancelled" }
          ].map((item) => ({ ...item, label: `${item.label} (${tabCount(item.value)})` })).map((item) => (
            <button
              key={item.value}
              onClick={() => { setStatusFilter(item.value); setPage(1); }}
              aria-pressed={statusFilter === item.value}
              className={`min-h-[44px] w-full whitespace-nowrap px-1 py-1.5 rounded-full text-[13px] sm:px-3 sm:text-sm font-medium transition-colors cursor-pointer xl:w-auto ${
                statusFilter === item.value
                  ? "bg-brand text-white"
                  : "text-muted hover:text-ink border border-transparent"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table Container */}
      {/* Kartu HP: daftar tidak meluber horizontal (Bagian 5.3) */}
      <div className="flex flex-col gap-3 md:hidden">
        {pageOrders.length === 0 ? (
          <EmptyState title="Tidak ada pesanan yang cocok" description="Ubah pencarian, status, atau tanggal." />
        ) : pageOrders.map((order) => (
          <article key={order.id} className="rounded-card border border-line bg-surface p-4">
            <h3 className="whitespace-nowrap text-base font-bold text-ink">{order.order_number ?? `#${order.id.slice(0, 8).toUpperCase()}`}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {getStatusBadge(order.status)}
              {slaBadge(order)}
              {getPaymentBadge(order.payments)}
            </div>
            <p className="mt-2 text-base text-muted">
              {order.users?.full_name ?? "Customer"} · Pasien {order.patient_name ?? "-"} · {order.hospitals?.name ?? "Rumah sakit belum tercatat"}
            </p>
            <p className="mt-1 text-base text-muted">
              Mitra: {order.mitras?.users?.full_name ?? "belum ditugaskan"} · {formatTanggalJamWib(order.created_at)} · {formatRupiah(order.total_amount)}
            </p>
            <div className="mt-3 grid grid-cols-1 gap-2">
              <Link href={`/admin/pesanan/${order.id}`} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft">
                Lihat Detail Pesanan
              </Link>
              <AdminOrderActionButtons
                orderId={order.id}
                status={order.status}
                currentMitraId={order.mitra_id ?? null}
                availableMitras={sortedMitras}
                paymentVerified={paymentVerified(order)}
                hospital={(order as unknown as { hospitals?: { latitude?: number | null; longitude?: number | null } | null }).hospitals ?? null}
                onAssigned={handleAssigned(order)}
                onStatusUpdate={handleStatusUpdate(order)}
              />
            </div>
          </article>
        ))}
      </div>

      <div className="hidden overflow-hidden rounded-card border border-line bg-surface md:block">
        <div className="table-scroll">
          <table className="w-full min-w-[880px] table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-page text-[13px] font-medium uppercase tracking-wider text-muted">
                <th scope="col" className="w-[13%] px-3 py-3">Nomor Pesanan</th>
                <th scope="col" className="w-[19%] px-3 py-3">Customer dan Pasien</th>
                <th scope="col" className="w-[15%] px-3 py-3">Mitra</th>
                <th scope="col" className="w-[17%] px-3 py-3">Rumah Sakit dan Paket</th>
                <th scope="col" className="w-[15%] px-3 py-3">Status dan Pembayaran</th>
                <th scope="col" className="w-[9%] px-3 py-3">Total Pesanan</th>
                <th scope="col" className="w-[12%] px-3 py-3 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
              {pageOrders.length > 0 ? (
                pageOrders.map((order) => {
                  const user = order.users;
                  const mitra = order.mitras;
                  return (
                    <tr key={order.id} className="hover:bg-page transition-colors group">
                      {/* ID */}
                      <td className="break-words px-3 py-3 font-mono text-ink text-sm hover:underline">
                        <Link href={`/admin/pesanan/${order.id}`}>
                          {order.order_number ?? `#${order.id.slice(0, 8).toUpperCase()}`}
                        </Link>
                      </td>

                      {/* Customer & Patient */}
                      <td className="break-words px-3 py-3">
                        <div className="flex flex-col gap-1">
                          <div className="flex flex-col">
                            <span className="font-medium text-ink text-[13px]">
                              {user?.full_name || "Tanpa Nama"}
                            </span>
                            <span className="text-[13px] text-muted">
                              WA: {user?.phone || "belum diisi"}{user?.email ? ` · ${user.email}` : ""}
                            </span>
                          </div>
                          <div className="text-[13px] text-muted bg-line rounded-control px-1.5 py-0.5 border border-line w-fit mt-1">
                            Pasien: <strong className="font-medium">{order.patient_name}</strong>
                          </div>
                        </div>
                      </td>

                      {/* Mitra */}
                      <td className="break-words px-3 py-3">
                        {mitra ? (
                          <div className="flex flex-col">
                            <span className="font-medium text-ink text-sm">
                              {mitra.users?.full_name}
                            </span>
                            <span className="text-[13px] text-muted mt-0.5">
                              WA: {mitra.users?.phone || "belum diisi"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted italic text-[13px]">Belum ditugaskan</span>
                        )}
                      </td>

                      {/* RS & Package */}
                      <td className="break-words px-3 py-3">
                        <div className="flex flex-col">
                          <span className="font-medium text-ink text-sm">
                            {order.hospitals?.name || "Rumah sakit belum tercatat"}
                          </span>
                          <span className="text-[13px] text-muted mt-0.5">
                            {order.service_packages?.name || "Paket Pendampingan"}
                          </span>
                        </div>
                      </td>

                      {/* Badges */}
                      <td className="break-words px-3 py-3">
                        <div className="flex flex-col gap-1.5 items-start">
                          {getStatusBadge(order.status)}
                          {slaBadge(order)}
                          {getPaymentBadge(order.payments)}
                        </div>
                      </td>

                      {/* Total Biaya */}
                      <td className="break-words px-3 py-3 font-semibold text-ink">
                        {formatCurrency(Number(order.total_amount || (Array.isArray(order.payments) ? order.payments[0]?.amount : order.payments?.amount) || order.service_packages?.base_price || 0))}
                      </td>

                      {/* Actions */}
                      <td className="break-words px-3 py-3">
                        <div className="flex flex-col items-stretch gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              setSelectedOrder(order);
                              void adminPost(`/api/admin/orders/${order.id}/view`);
                            }}
                            className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-full border border-line bg-surface px-3 text-base font-semibold text-ink hover:bg-brand-soft cursor-pointer"
                          >
                            <Eye size={14} /> Detail
                          </button>
                          
                          <AdminOrderActionButtons
                            orderId={order.id}
                            status={order.status}
                            currentMitraId={order.mitra_id ?? null}
                            availableMitras={sortedMitras}
                            paymentVerified={paymentVerified(order)}
                            stacked
                            hospital={(order as unknown as {hospitals?: {latitude?: number|null; longitude?: number|null}|null}).hospitals ?? null}
                            onAssigned={handleAssigned(order)}
                            onStatusUpdate={handleStatusUpdate(order)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-muted text-sm font-semibold">
                    Tidak ada pesanan yang cocok. Ubah pencarian, status, atau tanggal.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <nav aria-label="Halaman daftar pesanan" className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-base text-muted">
          Menampilkan {pageOrders.length} dari {filteredOrders.length} pesanan, halaman {safePage} dari {pageCount}, urut terbaru.
        </p>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>Sebelumnya</Button>
          <Button variant="secondary" disabled={safePage >= pageCount} onClick={() => setPage(safePage + 1)}>Berikutnya</Button>
        </div>
      </nav>

      {/* Modal ringkasan pesanan */}
      {selectedOrder && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" onClick={() => setSelectedOrder(null)}>
          <div role="dialog" aria-modal="true" aria-label="Ringkasan pesanan" className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-card border border-line bg-surface  sm:rounded-card" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="p-5 border-b border-line flex items-center justify-between bg-page">
              <div className="flex flex-col gap-1">
                <span className="text-[13px] font-medium uppercase text-muted tracking-wider">
                  Detail Pesanan
                </span>
                <h3 className="text-lg sm:text-xl font-bold text-ink flex flex-wrap items-center gap-2">
                  Pesanan {selectedOrder.order_number ?? `#${selectedOrder.id.slice(0, 8).toUpperCase()}`}
                  {getStatusBadge(selectedOrder.status)}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Tutup ringkasan pesanan"
                onClick={() => setSelectedOrder(null)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-line text-ink hover:bg-brand-soft cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto custom-scrollbar flex flex-col gap-6 text-sm text-ink">
              {/* Row 1: Patient and Booking user */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-page/50 rounded-card p-5 border border-line">
                {/* Patient Info */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 text-brand-strong font-bold">
                    <User size={16} />
                    <span>Data Pasien</span>
                  </div>
                  <div className="space-y-2 mt-1">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Nama Lengkap</span>
                      <span className="font-bold text-ink mt-0.5">{selectedOrder.patient_name}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Umur Pasien</span>
                      <span className="font-semibold text-ink mt-0.5">{selectedOrder.patient_age || "-"} Tahun</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Kondisi / Keluhan</span>
                      <p className="text-muted mt-0.5 leading-relaxed bg-surface p-2.5 rounded-control border border-line">
                        {selectedOrder.patient_condition || "Tidak ada catatan kondisi khusus."}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Customer Info */}
                <div className="flex flex-col gap-3 border-t md:border-t-0 md:border-l border-line md:pl-6">
                  <div className="flex items-center gap-2 text-ink font-bold">
                    <User size={16} />
                    <span>Customer Pemesan</span>
                  </div>
                  <div className="space-y-2 mt-1">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Nama Pemesan</span>
                      <span className="font-bold text-ink mt-0.5">{selectedOrder.users?.full_name || "Tanpa Nama"}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Email</span>
                      <span className="font-semibold text-muted mt-0.5">{selectedOrder.users?.email || "-"}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">WhatsApp</span>
                      <span className="font-bold text-brand-strong mt-0.5 flex items-center gap-1">
                        <Phone size={10} /> {selectedOrder.users?.phone || "belum diisi"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: Service Packages and Hospitals */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Hospital Info */}
                <div className="flex flex-col gap-2.5 bg-page/20 p-4 rounded-card border border-line">
                  <div className="flex items-center gap-2 text-ink font-bold">
                    <HospitalIcon size={16} className="text-muted" />
                    <span>Lokasi Rumah Sakit</span>
                  </div>
                  <div className="mt-1">
                    <span className="font-bold text-ink block text-sm">{selectedOrder.hospitals?.name || "Luar Rumah Sakit"}</span>
                    <span className="text-[13px] text-muted mt-1 block leading-relaxed">{selectedOrder.hospitals?.address || "Layanan dilakukan mandiri di rumah pasien."}</span>
                  </div>
                </div>

                {/* Package Info */}
                <div className="flex flex-col gap-2.5 bg-page/20 p-4 rounded-card border border-line">
                  <div className="flex items-center gap-2 text-ink font-bold">
                    <PackageIcon size={16} className="text-muted" />
                    <span>Paket yang Dipilih</span>
                  </div>
                  <div className="mt-1">
                    <span className="font-bold text-ink block text-sm">{selectedOrder.service_packages?.name || "Paket Pendamping"}</span>
                    <span className="text-[13px] text-muted mt-1 block leading-relaxed">
                      Paket pendampingan yang dipilih customer.
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 3: Payments */}
              <div className="bg-page/50 rounded-card p-5 border border-line flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <div className="flex items-center gap-2 text-ink font-bold">
                    <CreditCard size={16} className="text-muted" />
                    <span>Bukti dan Status Pembayaran</span>
                  </div>
                  <span>{getPaymentBadge(selectedOrder.payments)}</span>
                </div>

                {(() => {
                  const payment = selectedOrder.payments ? (Array.isArray(selectedOrder.payments) ? selectedOrder.payments[0] : selectedOrder.payments) : null;
                  if (!payment) {
                    return <span className="text-muted italic text-center py-2">Belum ada catatan pembayaran.</span>;
                  }
                  return (
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 text-sm mt-1">
                      <div className="space-y-1.5">
                        <div className="flex gap-4">
                          <span className="text-muted">Metode:</span>
                          <span className="font-bold text-ink">{payment.method?.toUpperCase() || "Transfer Bank"}</span>
                        </div>
                        <div className="flex gap-4">
                          <span className="text-muted">Total Pembayaran:</span>
                          <span className="font-bold text-ink">{formatCurrency(Number(payment.amount))}</span>
                        </div>
                        <div className="flex gap-4">
                          <span className="text-muted">Tanggal:</span>
                          <span className="text-muted">
                            {formatTanggalJamWib(payment.created_at)}
                          </span>
                        </div>
                      </div>

                      {payment.proof_of_transfer_url ? (
                        <div className="flex flex-col items-end gap-2 shrink-0">
                          <div className="flex flex-col items-start gap-1">
                            <span className="text-[13px] font-bold text-muted uppercase">Lampiran Bukti</span>
                            <a
                              href={`/admin/verifikasi?payment=${payment.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand hover:bg-brand-strong text-white font-bold text-[13px]  transition-colors"
                            >
                              <Eye size={12} />
                              Verifikasi Pembayaran
                            </a>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[13px] text-muted italic font-medium">Bukti transfer belum diunggah</span>
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-5 bg-page border-t border-line flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[13px] text-muted">
                  Dibuat pada: {formatTanggalJamWib(selectedOrder.created_at)}
                </span>
                <span className="text-line">|</span>
                <Link
                  href={`/admin/pesanan/${selectedOrder.id}`}
                  className="min-h-[44px] text-[13px] font-medium text-brand-strong hover:underline flex items-center gap-0.5"
                >
                  Buka Detail Pesanan <ArrowUpRight size={12} />
                </Link>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-full bg-surface border border-line hover:bg-page text-ink font-medium text-sm cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}



