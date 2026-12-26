"use client";

import { useState } from "react";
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
  FileText
} from "lucide-react";
import OrderActionButtons from "./OrderActionButtons";
import Link from "next/link";

interface MitraUser {
  full_name?: string | null;
  phone?: string | null;
}

interface MitraOption {
  id: string;
  users?: MitraUser | MitraUser[] | null;
}

interface OrderUser {
  full_name: string | null;
  email: string | null;
  phone: string | null;
}

interface OrderHospital {
  name: string | null;
  address: string | null;
}

interface OrderPackage {
  name: string | null;
  base_price: number | null;
}

interface OrderPayment {
  id: string;
  status: string | null;
  amount: number | null;
  method: string | null;
  proof_of_transfer_url: string | null;
  created_at: string;
}

type PaymentsData = OrderPayment | OrderPayment[] | null;

// Supabase mengembalikan relasi embedded kadang sebagai array, kadang objek.
const one = <T,>(v: T | T[] | null | undefined): T | null | undefined => (Array.isArray(v) ? v[0] : v);

interface OrderRow {
  id: string;
  status: string;
  created_at: string;
  patient_name: string | null;
  patient_age: number | null;
  patient_condition: string | null;
  total_amount: number | null;
  mitra_id: string | null;
  users?: OrderUser | OrderUser[] | null;
  mitras?: { id: string; users?: MitraUser | MitraUser[] | null } | { id: string; users?: MitraUser | MitraUser[] | null }[] | null;
  hospitals?: OrderHospital | OrderHospital[] | null;
  service_packages?: OrderPackage | OrderPackage[] | null;
  payments?: PaymentsData;
}

interface OrdersTableProps {
  initialOrders: OrderRow[];
  availableMitras: MitraOption[];
  ownerId: string;
  readOnly?: boolean;
}

export default function OrdersTable({
  initialOrders,
  availableMitras,
  ownerId,
  readOnly = false,
}: OrdersTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);

  // Status badge utility
  const getStatusBadge = (status: string) => {
    switch (status) {
      case "pending_payment":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-black uppercase bg-page text-muted border border-line">
            <Clock size={10} /> Menunggu Pembayaran
          </span>
        );
      case "waiting_mitra":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-black uppercase bg-warning text-brand-alpine border border-line/50">
            <Clock size={10} /> Butuh Mitra
          </span>
        );
      case "accepted":
      case "in_transit":
      case "arrived":
      case "in_progress":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-black uppercase bg-brand text-brand border border-line/50">
            <CheckCircle2 size={10} /> Berlangsung
          </span>
        );
      case "service_done":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-black uppercase bg-brand-soft text-brand border border-purple-200/50">
            <CheckCircle2 size={10} /> Konfirmasi Selesai
          </span>
        );
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-black uppercase bg-success text-brand-evergreen border border-line/50">
            <CheckCircle2 size={10} /> Selesai
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-black uppercase bg-rose-50 text-rose-600 border border-rose-200/50">
            <XCircle size={10} /> Dibatalkan
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[13px] font-black uppercase bg-page text-muted border border-line">
            {status.replace(/_/g, " ")}
          </span>
        );
    }
  };

  // Payment status badge utility
  const getPaymentBadge = (paymentsData?: PaymentsData) => {
    if (!paymentsData) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-page text-muted">
          Belum Ada
        </span>
      );
    }
    const payment = Array.isArray(paymentsData) ? paymentsData[0] : paymentsData;
    if (!payment) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-page text-muted">
          Belum Ada
        </span>
      );
    }

    switch (payment.status) {
      case "pending":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-warning text-warning border border-line/30">
            Menunggu
          </span>
        );
      case "verified":
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-success text-brand-evergreen border border-line/30">
            Lunas
          </span>
        );
      case "failed":
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-rose-50 text-rose-600 border border-rose-200/30">
            Gagal/Ditolak
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-page text-muted">
            {payment.status}
          </span>
        );
    }
  };

  // Format IDR Currency
  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(val);
  };

  // Stats calculation
  const stats = initialOrders.reduce(
    (acc, o) => {
      if (["accepted", "in_transit", "arrived", "in_progress", "service_done"].includes(o.status)) acc.active += 1;
      else if (o.status === "completed") acc.completed += 1;
      else if (["pending_payment", "waiting_mitra"].includes(o.status)) acc.pending += 1;
      else if (o.status === "cancelled") acc.cancelled += 1;
      return acc;
    },
    { active: 0, completed: 0, pending: 0, cancelled: 0 }
  );

  // Filters application
  const filteredOrders = initialOrders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      one(o.users)?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.patient_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      one(o.hospitals)?.name?.toLowerCase().includes(searchTerm.toLowerCase());

    if (statusFilter === "pending") {
      return matchesSearch && ["pending_payment", "waiting_mitra"].includes(o.status);
    } else if (statusFilter === "active") {
      return matchesSearch && ["accepted", "in_transit", "arrived", "in_progress", "service_done"].includes(o.status);
    } else if (statusFilter === "completed") {
      return matchesSearch && o.status === "completed";
    } else if (statusFilter === "cancelled") {
      return matchesSearch && o.status === "cancelled";
    }

    return matchesSearch;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Stats Summary for Orders */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Menunggu / Butuh Mitra", value: stats.pending, icon: Clock, color: "text-warning bg-warning border-line" },
          { label: "Sedang Berlangsung", value: stats.active, icon: Calendar, color: "text-brand bg-brand border-line" },
          { label: "Selesai Sempurna", value: stats.completed, icon: CheckCircle2, color: "text-brand-evergreen bg-success border-line" },
          { label: "Dibatalkan", value: stats.cancelled, icon: XCircle, color: "text-rose-500 bg-rose-50 border-rose-100" },
        ].map((item, idx) => (
          <div key={idx} className="bg-white p-5 rounded-3xl border border-line shadow-sm flex items-center justify-between hover:shadow-md transition-shadow">
            <div className="flex flex-col">
              <span className="text-[13px] font-bold text-muted uppercase tracking-wider">{item.label}</span>
              <span className="text-2xl font-black text-ink mt-1">{item.value}</span>
            </div>
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center border ${item.color}`}>
              <item.icon size={20} />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar / Search & Filter */}
      <div className="bg-white rounded-3xl p-5 border border-line shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <div className="flex items-center gap-2 w-full md:max-w-md bg-page border border-line/80 rounded-2xl px-4 py-2.5 focus-within:border-brand-evergreen focus-within:ring-2 focus-within:ring-brand-evergreen/10 transition-all">
          <Search size={18} className="text-muted shrink-0" />
          <input
            type="text"
            placeholder="Cari Nomor Pesanan, Pelanggan, Pasien, atau RS..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-transparent outline-none text-sm text-ink placeholder:text-muted w-full"
          />
        </div>

        {/* Filter Quick Switcher */}
        <div className="flex items-center gap-1 bg-page p-1 rounded-2xl border border-line/50 self-start md:self-auto">
          {[
            { label: "Semua", value: "all" },
            { label: "Pending", value: "pending" },
            { label: "Berlangsung", value: "active" },
            { label: "Selesai", value: "completed" },
            { label: "Batal", value: "cancelled" }
          ].map((item) => (
            <button
              key={item.value}
              onClick={() => setStatusFilter(item.value)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                statusFilter === item.value
                  ? "bg-white text-ink shadow-sm"
                  : "text-muted hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-page/50 text-[13px] font-black uppercase tracking-wider text-muted">
                <th className="px-6 py-4">Nomor Pesanan</th>
                <th className="px-6 py-4">Customer dan Pasien</th>
                <th className="px-6 py-4">Mitra</th>
                <th className="px-6 py-4">Rumah Sakit dan Paket</th>
                <th className="px-6 py-4">Status dan Pembayaran</th>
                <th className="px-6 py-4">Total Pesanan</th>
                <th className="px-6 py-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => {
                  const user = one(order.users);
                  const mitra = one(order.mitras);
                  const mitraUser = one(mitra?.users);
                  return (
                    <tr key={order.id} className="hover:bg-page/30 transition-colors group">
                      {/* ID */}
                      <td className="px-6 py-4 font-semibold text-brand-evergreen text-sm">
                        <Link href={`/owner/pesanan/${order.id}`} className="hover:underline">
                          #{order.id.slice(0, 8).toUpperCase()}
                        </Link>
                      </td>

                      {/* Customer & Patient */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1.5">
                          <div className="flex flex-col">
                            <span className="font-bold text-muted text-[13px]">
                              {user?.full_name || "Tanpa Nama"}
                            </span>
                            <span className="text-[13px] text-muted">
                              Hub: {user?.phone || user?.email}
                            </span>
                          </div>
                          <div className="text-[13px] text-muted bg-page rounded-lg px-2 py-1 border border-line w-fit">
                            Pasien: <strong className="text-muted">{order.patient_name}</strong>
                          </div>
                        </div>
                      </td>

                      {/* Mitra */}
                      <td className="px-6 py-4">
                        {mitra ? (
                          <div className="flex flex-col">
                            <span className="font-semibold text-muted text-sm">
                              {mitraUser?.full_name}
                            </span>
                            <span className="text-[13px] text-muted mt-0.5">
                              {mitraUser?.phone || "Tidak ada telp"}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted italic text-[13px]">Belum ditugaskan</span>
                        )}
                      </td>

                      {/* RS & Package */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-muted text-sm">
                            {one(order.hospitals)?.name || "Luar RS"}
                          </span>
                          <span className="text-[13px] text-muted mt-1">
                            {one(order.service_packages)?.name || "Paket Pendampingan"}
                          </span>
                        </div>
                      </td>

                      {/* Badges */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1.5 items-start">
                          {getStatusBadge(order.status)}
                          {getPaymentBadge(order.payments)}
                        </div>
                      </td>

                      {/* Total Pesanan */}
                      <td className="px-6 py-4 font-bold text-muted">
                        {formatCurrency(Number(order.total_amount || (Array.isArray(order.payments) ? order.payments[0]?.amount : order.payments?.amount) || one(order.service_packages)?.base_price || 0))}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end items-center gap-2">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="p-2 text-muted hover:text-ink hover:bg-page rounded-xl transition-all border border-line/50 bg-white shadow-sm cursor-pointer"
                            title="Lihat Detail Lengkap"
                          >
                            <Eye size={14} />
                          </button>
                          <Link
                            href={`/owner/pesanan/${order.id}`}
                            className="p-2 text-muted hover:text-ink hover:bg-page rounded-xl transition-all border border-line/50 bg-white shadow-sm"
                            title="Halaman detail pesanan"
                          >
                            <FileText size={14} />
                          </Link>
                          
                          {!readOnly && (
                            <OrderActionButtons
                              orderId={order.id}
                              status={order.status}
                              currentMitraId={order.mitra_id}
                              availableMitras={availableMitras}
                              ownerId={ownerId}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-muted text-sm font-semibold">
                    Tidak ada data pesanan ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Premium Glassmorphic Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm transition-all duration-300">
          <div className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-line flex flex-col overflow-hidden max-h-[90vh]">
            {/* Modal Header */}
            <div className="p-6 border-b border-line flex items-center justify-between bg-page">
              <div className="flex flex-col gap-1">
                <span className="text-[13px] font-black uppercase text-muted tracking-wider">
                  Detail Transaksi & Layanan
                </span>
                <h3 className="text-lg font-black text-ink">
                  Pesanan #{selectedOrder.id.slice(0, 8).toUpperCase()}
                </h3>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-2 rounded-xl text-muted hover:bg-page transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 overflow-y-auto custom-scrollbar flex flex-col gap-6 text-sm text-muted">
              {/* Row 1: Patient and Booking user */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-page/50 rounded-2xl p-5 border border-line">
                {/* Patient Info */}
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2 text-brand-evergreen font-bold">
                    <User size={16} />
                    <span>Data Pasien</span>
                  </div>
                  <div className="space-y-2 mt-1">
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Nama Lengkap</span>
                      <span className="font-bold text-muted mt-0.5">{selectedOrder.patient_name}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Umur Pasien</span>
                      <span className="font-semibold text-muted mt-0.5">{selectedOrder.patient_age || "-"} Tahun</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Kondisi / Keluhan</span>
                      <p className="text-muted mt-0.5 leading-relaxed bg-white p-2.5 rounded-xl border border-line">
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
                      <span className="font-bold text-muted mt-0.5">{one(selectedOrder.users)?.full_name || "Tanpa Nama"}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">Email</span>
                      <span className="font-semibold text-muted mt-0.5">{one(selectedOrder.users)?.email || "-"}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-semibold text-muted uppercase">WhatsApp</span>
                      <span className="font-bold text-brand-evergreen mt-0.5 flex items-center gap-1">
                        <Phone size={10} /> {one(selectedOrder.users)?.phone || "-"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Row 2: Service Packages and Hospitals */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Hospital Info */}
                <div className="flex flex-col gap-2.5 bg-page/20 p-4 rounded-2xl border border-line">
                  <div className="flex items-center gap-2 text-ink font-bold">
                    <HospitalIcon size={16} className="text-muted" />
                    <span>Lokasi Rumah Sakit</span>
                  </div>
                  <div className="mt-1">
                    <span className="font-bold text-muted block text-sm">{one(selectedOrder.hospitals)?.name || "Luar Rumah Sakit"}</span>
                    <span className="text-[13px] text-muted mt-1 block leading-relaxed">{one(selectedOrder.hospitals)?.address || "Layanan dilakukan mandiri di rumah pasien."}</span>
                  </div>
                </div>

                {/* Package Info */}
                <div className="flex flex-col gap-2.5 bg-page/20 p-4 rounded-2xl border border-line">
                  <div className="flex items-center gap-2 text-ink font-bold">
                    <PackageIcon size={16} className="text-muted" />
                    <span>Paket yang Dipilih</span>
                  </div>
                  <div className="mt-1">
                    <span className="font-bold text-muted block text-sm">{one(selectedOrder.service_packages)?.name || "Paket Pendamping"}</span>
                    <span className="text-[13px] text-muted mt-1 block leading-relaxed">
                      Layanan pendampingan berkualitas tinggi.
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 3: Payments */}
              <div className="bg-page/50 rounded-2xl p-5 border border-line flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-line pb-2">
                  <div className="flex items-center gap-2 text-muted font-bold">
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
                          <span className="font-bold text-muted">{payment.method?.toUpperCase() || "Transfer Bank"}</span>
                        </div>
                        <div className="flex gap-4">
                          <span className="text-muted">Total Pembayaran:</span>
                          <span className="font-bold text-ink">{formatCurrency(Number(payment.amount))}</span>
                        </div>
                        <div className="flex gap-4">
                          <span className="text-muted">Tanggal:</span>
                          <span className="text-muted">
                            {new Date(payment.created_at).toLocaleDateString("id-ID", {
                              day: "numeric",
                              month: "long",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit"
                            })}
                          </span>
                        </div>
                      </div>

                      {payment.proof_of_transfer_url ? (
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-[13px] font-bold text-muted uppercase">Lampiran Bukti</span>
                          <a
                            href={`/api/payments/${payment.id}/proof`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-brand-evergreen hover:bg-success text-white font-bold text-[13px] shadow-sm hover:shadow transition-all"
                          >
                            <Eye size={12} />
                            Lihat Bukti Transfer
                          </a>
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
            <div className="p-6 bg-page border-t border-line flex items-center justify-between">
              <span className="text-[13px] font-medium text-muted">
                Dibuat pada: {new Date(selectedOrder.created_at).toLocaleString("id-ID", { day: 'numeric', month: 'long', year: 'numeric' })}
              </span>
              <button
                onClick={() => setSelectedOrder(null)}
                className="px-5 py-2.5 rounded-2xl bg-brand-navy hover:bg-page text-white font-bold cursor-pointer"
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

