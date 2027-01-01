import { redirect } from "next/navigation";
import Link from "next/link";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireAdmin } from "@/utils/auth/admin";
import AdminOrdersTable, { type AdminOrderRow } from "./AdminOrdersTable";
import QueueAutoRefresh from "./QueueAutoRefresh";
import RetryDispatchButton from "./RetryDispatchButton";
import AdminOrderActionButtons from "./AdminOrderActionButtons";
import { queueAgeMinutes, slaState, formatWaitAge, SLA_LABEL, EXHAUSTED_REASON_LABEL } from "@/utils/server/escalation";

export const revalidate = 0; // Fetch real-time data on every request

export default async function AdminPesananPage() {
  // SECURITY: halaman memakai service_role (bypass RLS), wajib cek role dulu.
  const auth = await requireAdmin();
  if ("error" in auth) redirect("/auth/login");

  const adminClient = createAdminClient();

  const { data: orders, error: ordersError } = await adminClient
    .from("orders")
    .select(`
      id,
      order_number,
      patient_name,
      patient_age,
      patient_condition,
      status,
      created_at,
      total_amount,
      mitra_id,
      users:user_id (id, full_name, email, phone),
      mitras:mitra_id (id, user_id, users!mitras_user_id_fkey(full_name, phone)),
      hospitals:hospital_id (name, address, latitude, longitude),
      service_packages:package_id (name, base_price),
      payments (id, status, amount, method, proof_of_transfer_url, created_at, verified_at)
    `)
    .order("created_at", { ascending: false });

  if (ordersError) throw new Error(`Gagal mengambil data pesanan admin: ${ordersError.message}`);

  const { data: mitras, error: mitrasError } = await adminClient
    .from("mitras")
    .select(`
      id, is_available, average_rating, latitude, longitude, location_accuracy_meters, location_updated_at,
      users!mitras_user_id_fkey (full_name)
    `)
    .eq("is_verified", true);

  if (mitrasError) throw new Error(`Gagal mengambil data mitra: ${mitrasError.message}`);

  // SLA penerimaan mitra (menit) dari setting.
  const { data: slaSetting } = await adminClient
    .from("system_settings")
    .select("setting_value")
    .eq("setting_key", "order_acceptance_timeout_minutes")
    .maybeSingle();
  const slaMinutes = Math.max(1, Number(slaSetting?.setting_value ?? 30) || 30);

  // Jadwal ketersediaan hari ini (WIB) + beban mitra aktif untuk dispatch.
  const todayDow = Number(new Date().toLocaleDateString("en-US", { timeZone: "Asia/Jakarta", weekday: "short" }) === "Sun" ? 0 : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(new Date().toLocaleDateString("en-US", { timeZone: "Asia/Jakarta", weekday: "short" })) + 1) || 0;
  const { data: schedules } = await adminClient
    .from("mitra_availability_schedule")
    .select("mitra_id, is_available, start_time, end_time")
    .eq("day_of_week", todayDow);
  const scheduleByMitra = new Map((schedules ?? []).map((s) => [s.mitra_id, s]));

  const { data: activeOrders } = await adminClient
    .from("orders")
    .select("mitra_id")
    .in("status", ["accepted", "in_transit", "arrived", "in_progress", "service_done"])
    .not("mitra_id", "is", null);
  const loadByMitra = new Map<string, number>();
  for (const o of activeOrders ?? []) loadByMitra.set(o.mitra_id, (loadByMitra.get(o.mitra_id) ?? 0) + 1);

  const mitrasWithDispatch = (mitras || []).map((m) => ({
    ...m,
    dispatch: {
      availableToday: scheduleByMitra.get(m.id)?.is_available ?? null,
      startTime: scheduleByMitra.get(m.id)?.start_time ?? null,
      endTime: scheduleByMitra.get(m.id)?.end_time ?? null,
      activeLoad: loadByMitra.get(m.id) ?? 0,
      isAvailable: (m as {is_available?: boolean|null}).is_available ?? null,
      rating: (m as {average_rating?: number|null}).average_rating ?? null,
      latitude: (m as {latitude?: number|null}).latitude ?? null,
      longitude: (m as {longitude?: number|null}).longitude ?? null,
      gpsAccuracyMeters: (m as {location_accuracy_meters?: number|null}).location_accuracy_meters ?? null,
      gpsAgeMinutes: (m as {location_updated_at?: string|null}).location_updated_at
        ? Math.max(0, Math.round((Date.now() - new Date((m as {location_updated_at: string}).location_updated_at).getTime()) / 60000)) : null,
    },
  }));

  // Antrean exhausted (PR-17): segmen pencarian otomatis habis, admin memilih.
  const { data: exhaustedSegments } = await adminClient
    .from("order_segments")
    .select(`id, order_id, segment_index, starts_at, dispatch_attempts, dispatch_exhausted_at, dispatch_last_reason, dispatch_escalation_level,
      orders:order_id (order_number, patient_name, status, mitra_id, hospitals:hospital_id (name, latitude, longitude))`)
    .eq("status", "menunggu_mitra")
    .is("mitra_id", null)
    .not("dispatch_exhausted_at", "is", null)
    .order("dispatch_exhausted_at", { ascending: true });
  const queueNow = new Date();
  type ExhaustedRow = {
    id: string; order_id: string; segment_index: number; starts_at: string;
    dispatch_attempts: number | null; dispatch_exhausted_at: string;
    dispatch_last_reason: string | null; dispatch_escalation_level: number | null;
    orders: { order_number: string | null; patient_name: string | null; status: string;
      mitra_id: string | null;
      hospitals: { name: string | null; latitude: number | null; longitude: number | null } | null } | null;
  };
  const exhaustedRows = ((exhaustedSegments ?? []) as unknown as ExhaustedRow[])
    .filter((seg) => seg.orders && !["cancelled", "completed", "rejected"].includes(seg.orders.status));
  // Antrean tanpa mitra hanya untuk pembayaran terverifikasi: segmen
  // pesanan yang masih menunggu pembayaran/verifikasi belum boleh
  // ditugaskan, jadi tidak tampil sebagai antrean admin.
  const queueOrderIds = [...new Set(exhaustedRows.map((seg) => seg.order_id))];
  const { data: queuePayments } = queueOrderIds.length
    ? await adminClient
        .from("payments")
        .select("order_id, status, verified_at")
        .in("order_id", queueOrderIds)
        .in("status", ["verified", "completed"])
    : { data: [] as { order_id: string; status: string; verified_at: string | null }[] };
  const verifiedOrderIds = new Set((queuePayments ?? []).map((p) => p.order_id));
  // SLA antrean sejak pembayaran terverifikasi (sama dengan tabel pesanan),
  // bukan sejak exhausted — retry dispatch tidak me-reset jam menunggu.
  const verifiedAtByOrder = new Map<string, string>();
  for (const p of queuePayments ?? []) {
    if (p.verified_at && !verifiedAtByOrder.has(p.order_id)) verifiedAtByOrder.set(p.order_id, p.verified_at);
  }
  const queue = exhaustedRows.filter((seg) => verifiedOrderIds.has(seg.order_id));

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-ink tracking-tight">Pesanan</h1>
          <p className="text-muted text-sm mt-1">
            Cari, filter status dan tanggal, lalu buka detail untuk menugaskan mitra atau memproses refund.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full lg:w-auto">
          <Link
            href="/admin/pesanan"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="7" y1="15" x2="17" y2="15"/></svg>
            Segarkan
          </Link>
        </div>
      </div>

      {/* Antrean segmen exhausted: urutan pertama, umur tunggu dan SLA tampil */}
      <QueueAutoRefresh />
      {queue.length > 0 && (
        <section aria-label="Antrean segmen belum ada mitra" className="rounded-card border border-line bg-danger-soft p-5">
          <div className="flex items-center gap-3 mb-1">
            <h2 className="text-base font-bold text-danger">Segmen Tanpa Mitra, Perlu Admin Memilih</h2>
            <span className="rounded-full bg-danger text-white text-sm font-extrabold px-2.5 py-0.5">{queue.length}</span>
          </div>
          <p className="text-sm text-danger mb-4">
            Pencarian mitra otomatis sudah habis untuk segmen berikut. Tugaskan mitra manual langsung dari baris segmen ini, atau coba dispatch lagi.
            SLA penugasan {slaMinutes} menit sejak pembayaran terverifikasi.
          </p>
          <ul className="flex flex-col gap-3">
            {queue.map((seg) => {
              const slaStartAt = new Date(verifiedAtByOrder.get(seg.order_id) ?? seg.dispatch_exhausted_at);
              const age = queueAgeMinutes(slaStartAt, queueNow);
              const state = slaState({ slaStartAt, startsAt: new Date(seg.starts_at), now: queueNow, slaMinutes });
              return (
                <li key={seg.id} className="rounded-control bg-surface border border-line px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                  <div className="flex-1 min-w-0">
                    <Link href={`/admin/pesanan/${seg.order_id}`} className="min-h-[44px] inline-flex items-center font-bold text-ink hover:underline">
                      {seg.orders?.order_number ?? "Pesanan"} — Segmen {seg.segment_index}
                    </Link>
                    <p className="text-sm text-muted">
                      {seg.orders?.patient_name ?? "Pasien"}{seg.orders?.hospitals?.name ? ` · ${seg.orders.hospitals.name}` : ""}
                      {" · mulai "}{new Date(seg.starts_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} WIB
                    </p>
                    <p className="text-sm text-muted">
                      {EXHAUSTED_REASON_LABEL[seg.dispatch_last_reason ?? ""] ?? "Pencarian otomatis tidak menemukan kandidat"}
                      {` · ${seg.dispatch_attempts ?? 0} kali dicoba otomatis`}
                      {(seg.dispatch_escalation_level ?? 0) > 1 ? ` · pengingat eskalasi ${(seg.dispatch_escalation_level ?? 1) - 1} kali` : ""}
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <p className="text-sm font-bold text-danger">Menunggu {formatWaitAge(age)}</p>
                    <p className="text-sm font-medium text-muted">{SLA_LABEL[state]}</p>
                    <div className="mt-2 flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-end">
                      <AdminOrderActionButtons
                        orderId={seg.order_id}
                        status={seg.orders?.status ?? "waiting_mitra"}
                        currentMitraId={seg.orders?.mitra_id ?? null}
                        availableMitras={mitrasWithDispatch}
                        paymentVerified
                        hospital={seg.orders?.hospitals ?? null}
                      />
                      <RetryDispatchButton orderId={seg.order_id} segmentId={seg.id} />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Orders Table (kartu statistik ada di dalam tabel agar ikut live-update) */}
      <AdminOrdersTable
        initialOrders={(orders || []) as unknown as AdminOrderRow[]}
        availableMitras={mitrasWithDispatch}
        slaMinutes={slaMinutes}
      />
    </div>
  );
}




