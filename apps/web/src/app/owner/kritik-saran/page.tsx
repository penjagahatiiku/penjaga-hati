import { createAdminClient } from "@/utils/supabase/admin";
import { redirect } from "next/navigation";
import { requireOwner } from "@/utils/auth/admin";
import ReviewsClient from "./ReviewsClient";
import { ErrorState } from "@/components/ui/States";
import { buttonClass } from "@/components/ui/Button";

export const revalidate = 0; // Don't cache reviews page to show live updates

export default async function OwnerReviewsPage() {
  const auth = await requireOwner();
  if ("error" in auth) redirect(auth.error === "Unauthorized" ? "/user/dashboard" : "/auth/login");

  const adminClient = createAdminClient();
  let loadError = false;
  let reviews: { id: string; rating: number; comment: string; status: string | null; created_at: string; users: { full_name: string | null } | null; mitras: { users: { full_name: string | null } | null } | null }[] = [];

  try {
    const { data, error } = await adminClient
      .from('reviews')
      .select(`
        id,
        rating,
        comment,
        status,
        created_at,
        users:user_id (full_name),
        mitras:mitra_id (users (full_name))
      `)
      .order('created_at', { ascending: false });

    if (error) throw error;
    reviews = (data ?? []).map((r) => ({
      ...r,
      comment: r.comment ?? "",
      users: Array.isArray(r.users) ? (r.users[0] ?? null) : r.users,
      mitras: Array.isArray(r.mitras) ? (r.mitras[0] ? { users: Array.isArray(r.mitras[0].users) ? (r.mitras[0].users[0] ?? null) : r.mitras[0].users } : null) : r.mitras,
    }));
  } catch (err) {
    console.error("Error fetching reviews for owner:", err);
    loadError = true;
    reviews = [];
  }

  return (
    <div className="p-6 lg:p-8 flex flex-col gap-8 max-w-7xl mx-auto">
      <div>
        <h1 className="text-3xl font-black text-brand-navy tracking-tight">Kritik &amp; Saran Pelanggan</h1>
        <p className="text-muted text-sm mt-1">
          Pantau kepuasan pelanggan, ulasan kinerja pendamping mitra, serta umpan balik layanan.
        </p>
      </div>

      {loadError ? (
        <ErrorState
          title="Ulasan gagal dimuat"
          description="Data kritik dan saran tidak bisa diambil dari server, jadi daftar ini belum tentu kosong dan rata-rata rating belum bisa dibaca. Muat ulang halaman."
          action={
            <a href="/owner/kritik-saran" className={buttonClass("secondary")}>
              Muat Ulang
            </a>
          }
        />
      ) : (
        <ReviewsClient initialReviews={reviews} />
      )}
    </div>
  );
}

