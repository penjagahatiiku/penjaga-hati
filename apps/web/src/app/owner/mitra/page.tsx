import { createAdminClient } from "@/utils/supabase/admin";
import { redirect } from "next/navigation";
import { requireOwner } from "@/utils/auth/admin";
import MitraActionButtons from "./MitraActionButtons";
import { Star, ShieldAlert, ShieldCheck, CheckCircle2, UserCircle2, Clock } from "lucide-react";

export const revalidate = 0;

type OwnerMitraRow = {
  id: string; is_verified: boolean | null; bio: string | null; experience: string | null;
  specialization: string | null; rating: number | null; total_orders_completed: number | null;
  users: { id: string; full_name: string | null; email: string | null; phone: string | null; is_active: boolean | null } | { id: string; full_name: string | null; email: string | null; phone: string | null; is_active: boolean | null }[] | null;
};

export default async function OwnerMitraPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string; filter?: string }>;
}) {
  const auth = await requireOwner();
  if ("error" in auth) redirect(auth.error === "Unauthorized" ? "/user/dashboard" : "/auth/login");
  const ownerId = auth.userId;

  const adminClient = createAdminClient();

  // Get parameters
  const resolvedParams = await searchParams;
  const query = resolvedParams.query || "";
  const filter = resolvedParams.filter || "all";

  // Fetch all mitras
  const { data: mitras, error } = await adminClient
    .from("mitras")
    .select("id, is_verified, bio, experience, specialization, rating, total_orders_completed, users (id, full_name, email, phone, is_active)")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Gagal mengambil data mitra:", error);
  }

  // Filter and search mitras in memory
  const allMitras = (mitras || []) as unknown as OwnerMitraRow[];
  const filteredMitras = allMitras.filter((m) => {
    const user = Array.isArray(m.users) ? m.users[0] : m.users;
    if (!user) return false;

    // Search query match
    const nameMatch = user.full_name?.toLowerCase().includes(query.toLowerCase());
    const emailMatch = user.email?.toLowerCase().includes(query.toLowerCase());
    const queryMatch = nameMatch || emailMatch;

    // Filter match
    if (filter === "pending") {
      return queryMatch && !m.is_verified;
    } else if (filter === "verified") {
      return queryMatch && m.is_verified && user.is_active;
    } else if (filter === "suspended") {
      return queryMatch && !user.is_active;
    }

    return queryMatch;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-black text-ink tracking-tight">Mitra</h1>
        <p className="text-muted text-sm mt-1">
          Sama seperti daftar mitra admin: verifikasi dokumen, ketersediaan, dan detail per mitra.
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
            placeholder="Cari mitra berdasarkan nama atau email..."
            className="flex-1 rounded-2xl border border-line px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-evergreen/20 focus:border-brand-evergreen transition-all"
          />
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <button type="submit" className="px-5 py-3 rounded-2xl bg-brand-navy text-white font-bold text-sm hover:bg-page transition-colors cursor-pointer">
            Cari
          </button>
        </form>

        {/* Filter Quick Switcher */}
        <div className="flex items-center gap-1 bg-page p-1 rounded-2xl border border-line/50 self-start md:self-auto">
          {[
            { label: "Semua", value: "all" },
            { label: "Menunggu Verifikasi", value: "pending" },
            { label: "Aktif", value: "verified" },
            { label: "Ditangguhkan", value: "suspended" }
          ].map((item) => {
            const isActive = filter === item.value;
            return (
              <a
                key={item.value}
                href={`?filter=${item.value}${query ? `&query=${query}` : ""}`}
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

      {/* Mitra List Grid/Table */}
      <div className="bg-white rounded-3xl border border-line shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-page/50 text-[13px] font-black uppercase tracking-wider text-muted">
                <th className="px-6 py-4">Nama dan Kontak</th>
                <th className="px-6 py-4">Keahlian dan Pengalaman</th>
                <th className="px-6 py-4">Status dan Ulasan</th>
                <th className="px-6 py-4">Biografi Singkat</th>
                <th className="px-6 py-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredMitras.length > 0 ? (
                filteredMitras.map((m) => {
                  const user = Array.isArray(m.users) ? m.users[0] : m.users;
                  if (!user) return null;
                  return (
                    <tr key={m.id} className="hover:bg-page/30 transition-colors">
                      {/* Name & Contact */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-page flex items-center justify-center text-muted shrink-0">
                            <UserCircle2 size={24} />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-muted text-sm truncate">{user.full_name}</span>
                            <span className="text-sm text-muted truncate mt-0.5">{user.email || 'Tidak ada email'}</span>
                            <span className="text-sm text-muted truncate mt-0.5">{user.phone || 'Tidak ada telp'}</span>
                          </div>
                        </div>
                      </td>

                      {/* Specialization & Experience */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-muted text-sm">{m.specialization || 'Umum'}</span>
                          <span className="text-sm text-muted mt-1">{m.experience || 0} tahun pengalaman</span>
                        </div>
                      </td>

                      {/* Status dan Ulasan */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1.5">
                          {/* Badges */}
                          <div className="flex items-center gap-1.5">
                            {/* Verification Badge */}
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                              m.is_verified 
                                ? 'bg-success/10 text-success' 
                                : 'bg-warning/10 text-warning animate-pulse'
                            }`}>
                              {m.is_verified ? <ShieldCheck size={10} /> : <Clock size={10} />}
                              {m.is_verified ? 'Terverifikasi' : 'Menunggu'}
                            </span>

                            {/* Active Status Badge */}
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                              user.is_active 
                                ? 'bg-brand-navy/10 text-ink' 
                                : 'bg-rose-500/10 text-rose-600'
                            }`}>
                              {user.is_active ? <CheckCircle2 size={10} /> : <ShieldAlert size={10} />}
                              {user.is_active ? 'Aktif' : 'Suspended'}
                            </span>
                          </div>

                          {/* Rating and Orders */}
                          <div className="flex items-center gap-2 text-sm text-muted font-medium">
                            <span className="flex items-center gap-0.5 text-warning font-bold">
                              <Star size={12} fill="currentColor" /> {m.rating || "0.0"}
                            </span>
                            <span>•</span>
                            <span>{m.total_orders_completed || 0} Selesai</span>
                          </div>
                        </div>
                      </td>

                      {/* Bio */}
                      <td className="px-6 py-4 max-w-xs">
                        <p className="text-sm text-muted line-clamp-2 leading-relaxed" title={m.bio ?? undefined}>
                          {m.bio || 'Tidak ada deskripsi biografi.'}
                        </p>
                      </td>

                      {/* Action buttons client mount */}
                      <td className="px-6 py-4 text-right">
                        <div className="flex flex-col items-end gap-2">
                          <a href={`/admin/mitra/${m.id}`} className="inline-flex min-h-[44px] items-center rounded-control border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft">
                            Lihat Detail Mitra
                          </a>
                          <MitraActionButtons
                            mitraId={m.id}
                            userId={user.id}
                            isVerified={m.is_verified ?? false}
                            isActive={user.is_active ?? false}
                            ownerId={ownerId}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="text-center py-12 text-muted text-sm font-semibold">
                    Tidak ada data mitra pendamping ditemukan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
