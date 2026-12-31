import { createAdminClient } from "@/utils/supabase/admin";
import { redirect } from "next/navigation";
import { requireOwner } from "@/utils/auth/admin";
import UserActionButtons from "./UserActionButtons";
import { User, Mail, Phone, Calendar } from "lucide-react";
import { ErrorState } from "@/components/ui/States";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { buttonClass } from "@/components/ui/Button";

export const revalidate = 0;

type UserRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  is_active: boolean;
  created_at: string;
};

type OrderRow = { id: string; user_id: string | null; status: string | null };
type OrderStat = { total: number; completed: number };

export default async function OwnerPenggunaPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string; filter?: string }>;
}) {
  const auth = await requireOwner();
  if ("error" in auth) redirect(auth.error === "Unauthorized" ? "/user/dashboard" : "/auth/login");
  const ownerId = auth.userId;

  const adminClient = createAdminClient();

  // Get search params
  const resolvedParams = await searchParams;
  const query = resolvedParams.query || "";
  const filter = resolvedParams.filter || "all";

  // Fetch users with role='user'
  const { data: users, error: usersError } = await adminClient
    .from("users")
    .select("id, full_name, email, phone, is_active, created_at")
    .eq("role", "user")
    .order("created_at", { ascending: false });

  if (usersError) {
    console.error("Gagal mengambil data pelanggan:", usersError);
  }

  // Fetch orders to calculate total orders per user
  const { data: orders } = await adminClient
    .from("orders")
    .select("id, user_id, status");

  // Calculate order stats in memory
  const orderStats = ((orders || []) as OrderRow[]).reduce((acc: Record<string, OrderStat>, order: OrderRow) => {
    if (!order.user_id) return acc;
    if (!acc[order.user_id]) {
      acc[order.user_id] = { total: 0, completed: 0 };
    }
    acc[order.user_id].total += 1;
    if (order.status === "completed") {
      acc[order.user_id].completed += 1;
    }
    return acc;
  }, {});

  // Apply search query and filter
  const filteredUsers = ((users || []) as UserRow[]).filter((u: UserRow) => {
    const nameMatch = u.full_name?.toLowerCase().includes(query.toLowerCase());
    const emailMatch = u.email?.toLowerCase().includes(query.toLowerCase());
    const phoneMatch = u.phone?.includes(query);
    const queryMatch = nameMatch || emailMatch || phoneMatch;

    if (filter === "active") {
      return queryMatch && u.is_active;
    } else if (filter === "suspended") {
      return queryMatch && !u.is_active;
    }

    return queryMatch;
  });

  return (
    <div className="p-6 lg:p-8 flex flex-col gap-8 max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-ink tracking-tight">Pengguna</h1>
        <p className="text-muted text-sm mt-1">
          Pantau seluruh akun pelanggan platform Penjaga Hati dan kelola status pemblokiran akses mereka.
        </p>
      </div>

      {/* Toolbar / Search & Filter */}
      <div className="bg-white rounded-3xl p-5 border border-line shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <form className="flex items-center gap-2 w-full md:max-w-md">
          <input
            type="text"
            name="query"
            defaultValue={query}
            placeholder="Cari pelanggan berdasarkan nama, email, atau telp..."
            className="flex-1 rounded-2xl border border-line px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-evergreen/20 focus:border-brand-evergreen transition-all"
          />
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <button type="submit" className="px-5 py-3 rounded-2xl bg-brand-navy text-white font-bold text-sm hover:bg-brand-strong transition-colors cursor-pointer">
            Cari
          </button>
        </form>

        {/* Filter Quick Switcher */}
        <div className="flex items-center gap-1 bg-page p-1 rounded-2xl border border-line/50 self-start md:self-auto">
          {[
            { label: "Semua", value: "all" },
            { label: "Aktif", value: "active" },
            { label: "Ditangguhkan", value: "suspended" }
          ].map((item) => {
            const isActive = filter === item.value;
            return (
              <a
                key={item.value}
                href={`?filter=${item.value}${query ? `&query=${encodeURIComponent(query)}` : ""}`}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                  isActive
                    ? "bg-white text-ink shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </div>
      </div>

      {/* Users Table */}
      {usersError ? (
        <ErrorState
          title="Daftar pelanggan gagal dimuat"
          description="Data pelanggan tidak bisa diambil dari server, jadi daftar ini belum tentu kosong. Muat ulang halaman sebelum menangguhkan atau mengaktifkan akun mana pun."
          action={
            <a href="/owner/pengguna" className={buttonClass("secondary")}>
              Muat Ulang
            </a>
          }
        />
      ) : (
      <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-page/50 text-[13px] font-black uppercase tracking-wider text-muted">
                <th className="px-6 py-4">Nama Pelanggan</th>
                <th className="px-6 py-4">Kontak</th>
                <th className="px-6 py-4">Tanggal Terdaftar</th>
                <th className="px-6 py-4">Riwayat Pesanan</th>
                <th className="px-6 py-4">Status Akun</th>
                <th className="px-6 py-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((u: UserRow) => {
                  const stats = orderStats[u.id] || { total: 0, completed: 0 };
                  return (
                    <tr key={u.id} className="hover:bg-page/30 transition-colors">
                      {/* Name */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-page flex items-center justify-center text-muted shrink-0">
                            <User size={18} />
                          </div>
                          <span className="font-bold text-muted">{u.full_name || 'Tanpa Nama'}</span>
                        </div>
                      </td>

                      {/* Contact */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1 text-sm">
                          <span className="flex items-center gap-1.5 text-muted font-medium">
                            <Mail size={12} className="text-muted" /> {u.email || '-'}
                          </span>
                          <span className="flex items-center gap-1.5 text-muted font-medium">
                            <Phone size={12} className="text-muted" /> {u.phone || '-'}
                          </span>
                        </div>
                      </td>

                      {/* Date Joined */}
                      <td className="px-6 py-4 text-sm font-semibold text-muted">
                        <span className="flex items-center gap-1.5">
                          <Calendar size={12} className="text-muted" />
                          {new Date(u.created_at).toLocaleDateString("id-ID", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </span>
                      </td>

                      {/* Orders summary */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-4 text-sm font-bold">
                          <span className="flex flex-col">
                            <span className="text-ink">{stats.total}</span>
                            <span className="text-[13px] text-muted font-normal mt-0.5">Total Pesanan</span>
                          </span>
                          <span className="flex flex-col">
                            <span className="text-success">{stats.completed}</span>
                            <span className="text-[13px] text-muted font-normal mt-0.5">Selesai</span>
                          </span>
                        </div>
                      </td>

                      {/* Account status */}
                      <td className="px-6 py-4">
                        <StatusBadge
                          label={u.is_active ? "Aktif" : "Ditangguhkan"}
                          tone={u.is_active ? "success" : "danger"}
                        />
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end">
                          <UserActionButtons
                            userName={u.full_name || "pengguna ini"}
                            userId={u.id}
                            isActive={u.is_active}
                            ownerId={ownerId}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-12 text-muted text-sm font-semibold">
                    Tidak ada data pelanggan ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}

