import { redirect } from "next/navigation";
import Link from "next/link";
import { createAdminClient } from "@/utils/supabase/admin";
import { requireAdmin } from "@/utils/auth/admin";
import AdminOrdersTable, { type AdminOrderRow } from "./AdminOrdersTable";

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
      hospitals:hospital_id (name, address),
      service_packages:package_id (name, base_price),
      payments (id, status, amount, method, proof_of_transfer_url, created_at)
    `)
    .order("created_at", { ascending: false });

  if (ordersError) throw new Error(`Gagal mengambil data pesanan admin: ${ordersError.message}`);

  const { data: mitras, error: mitrasError } = await adminClient
    .from("mitras")
    .select(`
      id,
      users!mitras_user_id_fkey (
        full_name
      )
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
    .in("status", ["accepted", "accepted_by_mitra", "in_transit", "arrived", "in_progress", "service_done"])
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
    },
  }));

  return (
    <div className="px-6 py-8 lg:px-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-brand-navy tracking-tight">Monitor Seluruh Pesanan</h1>
          <p className="text-slate-500 text-sm mt-1">
            Pantau status layanan pendampingan secara real-time, tetapkan mitra pendamping, dan selesaikan atau batalkan pesanan pelanggan.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full lg:w-auto">
          <Link
            href="/admin/pesanan"
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 font-medium hover:bg-slate-50 hover:border-brand-navy transition-colors shadow-sm"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="text-slate-500"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="7" y1="15" x2="17" y2="15"/></svg>
            Segarkan
          </Link>
        </div>
      </div>

      {/* Orders Table (kartu statistik ada di dalam tabel agar ikut live-update) */}
      <AdminOrdersTable
        initialOrders={(orders || []) as unknown as AdminOrderRow[]}
        availableMitras={mitrasWithDispatch}
        slaMinutes={slaMinutes}
      />
    </div>
  );
}




