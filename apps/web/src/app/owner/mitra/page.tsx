import { createAdminClient } from "@/utils/supabase/admin";
import { redirect } from "next/navigation";
import { requireOwner } from "@/utils/auth/admin";
import MitraActionButtons from "./MitraActionButtons";
import { isMitraVerified } from "@/utils/server/mitraDocuments";
import { getMitraReviewSummaries } from "@/utils/server/mitraRating";
import { Star, UserCircle2 } from "lucide-react";
import { ErrorState } from "@/components/ui/States";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { buttonClass } from "@/components/ui/Button";

export const revalidate = 0;

type OwnerMitraRow = {
  id: string; is_verified: boolean | null; verified_effective?: boolean; total_reviews?: number;
  bank_name?: string | null; bank_account_number?: string | null; bank_account_name?: string | null;
  bio: string | null; experience: string | null;
  specializations: string[] | null; rating: number | null; total_orders_completed: number | null;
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

  // Fetch all mitras. Kolom skema adalah specializations (text[]) dan
  // mitras tidak punya created_at; memilih specialization/created_at
  // membuat PostgREST menolak seluruh query dan daftar selalu kosong
  // (audit UI 31 Des 2026 D-K1).
  const { data: mitras, error } = await adminClient
    .from("mitras")
    .select("id, is_verified, bio, experience, specializations, rating, total_orders_completed, bank_name, bank_account_number, bank_account_name, users (id, full_name, email, phone, is_active)")
    .order("id", { ascending: true });

  if (error) {
    console.error("Gagal mengambil data mitra:", error);
  }

  // Label terverifikasi + rating diturunkan dari dokumen dan reviews
  // terpublikasi, sama seperti daftar mitra admin (temuan 31 Des 2026).
  const mitraRows = (mitras || []) as unknown as OwnerMitraRow[];
  const mitraIds = mitraRows.map((m) => m.id);
  const [{ data: mitraDocs }, reviewSummaries] = await Promise.all([
    mitraIds.length
      ? adminClient.from("mitra_documents")
          .select("mitra_id, document_type, verification_status, expires_at")
          .in("mitra_id", mitraIds)
      : Promise.resolve({ data: [] }),
    getMitraReviewSummaries(adminClient, mitraIds),
  ]);
  const allMitras = mitraRows.map((m) => ({
    ...m,
    verified_effective: isMitraVerified(
      m.is_verified,
      (mitraDocs ?? []).filter((doc) => doc.mitra_id === m.id),
      m,
    ),
    rating: reviewSummaries.get(m.id)?.averageRating ?? null,
    total_reviews: reviewSummaries.get(m.id)?.totalReviews ?? 0,
  }));
  const filteredMitras = allMitras.filter((m) => {
    const user = Array.isArray(m.users) ? m.users[0] : m.users;
    if (!user) return false;

    // Search query match
    const nameMatch = user.full_name?.toLowerCase().includes(query.toLowerCase());
    const emailMatch = user.email?.toLowerCase().includes(query.toLowerCase());
    const queryMatch = nameMatch || emailMatch;

    // Filter match
    if (filter === "pending") {
      return queryMatch && !m.verified_effective;
    } else if (filter === "verified") {
      return queryMatch && m.verified_effective && user.is_active;
    } else if (filter === "suspended") {
      return queryMatch && !user.is_active;
    }

    return queryMatch;
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-ink tracking-tight">Mitra</h1>
        <p className="text-muted text-sm mt-1">
          Sama seperti daftar mitra admin: verifikasi dokumen, ketersediaan, dan detail per mitra.
        </p>
      </div>

      {/* Toolbar / Search & Filter */}
      <div className="bg-surface rounded-hero p-5 border border-line  flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Search */}
        <form className="flex items-center gap-2 w-full md:max-w-md">
          <input
            type="text"
            name="query"
            defaultValue={query}
            placeholder="Cari mitra berdasarkan nama atau email..."
            className="min-h-[48px] flex-1 rounded-control border border-line px-4 py-3 text-base focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors"
          />
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <button type="submit" className="min-h-[44px] px-5 py-3 rounded-card bg-brand-deep text-white font-bold text-sm hover:bg-brand-strong transition-colors cursor-pointer">
            Cari
          </button>
        </form>

        {/* Filter Quick Switcher */}
        <div className="flex items-center gap-1 bg-page p-1 rounded-card border border-line/50 self-start md:self-auto">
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
                href={`?filter=${item.value}${query ? `&query=${encodeURIComponent(query)}` : ""}`}
                className={`min-h-[44px] inline-flex items-center px-4 py-2 rounded-tile text-sm font-bold transition-colors ${
                  isActive
                    ? "bg-brand text-white"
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
      {error ? (
        <ErrorState
          title="Daftar mitra gagal dimuat"
          description="Data mitra tidak bisa diambil dari server, jadi daftar ini belum tentu kosong. Muat ulang halaman; bila tetap gagal, periksa koneksi database sebelum mengambil keputusan verifikasi."
          action={
            <a href="/owner/mitra" className={buttonClass("secondary")}>
              Muat Ulang
            </a>
          }
        />
      ) : (
      <div className="bg-surface rounded-card border border-line overflow-hidden">
        <div className="table-scroll max-w-full">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-line bg-page/50 text-[13px] font-extrabold uppercase tracking-wider text-muted">
                <th className="px-6 py-4">Nama dan Kontak</th>
                <th className="px-6 py-4">Keahlian dan Pengalaman</th>
                <th className="px-6 py-4">Status dan Ulasan</th>
                <th className="px-6 py-4">Biografi Singkat</th>
                <th className="px-6 py-4 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-sm">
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
                          <span className="font-semibold text-muted text-sm">{m.specializations?.length ? m.specializations.join(', ') : 'Umum'}</span>
                          <span className="text-sm text-muted mt-1">{m.experience || 0} tahun pengalaman</span>
                        </div>
                      </td>

                      {/* Status dan Ulasan */}
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1.5">
                          {/* Badges */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge
                              label={m.verified_effective ? "Terverifikasi" : "Menunggu Verifikasi"}
                              tone={m.verified_effective ? "success" : "warning"}
                            />
                            <StatusBadge
                              label={user.is_active ? "Aktif" : "Ditangguhkan"}
                              tone={user.is_active ? "brand" : "danger"}
                            />
                          </div>

                          {/* Rating and Orders */}
                          <div className="flex items-center gap-2 text-sm text-muted font-medium">
                            <span className="flex items-center gap-0.5 text-warning font-bold">
                              <Star size={12} fill="currentColor" /> {m.rating ?? "Belum ada"} ({m.total_reviews ?? 0} ulasan)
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
                          <a href={`/admin/mitra/${m.id}`} className="inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft">
                            Lihat Detail Mitra
                          </a>
                          <MitraActionButtons
                            mitraName={user.full_name || "mitra ini"}
                            mitraId={m.id}
                            userId={user.id}
                            isVerified={m.verified_effective ?? false}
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
      )}
    </div>
  );
}
