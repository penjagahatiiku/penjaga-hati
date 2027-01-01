"use client";

import { use, useState, useEffect } from "react";
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 

  User, 

  Hospital as HospitalIcon, 
  Package as PackageIcon,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  CreditCard
} from "lucide-react";
import Link from "next/link";
import { adminFetch, adminPost } from "@/utils/admin/api";
import { distanceKmBetween } from "@/utils/geo/distance";
import { describeMitraLocation, segmentJourney } from "@/utils/geo/locationTransparency";
import { toast } from "@/utils/toast";
import { createClient } from "@/utils/supabase/client";
import AssignMitraButton from "@/components/actions/admin/AssignMitraButton";
import CompleteOrderButton from "@/components/actions/admin/CompleteOrderButton";
import CancelOrderButton from "@/components/actions/admin/CancelOrderButton";
import type { AssignMitraButtonProps } from "@/components/actions/admin/AssignMitraButton";
import { OrderStatusBadge, PaymentStatusBadge, SegmentStatusBadge } from "@/components/ui/StatusBadge";
import { Timeline } from "@/components/ui/Timeline";
import { SegmentBar } from "@/components/ui/SegmentBar";
import { LoadingState, ErrorState } from "@/components/ui/States";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { formatRupiah, formatTanggalJamWib, formatTanggalWib, parseTimestampDb } from "@/lib/format";
import { deriveSegmentDisplayStatus } from "@penjaga-hati/utils";
import { markRefundProcessedAction } from "../actions";
import RetryDispatchButton from "../RetryDispatchButton";
import ConfirmDialog from "@/components/actions/admin/ConfirmDialog";

type MitraOption = AssignMitraButtonProps["availableMitras"][number];

interface OrderUser {
  full_name: string | null;
  phone: string | null;
  email: string | null;
}

interface OrderMitraUser {
  full_name: string | null;
  phone: string | null;
}

interface OrderMitra {
  id: string;
  user_id: string | null;
  latitude?: number | null;
  longitude?: number | null;
  location_accuracy_meters?: number | null;
  location_updated_at?: string | null;
  users?: OrderMitraUser | null;
}

interface OrderPayment {
  id: string;
  status: string | null;
  amount: number | null;
  proof_of_transfer_url: string | null;
  created_at: string;
  bank_name_from: string | null;
  bank_account_name_from: string | null;
  reference_number: string | null;
}

interface OrderDetail {
  id: string;
  order_number: string | null;
  status: string;
  patient_name: string | null;
  patient_age: number | null;
  patient_condition: string | null;
  created_at: string;
  total_amount: number | null;
  mitra_earnings: number | null;
  users?: OrderUser | null;
  mitras?: OrderMitra | null;
  hospitals?: { name: string | null; address: string | null; latitude?: number | null; longitude?: number | null } | null;
  service_packages?: { name: string | null; description: string | null; duration_hours: number | null; base_price: number | null } | null;
  payments?: OrderPayment[] | OrderPayment | null;
  segments?: Array<{
    id: string; segment_index: number; status: string;
    starts_at?: string | null; ends_at?: string | null;
    assignment_source?: string | null; mitra_earning?: number | null;
    mitra_id?: string | null; dispatch_attempts?: number | null;
    dispatch_exhausted_at?: string | null; dispatch_last_reason?: string | null;
    mitras?: { users?: { full_name?: string | null } | null } | null;
  }> | null;
  timeline?: Array<{ event_type: string; created_at: string; details?: Record<string, unknown> | null }> | null;
  cancellation?: {
    refund_status: string | null; refund_amount: number | null;
    refund_proof_path: string | null; cancelled_at: string | null; reason: string | null;
  } | null;
}

export default function OrderDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const orderId = params.id;
  
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [availableMitras, setAvailableMitras] = useState<MitraOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [isReassigning, setIsReassigning] = useState(false);
  // Waktu muat terakhir untuk umur titik GPS (Date.now dilarang saat render).
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [refundProof, setRefundProof] = useState("");
  const [refundBusy, setRefundBusy] = useState(false);
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundConfirmOpen, setRefundConfirmOpen] = useState(false);

  const fetchOrderDetail = async () => {
    setLoading(true);
    try {
      // 1. Fetch Order Data
      const orderRes = await adminFetch<OrderDetail>(`/api/admin/orders/${orderId}`);
      if (!orderRes.success || !orderRes.data) {
        throw new Error(orderRes.error || "Pesanan tidak ditemukan");
      }
      setOrder(orderRes.data);
      setNowMs(Date.now());
      void adminPost(`/api/admin/orders/${orderId}/view`);
      setIsReassigning(false);

      const mitrasRes = await adminFetch<MitraOption[]>(`/api/admin/orders/${orderId}/mitra`);
      if (mitrasRes.success && mitrasRes.data) {
        setAvailableMitras(mitrasRes.data);
      }
    } catch (err) {
      toast.error("Gagal Memuat Detail", "Detail pesanan gagal dimuat: " + (err instanceof Error ? err.message : "Terjadi kesalahan."));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    fetchOrderDetail();

    // Subscribe to real-time updates for this order
    const supabase = createClient();
    const channel = supabase
      .channel(`admin-order-detail-${orderId}`)
      .on(
        'postgres_changes',
        { 
          event: '*', 
          schema: 'public', 
          table: 'orders',
          filter: `id=eq.${orderId}`
        },
        () => {
          fetchOrderDetail();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch sekali saat mount
  }, [orderId]);

  if (loading) return <LoadingState label="Memuat detail pesanan" />;

  if (!order) {
    return (
      <div className="flex flex-col gap-4">
        <ErrorState title="Pesanan tidak ditemukan" description="Pesanan mungkin sudah dihapus atau tautan salah." onRetry={fetchOrderDetail} />
        <Link href="/admin/pesanan" className="inline-flex min-h-[44px] items-center font-semibold text-brand-strong hover:underline">Kembali ke Daftar Pesanan</Link>
      </div>
    );
  }

  const paymentData = order.payments;
  const payment = paymentData ? (Array.isArray(paymentData) ? paymentData[0] : paymentData) : null;

  // Posisi mitra (PR-19): jarak garis lurus titik terakhir ke RS + akurasi
  // + umur titik, label basi >15 menit, radius 300 m bukan bukti tiba.
  const mitraLocation = describeMitraLocation({
    distanceKm: distanceKmBetween(
      { latitude: order.mitras?.latitude, longitude: order.mitras?.longitude },
      { latitude: order.hospitals?.latitude, longitude: order.hospitals?.longitude },
    ),
    accuracyMeters: order.mitras?.location_accuracy_meters,
    locationUpdatedAt: order.mitras?.location_updated_at,
    now: nowMs !== null ? new Date(nowMs) : new Date(0),
    hospitalName: order.hospitals?.name,
  });
  const journey = segmentJourney(order.segments ?? [], order.timeline ?? []);

  return (
    <div className="flex flex-col gap-6">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/admin/pesanan" className="min-h-[44px] flex items-center gap-2 text-muted hover:text-ink transition-colors font-medium">
          <ArrowLeft size={18} />
          <span>Daftar Pesanan</span>
        </Link>
        <OrderStatusBadge status={order.status} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 sm:gap-8">
        {/* Left Column: Order & Patient Details */}
        <div className="xl:col-span-8 flex flex-col gap-6 sm:gap-8">
          {/* Main Info Card */}
          <div className="bg-surface rounded-card border border-line  overflow-hidden">
            <div className="p-5 sm:p-8 border-b border-line bg-page">
              <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-start">
                <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-bold uppercase tracking-wide text-muted">Nomor Pesanan</span>
                  <h1 className="break-all text-xl sm:text-2xl font-extrabold text-ink">{order.order_number ?? `#${order.id.slice(0, 8).toUpperCase()}`}</h1>
                </div>
                <div className="sm:text-right">
                   <span className="text-[13px] font-extrabold uppercase tracking-widest text-muted">Tanggal Pesan</span>
                   <p className="font-bold text-ink">{formatTanggalWib(order.created_at)}</p>
                </div>
              </div>
            </div>

            <div className="p-5 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-12">
              {/* Patient Info */}
              <div className="flex flex-col gap-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-control bg-success-soft flex items-center justify-center text-brand-strong">
                    <User size={20} />
                  </div>
                  <h3 className="font-bold text-ink">Informasi Pasien</h3>
                </div>
                <div className="space-y-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-bold text-muted uppercase">Nama Pasien</span>
                    <p className="font-semibold text-ink">{order.patient_name} ({order.patient_age || '-'} Tahun)</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-bold text-muted uppercase">Kondisi Pasien</span>
                    <p className="text-muted text-sm leading-relaxed">{order.patient_condition || 'Tidak ada catatan kondisi.'}</p>
                  </div>
                </div>
              </div>

              {/* Service Details */}
              <div className="flex flex-col gap-6">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-control bg-success-soft flex items-center justify-center text-brand-strong">
                    <HospitalIcon size={20} />
                  </div>
                  <h3 className="font-bold text-ink">Rincian Layanan</h3>
                </div>
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <HospitalIcon size={16} className="text-muted mt-0.5" />
                    <div>
                      <span className="text-[13px] font-bold text-muted uppercase block leading-none mb-1">Rumah Sakit</span>
                      <p className="font-semibold text-ink text-sm">{order.hospitals?.name || "Rumah sakit belum tercatat"}</p>
                      {order.hospitals?.address && (
                        <p className="text-sm text-muted mt-1 leading-normal">{order.hospitals?.address}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <PackageIcon size={16} className="text-muted" />
                    <div>
                      <span className="text-[13px] font-bold text-muted uppercase block leading-none mb-1">Paket Layanan</span>
                      <p className="font-semibold text-ink text-sm">{order.service_packages?.name} ({order.service_packages?.duration_hours} Jam)</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Calendar size={16} className="text-muted" />
                    <div>
                      <span className="text-[13px] font-bold text-muted uppercase block leading-none mb-1">Tanggal Pesan</span>
                      <p className="font-semibold text-ink text-sm">{formatTanggalWib(order.created_at)}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* User Info Card */}
          <div className="bg-surface rounded-card border border-line p-5 sm:p-8 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-8">
            <div className="w-12 h-12 sm:w-16 sm:h-16 shrink-0 rounded-card bg-page flex items-center justify-center text-ink border border-line">
               <User size={32} />
            </div>
            <div className="w-full min-w-0 flex-1 grid grid-cols-1 sm:grid-cols-3 gap-4">
               <div className="flex flex-col gap-1">
                 <span className="text-[13px] font-bold text-muted uppercase">Customer Pemesan</span>
                 <p className="font-bold text-ink">{order.users?.full_name}</p>
               </div>
               <div className="flex flex-col gap-1">
                 <span className="text-[13px] font-bold text-muted uppercase">Email</span>
                 <p className="font-medium text-muted text-sm break-all">{order.users?.email}</p>
               </div>
               <div className="flex flex-col gap-1">
                 <span className="text-[13px] font-bold text-muted uppercase">WhatsApp</span>
                 <p className="font-medium text-muted text-sm">{order.users?.phone || "belum diisi"}</p>
               </div>
            </div>
          </div>
          {/* Segmen dan sumber penugasan */}
          <section aria-label="Segmen pesanan" className="rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-bold text-ink">Segmen dan Sumber Penugasan</h2>
            {(order.segments ?? []).length === 0 ? (
              <p className="mt-2 text-base text-muted">Belum ada segmen tercatat untuk pesanan ini.</p>
            ) : (
              <>
              <div className="mt-4">
                <SegmentBar
                  segments={(order.segments ?? [])
                    .filter((seg) => seg.starts_at && seg.ends_at)
                    .map((seg) => ({
                      id: seg.id,
                      startsAt: seg.starts_at as string,
                      endsAt: seg.ends_at as string,
                      mitraName: seg.mitras?.users?.full_name ?? null,
                      status: deriveSegmentDisplayStatus({ segmentStatus: seg.status, orderStatus: order.status, startsAt: seg.starts_at }),
                    }))}
                />
              </div>
              <ul className="mt-4 flex flex-col gap-3">
                {(order.segments ?? []).map((seg) => (
                  <li key={seg.id} className="rounded-card border border-line bg-page p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-ink">Segmen {seg.segment_index}</span>
                      <SegmentStatusBadge status={deriveSegmentDisplayStatus({ segmentStatus: seg.status, orderStatus: order.status, startsAt: seg.starts_at })} />
                    </div>
                    <p className="mt-1 text-base text-muted">
                      {seg.starts_at ? `${formatTanggalJamWib(seg.starts_at)} sampai ${formatTanggalJamWib(seg.ends_at)}` : "Jam segmen belum tercatat"}
                      {" · Mitra: "}{seg.mitras?.users?.full_name ?? "belum ditugaskan"}
                      {" · Sumber penugasan: "}{seg.assignment_source === "admin" || seg.assignment_source === "manual_admin" ? "admin manual" : seg.assignment_source === "auto" || seg.assignment_source === "otomatis" ? "pencarian otomatis" : seg.assignment_source ? "tercatat" : "belum tercatat"}
                      {seg.mitra_earning != null ? ` · Hak mitra ${formatRupiah(seg.mitra_earning)}` : ""}
                    </p>
                    {seg.dispatch_exhausted_at && seg.status === "menunggu_mitra" && !seg.mitra_id ? (
                      <div className="mt-3 flex flex-col gap-2">
                        <p className="text-base text-danger">
                          Pencarian otomatis habis
                          {seg.dispatch_last_reason === "rs_tanpa_koordinat"
                            ? ": rumah sakit belum punya koordinat, jarak mitra tidak dapat dihitung. Isi koordinat RS lalu coba dispatch lagi."
                            : ": belum ada kandidat layak (jarak/GPS, jadwal, bentrok, atau beban)."}
                          {` ${seg.dispatch_attempts ?? 0} kali dicoba.`}
                        </p>
                        <RetryDispatchButton orderId={order.id} segmentId={seg.id} onDone={fetchOrderDetail} />
                      </div>
                    ) : null}
                  </li>
                ))}
              </ul>
              </>
            )}
          </section>

          {/* Linimasa pelaku */}
          <section aria-label="Linimasa pesanan" className="rounded-card border border-line bg-surface p-5 sm:p-6">
            <h2 className="text-lg font-bold text-ink">Linimasa Pesanan</h2>
            <p className="mt-1 text-base text-muted">Siapa melakukan apa, urut waktu. Pelaku tampil bila tercatat di peristiwa.</p>
            <div className="mt-4">
              {(order.timeline ?? []).length === 0 ? (
                <p className="text-base text-muted">Belum ada peristiwa tercatat.</p>
              ) : (
              <Timeline
                ariaLabel="Linimasa pesanan"
                steps={(order.timeline ?? [])
                  // Data lama bisa ganda (trigger + insert manual
                  // payment_verified): peristiwa sama dalam 2 menit
                  // tampil sekali. Segmen berbeda tetap terpisah.
                  .filter((ev, index, all) => {
                    const segmentId = (ev.details as { segment_id?: unknown } | null)?.segment_id;
                    return !all.slice(0, index).some((prev) => {
                      const prevSegmentId = (prev.details as { segment_id?: unknown } | null)?.segment_id;
                      return (
                        prev.event_type === ev.event_type &&
                        prevSegmentId === segmentId &&
                        Math.abs(parseTimestampDb(ev.created_at).getTime() - parseTimestampDb(prev.created_at).getTime()) <= 120_000
                      );
                    });
                  })
                  .map((ev) => {
                  const d = ev.details ?? {};
                  const PELAKU_LABEL: Record<string, string> = {
                    admin: "admin", owner: "pemilik", mitra: "mitra",
                    user: "pelanggan", customer: "pelanggan", system: "sistem otomatis",
                  };
                  const pelakuRaw = typeof d.assigned_by === "string" ? "admin"
                    : typeof d.actor_role === "string" ? String(d.actor_role)
                    : typeof d.by === "string" ? String(d.by)
                    : typeof d.confirmation_by === "string" ? String(d.confirmation_by) : null;
                  const pelaku = pelakuRaw ? PELAKU_LABEL[pelakuRaw] ?? null : null;
                  const sumber = typeof d.assignment_source === "string"
                    ? d.assignment_source === "manual_admin" || d.assignment_source === "admin"
                      ? "Sumber penugasan: admin manual"
                      : d.assignment_source === "auto" || d.assignment_source === "otomatis"
                        ? "Sumber penugasan: pencarian otomatis"
                        : null
                    : null;
                  const label: Record<string, string> = {
                    created: "Pesanan dibuat",
                    payment_pending: "Menunggu pembayaran",
                    payment_verified: "Pembayaran terverifikasi",
                    payment_rejected: "Bukti pembayaran ditolak",
                    in_transit: "Mitra dalam perjalanan",
                    arrived: "Mitra tiba di rumah sakit",
                    in_progress: "Pendampingan berlangsung",
                    rescheduled: "Jadwal diubah",
                    mitra_assigned: "Mitra ditugaskan",
                    mitra_accepted: "Mitra menerima tugas",
                    mitra_rejected: "Mitra menolak tugas",
                    dispatch_exhausted: "Pencarian otomatis habis, perlu admin memilih",
                    dispatch_retry: "Admin mencoba dispatch lagi",
                    dispatch_escalated: "Pengingat segmen tanpa mitra terkirim",
                    handover_escalated: "Pengingat serah terima terkirim",
                    cancelled: "Pesanan dibatalkan",
                    refund_processed: "Refund terkirim",
                    completed: "Pesanan selesai",
                    reviewed: "Ulasan diberikan",
                    admin_status_change: "Status diubah admin",
                    owner_status_change: "Status diubah pemilik",
                    consent_recorded: "Persetujuan pemesan tercatat",
                    whatsapp_booking_notification: "Notifikasi WhatsApp pemesanan dikirim",
                    handover_checkin: "Mitra pengganti tiba untuk serah terima",
                    mitra_offer_expired: "Tawaran mitra kedaluwarsa, mencari kandidat berikutnya",
                    waiting_mitra: "Mencari mitra pendamping",
                    accepted: "Mitra menerima tugas",
                    service_done: "Layanan selesai, menunggu konfirmasi",
                    refund_requested: "Refund diajukan",
                    disputed: "Sengketa diajukan",
                  };
                  return {
                    id: `${ev.event_type}-${ev.created_at}`,
                    // Baris lama RPC refund menulis event cancelled + proof_path.
                    title: ev.event_type === "cancelled" && typeof d.proof_path === "string" ? "Refund terkirim" : label[ev.event_type] ?? "Peristiwa pesanan tercatat",
                    time: formatTanggalJamWib(ev.created_at),
                    actor: pelaku ? `oleh ${pelaku}` : undefined,
                    description: sumber ?? undefined,
                    state: "selesai" as const,
                  };
                })}
              />
              )}
            </div>
          </section>

          {/* Refund */}
          {order.cancellation ? (
            <section aria-label="Refund pesanan" className="rounded-card border border-line bg-surface p-5 sm:p-6">
              <h2 className="text-lg font-bold text-ink">Refund Customer</h2>
              <p className="mt-2 text-base text-muted">
                Jumlah refund {formatRupiah(order.cancellation.refund_amount)} · status{" "}
                {order.cancellation.refund_status === "processed" ? "sudah terkirim" : order.cancellation.refund_status === "pending" ? "menunggu proses" : order.cancellation.refund_status === "refund_requested" ? "refund diajukan" : order.cancellation.refund_status === "rejected" ? "refund ditolak" : "belum tercatat"}
                {order.cancellation.reason ? ` · alasan pembatalan: ${order.cancellation.reason}` : ""}
              </p>
              {order.cancellation.refund_proof_path ? (
                <p className="mt-1 text-base text-muted">Referensi bukti refund: <span className="font-semibold text-ink break-all">{order.cancellation.refund_proof_path}</span></p>
              ) : null}
              {order.cancellation.refund_status === "pending" && Number(order.cancellation.refund_amount ?? 0) > 0 ? (
                <div className="mt-4 flex flex-col gap-3">
                  <TextField
                    id="refund-proof"
                    label="Bukti transfer refund"
                    help="Isi jalur berkas bukti transfer yang sudah diunggah. Tanpa bukti, refund tidak dapat ditandai terkirim."
                    value={refundProof}
                    onChange={(e) => setRefundProof(e.target.value)}
                    placeholder="Contoh: refund/2026/bukti-transfer.jpg"
                  />
                  {refundError ? <p role="alert" className="text-base font-semibold text-danger">{refundError}</p> : null}
                  <Button
                    disabled={!refundProof.trim() || refundBusy}
                    onClick={() => setRefundConfirmOpen(true)}
                  >
                    {refundBusy ? "Menandai refund terkirim" : "Tandai Refund Terkirim"}
                  </Button>
                  <ConfirmDialog
                    open={refundConfirmOpen}
                    title="Tandai Refund Terkirim?"
                    description={`Refund ${formatRupiah(order.cancellation.refund_amount)} ditandai sudah terkirim ke customer dengan bukti "${refundProof.trim()}". Pastikan transfer benar sudah dilakukan ke rekening tujuan customer; status ini terlihat customer.`}
                    confirmLabel="Tandai Refund Terkirim"
                    pending={refundBusy}
                    onCancel={() => setRefundConfirmOpen(false)}
                    onConfirm={async () => {
                      setRefundConfirmOpen(false);
                      setRefundBusy(true);
                      setRefundError(null);
                      const res = await markRefundProcessedAction(order.id, refundProof.trim());
                      setRefundBusy(false);
                      if (!res.success) {
                        setRefundError(res.error ?? "Refund gagal ditandai terkirim. Coba lagi.");
                        return;
                      }
                      toast.success("Refund terkirim", "Refund ditandai terkirim dengan bukti transfer.");
                      fetchOrderDetail();
                    }}
                  />
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        {/* Kolom tindakan */}
        <div className="xl:col-span-4 flex flex-col gap-6 sm:gap-8">
          {/* Payment Card */}
          <div className="bg-surface rounded-card border border-line  p-6 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard size={18} className="text-brand-strong" />
                <h3 className="font-bold text-ink text-sm">Pembayaran</h3>
              </div>
              <PaymentStatusBadge status={payment ? (payment.status === "completed" ? "verified" : payment.status) : null} />
            </div>
            
            <div className="bg-page rounded-card p-4 flex flex-col gap-1">
              <span className="text-[13px] font-bold text-muted uppercase">Total Tagihan</span>
              <span className="text-2xl font-bold text-ink">{formatRupiah(order.total_amount || order.service_packages?.base_price || 0)}</span>
            </div>

            {payment && (payment.bank_name_from || payment.bank_account_name_from || payment.reference_number) && (
              <div className="bg-success-soft/50 border border-line/50 rounded-card p-4 flex flex-col gap-2.5 text-sm text-ink">
                <span className="text-[13px] font-bold tracking-wide text-brand-strong uppercase block leading-none">Rincian Transfer</span>
                <div className="space-y-1.5">
                  {payment.bank_name_from && (
                    <div className="flex justify-between">
                      <span className="text-muted">Bank Pengirim:</span>
                      <span className="font-bold text-ink">{payment.bank_name_from}</span>
                    </div>
                  )}
                  {payment.bank_account_name_from && (
                    <div className="flex justify-between">
                      <span className="text-muted">Nama Rekening:</span>
                      <span className="font-bold text-ink">{payment.bank_account_name_from}</span>
                    </div>
                  )}
                  {payment.reference_number && (
                    <div className="flex justify-between">
                      <span className="text-muted">No. Referensi:</span>
                      <span className="font-bold text-ink">{payment.reference_number}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {(payment?.status === 'pending' || payment?.status === 'submitted') && (
              <Link href={`/admin/verifikasi?payment=${payment.id}`} className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong">
                Lihat Bukti Pembayaran
              </Link>
            )}
          </div>

          {/* Mitra Assignment Card */}
          <div className="flex flex-col gap-5 rounded-card border border-line bg-surface p-5 sm:p-6">
            
            
            <div className="flex items-center gap-3 relative z-10">
              <div className="flex h-10 w-10 items-center justify-center rounded-control bg-brand-soft text-brand-strong">
                <ShieldCheck size={20} />
              </div>
              <h3 className="text-lg font-bold text-ink">Penugasan Mitra</h3>
            </div>

            {order.mitras && !isReassigning ? (
              <div className="flex flex-col gap-6 relative z-10">
                <div className="flex items-center gap-4 rounded-card border border-line bg-page p-4">
                  <div className="w-12 h-12 rounded-full bg-brand flex items-center justify-center font-extrabold">
                    {order.mitras.users?.full_name?.charAt(0)}
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-sm">{order.mitras.users?.full_name}</span>
                    <span className="text-sm text-muted">WA: {order.mitras.users?.phone || "belum diisi"}</span>
                  </div>
                </div>
                <div className="rounded-card border border-line bg-page p-4 flex flex-col gap-1">
                  <span className="text-sm font-bold uppercase tracking-wide text-brand-strong">Posisi Mitra</span>
                  <span className="text-sm font-semibold">{mitraLocation.headline}</span>
                  {mitraLocation.detail && <span className={`text-sm ${mitraLocation.stale ? 'font-bold text-warning' : 'text-muted'}`}>{mitraLocation.detail}</span>}
                  {mitraLocation.radiusFlag && <span className="text-sm text-muted">{mitraLocation.radiusFlag}</span>}
                  {journey.length > 0 && (
                    <span className="mt-2 flex flex-col gap-1 border-t border-line pt-2">
                      <span className="text-sm font-bold uppercase tracking-wide text-brand-strong">Perjalanan Shift</span>
                      {journey.map((seg) => (
                        <span key={seg.segmentIndex} className="text-sm text-ink">
                          Segmen {seg.segmentIndex}: {seg.label}{seg.lastEvent ? ` — ${seg.lastEvent}` : ''}
                        </span>
                      ))}
                    </span>
                  )}
                </div>
                <p className="text-sm text-muted">Mitra bertugas sesuai segmen di bawah. Ganti mitra hanya bila perlu dan beri tahu customer.</p>
                {!['completed', 'service_done', 'cancelled'].includes(order.status) && (
                  <button 
                    onClick={() => setIsReassigning(true)}
                    className="inline-flex min-h-[44px] items-center self-start rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft"
                  >
                    Ganti Mitra
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-4 relative z-10 w-full">
                <AssignMitraButton
                  orderId={orderId}
                  availableMitras={availableMitras}
                  disabled={!(payment?.status === "verified" || payment?.status === "completed") || ["completed", "cancelled", "service_done"].includes(order.status)}
                  disabledReason={["completed", "cancelled", "service_done"].includes(order.status)
                    ? "Pesanan sudah selesai/dibatalkan, penugasan mitra tidak tersedia."
                    : !(payment?.status === "verified" || payment?.status === "completed")
                      ? "Pembayaran belum terverifikasi, penugasan mitra ditahan. Verifikasi pembayaran dulu di menu Verifikasi Pembayaran."
                      : null}
                  currentMitraName={order.mitras?.users?.full_name ?? null}
                  onSuccess={fetchOrderDetail}
                />
                {order.mitras && (
                  <button
                    onClick={() => setIsReassigning(false)}
                    className="inline-flex min-h-[44px] items-center self-start rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft"
                  >
                    Batal Ganti Mitra
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Quick Actions Card */}
          <div className="bg-surface rounded-card border border-line  p-6 flex flex-col gap-4">
             <h3 className="text-base font-bold text-ink">Tindakan Pesanan</h3>
             <div className="flex flex-col gap-2">
                {order.status === 'service_done' && (
                  <CompleteOrderButton
                    orderId={order.id}
                    onSuccess={fetchOrderDetail}
                  />
                )}
                {!['completed', 'service_done', 'cancelled'].includes(order.status) && (
                  <CancelOrderButton
                    orderId={order.id}
                    useDialog
                    onSuccess={fetchOrderDetail}
                  />
                )}
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}




