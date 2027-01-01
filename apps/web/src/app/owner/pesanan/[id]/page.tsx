import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { OrderStatusBadge, PaymentStatusBadge } from "@/components/ui/StatusBadge";
import { Timeline } from "@/components/ui/Timeline";
import { orderStatusLabel } from "@penjaga-hati/utils";

export const revalidate = 0;

type OrderUser = { full_name: string | null; email: string | null; phone: string | null };
type OrderMitraRow = { id: string; users?: OrderUser | OrderUser[] | null };

interface OrderDetail {
  id: string;
  order_number: string | null;
  status: string | null;
  current_step: string | null;
  patient_name: string | null;
  patient_age: number | null;
  patient_gender: string | null;
  patient_condition: string | null;
  start_datetime: string | null;
  actual_completion_time: string | null;
  total_amount: number | null;
  mitra_earnings: number | null;
  rejection_reason: string | null;
  created_at: string;
  users?: OrderUser | OrderUser[] | null;
  mitras?: OrderMitraRow | OrderMitraRow[] | null;
  hospitals?: { name: string | null; address: string | null } | { name: string | null; address: string | null }[] | null;
  service_packages?: { name: string | null; duration_hours: number | null; base_price: number | null } | { name: string | null; duration_hours: number | null; base_price: number | null }[] | null;
}

interface PaymentRow {
  id: string;
  status: string | null;
  amount: number | null;
  method: string | null;
  verified_at: string | null;
  created_at: string;
  proof_of_transfer_url: string | null;
}

interface TimelineRow {
  event_type: string | null;
  status_before: string | null;
  status_after: string | null;
  triggered_by: string | null;
  created_at: string;
  details?: { proof_path?: unknown } | null;
}

interface DisputeRow {
  id: string;
  reason: string | null;
  description: string | null;
  status: string | null;
  raised_by_role: string | null;
  created_at: string;
  resolution: string | null;
}

const rp = (v: number | string | null | undefined) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(v ?? 0));

const wib = (v: string | null | undefined) =>
  v ? new Date(v).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) : "-";

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-line last:border-0">
      <span className="text-muted">{k}</span>
      <span className="font-medium text-ink text-right">{v}</span>
    </div>
  );
}

export default async function OwnerOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const admin = createAdminClient();
  const { data: profile } = await admin.from("users").select("role").eq("id", user.id).single();
  if (profile?.role !== "owner") redirect("/user/dashboard");

  const { id } = await params;
  const { data: orderData } = await admin
    .from("orders")
    .select(`
      id, order_number, status, current_step, patient_name, patient_age, patient_gender,
      patient_condition, start_datetime, expected_completion_time, actual_completion_time,
      total_amount, mitra_earnings, rejection_reason, order_notes, created_at,
      users:user_id (full_name, email, phone),
      mitras:mitra_id (id, users!mitras_user_id_fkey(full_name, phone)),
      hospitals:hospital_id (name, address),
      service_packages:package_id (name, duration_hours, base_price)
    `)
    .eq("id", id)
    .single();
  if (!orderData) notFound();
  const order = orderData as unknown as OrderDetail;
  const customer = Array.isArray(order.users) ? order.users[0] : order.users;
  const mitraRow = Array.isArray(order.mitras) ? order.mitras[0] : order.mitras;
  const mitraUser = mitraRow ? (Array.isArray(mitraRow.users) ? mitraRow.users[0] : mitraRow.users) : null;
  const hospital = Array.isArray(order.hospitals) ? order.hospitals[0] : order.hospitals;
  const pkg = Array.isArray(order.service_packages) ? order.service_packages[0] : order.service_packages;

  const [{ data: payments }, { data: timeline }, { data: disputes }, { data: cancellation }] = await Promise.all([
    admin.from("payments").select("id, status, amount, method, verified_at, created_at, proof_of_transfer_url").eq("order_id", id).order("created_at", { ascending: false }),
    admin.from("order_timeline").select("event_type, status_before, status_after, triggered_by, created_at, details").eq("order_id", id).order("created_at", { ascending: true }),
    admin.from("order_disputes").select("id, reason, description, status, raised_by_role, created_at, resolution").eq("order_id", id).order("created_at", { ascending: false }),
    admin.from("order_cancellations").select("reason, refund_status, refund_amount, cancelled_at, refund_proof_path").eq("order_id", id).maybeSingle(),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <Link href="/owner/pesanan" className="min-h-[44px] inline-flex items-center text-sm text-muted hover:text-brand-strong">Kembali ke Daftar Pesanan</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-ink tracking-tight">#{order.order_number ?? order.id.slice(0, 8).toUpperCase()}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-base text-muted">
            Dibuat {wib(order.created_at)} WIB <OrderStatusBadge status={order.status} />
          </p>
        </div>
        <div className="text-right">
          <div className="text-[13px] uppercase tracking-wider text-muted">Total</div>
          <div className="text-xl font-extrabold text-ink">{rp(order.total_amount)}</div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-card border border-line bg-surface p-5 text-sm">
          <h2 className="font-bold text-ink mb-2">Customer dan Pasien</h2>
          <Row k="Customer" v={customer?.full_name ?? "-"} />
          <Row k="Kontak" v={customer?.phone ?? customer?.email ?? "-"} />
          <Row k="Pasien" v={`${order.patient_name ?? "-"}${order.patient_age ? ` (${order.patient_age} th${order.patient_gender ? `, ${order.patient_gender}` : ""})` : ""}`} />
          <Row k="Kondisi" v={order.patient_condition ?? "-"} />
          <Row k="Mitra" v={mitraUser?.full_name ?? "Belum ditugaskan"} />
          <Row k="Rumah Sakit" v={hospital?.name ?? "Di luar rumah sakit"} />
          <Row k="Paket" v={pkg?.name ?? "-"} />
          <Row k="Mulai" v={wib(order.start_datetime)} />
          <Row k="Selesai Sebenarnya" v={wib(order.actual_completion_time)} />
          <Row k="Hak mitra tercatat" v={rp(order.mitra_earnings)} />
        </section>

        <section className="rounded-card border border-line bg-surface p-5 text-sm">
          <h2 className="font-bold text-ink mb-2">Pembayaran</h2>
          {(payments ?? []).length === 0 && <p className="text-muted">Belum ada pembayaran.</p>}
          {(payments ?? []).map((p: PaymentRow) => (
            <div key={p.id} className="flex items-center justify-between gap-3 py-2 border-b border-line last:border-0">
              <div>
                <div className="flex flex-wrap items-center gap-2 font-medium text-ink">
                  {p.method === "qris" ? "QRIS" : "Transfer Bank"} <PaymentStatusBadge status={p.status === "completed" ? "verified" : p.status} />
                </div>
                <div className="text-sm text-muted">{wib(p.created_at)}{p.verified_at ? ` · terverifikasi ${wib(p.verified_at)}` : ""}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold">{rp(p.amount)}</span>
                {p.proof_of_transfer_url && <a className="min-h-[44px] inline-flex items-center text-sm font-bold text-brand-strong hover:underline" href={`/api/payments/${p.id}/proof`} target="_blank" rel="noreferrer">Lihat Bukti</a>}
              </div>
            </div>
          ))}
          {cancellation && (
            <div className="mt-4 rounded-tile bg-danger-soft border border-line p-3 text-sm text-danger">
              Pembatalan: {cancellation.reason} · Refund {cancellation.refund_status === "processed" ? "sudah terkirim" : cancellation.refund_status === "pending" ? "menunggu proses" : "belum tercatat"} sebesar {rp(cancellation.refund_amount)} ({wib(cancellation.cancelled_at)})
              {(cancellation as { refund_proof_path?: string | null }).refund_proof_path ? <div className="mt-1 break-all">Referensi bukti refund: {(cancellation as { refund_proof_path?: string | null }).refund_proof_path}</div> : null}
            </div>
          )}
          {order.rejection_reason && <p className="mt-3 text-sm text-danger">Alasan penolakan mitra: {order.rejection_reason}</p>}
        </section>
      </div>

      <section className="rounded-card border border-line bg-surface p-5 text-sm">
        <h2 className="font-bold text-ink mb-3">Linimasa</h2>
        {(timeline ?? []).length === 0 && <p className="text-muted">Belum ada peristiwa tercatat.</p>}
        {(timeline ?? []).length > 0 ? (
          <Timeline
            ariaLabel="Linimasa pesanan owner"
            steps={(timeline ?? []).map((t: TimelineRow, i: number) => {
              const label: Record<string, string> = {
                mitra_assigned: "Mitra ditugaskan",
                mitra_accepted: "Mitra menerima tugas",
                mitra_rejected: "Mitra menolak tugas",
                dispatch_exhausted: "Pencarian otomatis habis, perlu admin memilih",
                dispatch_escalated: "Pengingat segmen tanpa mitra terkirim",
                handover_escalated: "Pengingat serah terima terkirim",
                cancelled: "Pesanan dibatalkan",
                refund_processed: "Refund terkirim",
                completed: "Pesanan selesai",
                reviewed: "Ulasan diberikan",
              };
              return {
                id: `${t.event_type ?? "peristiwa"}-${i}`,
                title: t.event_type === "cancelled" && typeof (t.details as { proof_path?: unknown } | null)?.proof_path === "string" ? "Refund terkirim" : label[t.event_type ?? ""] ?? (t.event_type ?? "Peristiwa").replace(/_/g, " "),
                time: `${wib(t.created_at)} WIB`,
                actor: t.triggered_by === "admin" ? "admin" : t.triggered_by === "mitra" ? "mitra" : t.triggered_by === "customer" || t.triggered_by === "user" ? "customer" : t.triggered_by === "system" ? "sistem" : undefined,
                description: t.status_before || t.status_after
                  ? `${t.status_before ? orderStatusLabel(t.status_before) : "-"} menjadi ${t.status_after ? orderStatusLabel(t.status_after) : "-"}`
                  : undefined,
                state: "selesai" as const,
              };
            })}
          />
        ) : null}
      </section>

      <section className="rounded-card border border-line bg-surface p-5 text-sm">
        <h2 className="font-bold text-ink mb-3">Sengketa</h2>
        {(disputes ?? []).length === 0 && <p className="text-muted">Tidak ada sengketa pada pesanan ini.</p>}
        {(disputes ?? []).map((d: DisputeRow) => (
          <div key={d.id} className="py-2 border-b border-line last:border-0">
            <div className="font-medium text-ink">{d.reason} <span className="text-sm text-muted">· {d.status === "open" ? "Terbuka" : d.status === "resolved" ? "Selesai Diputuskan" : d.status === "rejected" ? "Ditolak" : "Status belum tercatat"} · oleh {d.raised_by_role === "mitra" ? "mitra" : "customer"} · {wib(d.created_at)}</span></div>
            {d.description && <p className="text-muted mt-1">{d.description}</p>}
            {d.resolution && <p className="text-muted mt-1 text-sm">Keputusan: {d.resolution}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}
