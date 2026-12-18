import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";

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
    <div className="flex justify-between gap-4 py-2 border-b border-slate-100 last:border-0">
      <span className="text-slate-500">{k}</span>
      <span className="font-medium text-brand-navy text-right">{v}</span>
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
    admin.from("order_timeline").select("event_type, status_before, status_after, triggered_by, created_at").eq("order_id", id).order("created_at", { ascending: true }),
    admin.from("order_disputes").select("id, reason, description, status, raised_by_role, created_at, resolution").eq("order_id", id).order("created_at", { ascending: false }),
    admin.from("order_cancellations").select("reason, refund_status, refund_amount, cancelled_at").eq("order_id", id).maybeSingle(),
  ]);

  return (
    <div className="p-6 lg:p-8 max-w-5xl mx-auto space-y-6">
      <Link href="/owner/pesanan" className="text-sm text-slate-500 hover:text-brand-navy">← Kembali ke pesanan</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-brand-navy tracking-tight">#{order.order_number ?? order.id.slice(0, 8).toUpperCase()}</h1>
          <p className="text-sm text-slate-500 mt-1">Dibuat {wib(order.created_at)} WIB · Status: <span className="font-semibold">{order.status}</span>{order.current_step ? ` · Langkah: ${order.current_step}` : ""}</p>
        </div>
        <div className="text-right">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Total</div>
          <div className="text-xl font-black text-brand-navy">{rp(order.total_amount)}</div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
          <h2 className="font-bold text-brand-navy mb-2">Pelanggan & Pasien</h2>
          <Row k="Pelanggan" v={customer?.full_name ?? "-"} />
          <Row k="Kontak" v={customer?.phone ?? customer?.email ?? "-"} />
          <Row k="Pasien" v={`${order.patient_name ?? "-"}${order.patient_age ? ` (${order.patient_age} th${order.patient_gender ? `, ${order.patient_gender}` : ""})` : ""}`} />
          <Row k="Kondisi" v={order.patient_condition ?? "-"} />
          <Row k="Mitra" v={mitraUser?.full_name ?? "Belum ditugaskan"} />
          <Row k="RS" v={hospital?.name ?? "Luar RS"} />
          <Row k="Paket" v={pkg?.name ?? "-"} />
          <Row k="Mulai" v={wib(order.start_datetime)} />
          <Row k="Selesai (aktual)" v={wib(order.actual_completion_time)} />
          <Row k="Pendapatan mitra" v={rp(order.mitra_earnings)} />
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
          <h2 className="font-bold text-brand-navy mb-2">Pembayaran</h2>
          {(payments ?? []).length === 0 && <p className="text-slate-500">Belum ada pembayaran.</p>}
          {(payments ?? []).map((p: PaymentRow) => (
            <div key={p.id} className="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
              <div>
                <div className="font-medium text-brand-navy">{p.method ?? "-"} · {p.status}</div>
                <div className="text-xs text-slate-500">{wib(p.created_at)}{p.verified_at ? ` · terverifikasi ${wib(p.verified_at)}` : ""}</div>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-semibold">{rp(p.amount)}</span>
                {p.proof_of_transfer_url && <a className="text-xs font-bold text-brand-evergreen hover:underline" href={`/api/payments/${p.id}/proof`} target="_blank" rel="noreferrer">Bukti</a>}
              </div>
            </div>
          ))}
          {cancellation && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-100 p-3 text-xs text-red-700">
              Pembatalan: {cancellation.reason} · Refund {cancellation.refund_status} sebesar {rp(cancellation.refund_amount)} ({wib(cancellation.cancelled_at)})
            </div>
          )}
          {order.rejection_reason && <p className="mt-3 text-xs text-red-600">Alasan penolakan mitra: {order.rejection_reason}</p>}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <h2 className="font-bold text-brand-navy mb-3">Linimasa</h2>
        {(timeline ?? []).length === 0 && <p className="text-slate-500">Belum ada catatan.</p>}
        <ol className="space-y-2">
          {(timeline ?? []).map((t: TimelineRow, i: number) => (
            <li key={i} className="flex flex-wrap gap-2 items-baseline text-xs">
              <span className="text-slate-400">{wib(t.created_at)}</span>
              <span className="font-semibold text-brand-navy">{t.event_type}</span>
              <span className="text-slate-500">{t.status_before ?? "-"} → {t.status_after ?? "-"}</span>
              <span className="text-slate-400">({t.triggered_by})</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <h2 className="font-bold text-brand-navy mb-3">Sengketa</h2>
        {(disputes ?? []).length === 0 && <p className="text-slate-500">Tidak ada laporan sengketa.</p>}
        {(disputes ?? []).map((d: DisputeRow) => (
          <div key={d.id} className="py-2 border-b border-slate-100 last:border-0">
            <div className="font-medium text-brand-navy">{d.reason} <span className="text-xs text-slate-400">· {d.status} · oleh {d.raised_by_role} · {wib(d.created_at)}</span></div>
            {d.description && <p className="text-slate-600 mt-1">{d.description}</p>}
            {d.resolution && <p className="text-slate-500 mt-1 text-xs">Penyelesaian: {d.resolution}</p>}
          </div>
        ))}
      </section>
    </div>
  );
}
