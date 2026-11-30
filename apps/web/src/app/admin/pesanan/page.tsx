import { createAdminClient } from "@/utils/supabase/admin";
import AdminOrdersTable from "./AdminOrdersTable";

export const revalidate = 0; // Fetch real-time data on every request

export default function AdminPesananPage() {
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
          <button className="flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-700 font-medium hover:bg-slate-50 hover:border-brand-navy transition-colors shadow-sm">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="text-slate-500"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="7" y1="15" x2="17" y2="15"/></svg>
            Segarkan
          </button>
          <a href="/admin/pesanan/new" className="flex items-center gap-2 px-5 py-2 rounded-lg bg-brand-navy text-white text-sm font-medium shadow-sm hover:bg-blue-900 transition-colors">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Pesanan Baru
          </a>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {[{
          label: "Menunggu / Butuh Mitra",
          value: orders.filter((o) => ["pending_payment", "waiting_mitra"].includes(o.status)).length,
          color: "text-amber-600 bg-amber-50 border-amber-200",
          icon: "🕒",
        }, {
          label: "Sedang Berlangsung",
          value: orders.filter((o) => ["accepted", "in_transit", "arrived", "in_progress", "service_done"].includes(o.status)).length,
          color: "text-blue-600 bg-blue-50 border-blue-200",
          icon: "🟢",
        }, {
          label: "Selesai",
          value: orders.filter((o) => o.status === "completed").length,
          color: "text-green-600 bg-green-50 border-green-200",
          icon: "✅",
        }, {
          label: "Dibatalkan",
          value: orders.filter((o) => o.status === "cancelled").length,
          color: "text-red-600 bg-red-50 border-red-200",
          icon: "❌",
        }].map((item, idx) => (
          <div key={idx} className={`bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between hover:shadow-md transition-shadow group`}>
            <div className="flex flex-col">
              <span className="text-[10px] font-semibold uppercase text-gray-400 tracking-wider">{item.label}</span>
              <span className="text-3xl font-black text-brand-navy mt-1">{item.value}</span>
            </div>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center border ${item.color} group-hover:scale-110 transition-transform`}>
              <span className="text-xl">{item.icon}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Orders Table */}
      <AdminOrdersTable
        initialOrders={orders || []}
        availableMitras={mitras || []}
      />
    </div>
  );
}
