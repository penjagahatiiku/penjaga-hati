import type { SupabaseClient } from '@supabase/supabase-js'

type AdminClient = SupabaseClient

export type MitraReviewSummary = {
  /** Rata-rata rating ulasan terpublikasi, null bila belum ada ulasan. */
  averageRating: number | null
  totalReviews: number
}

/** Ringkasan rating murni dari daftar rating ulasan terpublikasi. */
export function summarizeMitraReviews(
  ratings: ReadonlyArray<number | null | undefined>,
): MitraReviewSummary {
  const valid = ratings.filter((r): r is number => typeof r === 'number' && Number.isFinite(r))
  if (!valid.length) return { averageRating: null, totalReviews: 0 }
  const avg = valid.reduce((sum, r) => sum + r, 0) / valid.length
  return { averageRating: Math.round(avg * 100) / 100, totalReviews: valid.length }
}

/**
 * Rating mitra selalu diturunkan dari tabel reviews (reviewer_role='user',
 * status terpublikasi alias bukan 'hidden', sama seperti RPC
 * get_available_mitras yang dilihat customer). Kolom cache
 * mitras.average_rating bisa basi, jadi tampilan admin tidak boleh
 * membacanya mentah (temuan uji staging 31 Des 2026: admin 0 ulasan,
 * customer melihat ulasan 5 bintang).
 */
export async function getMitraReviewSummary(
  adminClient: AdminClient,
  mitraId: string,
): Promise<MitraReviewSummary> {
  const { data: reviews } = await adminClient
    .from('reviews')
    .select('rating')
    .eq('mitra_id', mitraId)
    .eq('reviewer_role', 'user')
    .neq('status', 'hidden')
  return summarizeMitraReviews((reviews ?? []).map((r) => r.rating))
}

/** Versi batch untuk daftar mitra: satu query untuk semua mitra. */
export async function getMitraReviewSummaries(
  adminClient: AdminClient,
  mitraIds: string[],
): Promise<Map<string, MitraReviewSummary>> {
  const summaries = new Map<string, MitraReviewSummary>()
  if (!mitraIds.length) return summaries
  const { data: reviews } = await adminClient
    .from('reviews')
    .select('mitra_id, rating')
    .in('mitra_id', mitraIds)
    .eq('reviewer_role', 'user')
    .neq('status', 'hidden')
  const byMitra = new Map<string, number[]>()
  for (const review of reviews ?? []) {
    if (!review.mitra_id) continue
    const list = byMitra.get(review.mitra_id) ?? []
    if (typeof review.rating === 'number') list.push(review.rating)
    byMitra.set(review.mitra_id, list)
  }
  for (const mitraId of mitraIds) {
    summaries.set(mitraId, summarizeMitraReviews(byMitra.get(mitraId) ?? []))
  }
  return summaries
}

/**
 * Hitung ulang cache `average_rating` mitra dari ulasan user yang
 * terpublikasi. Hanya `reviewer_role='user'` yang dihitung — ulasan mitra
 * atas user tidak boleh menaikkan rating mitra sendiri. Status `hidden`
 * dikecualikan, jadi moderasi admin selalu memanggil helper ini sesudah
 * hide/publish.
 *
 * Catatan: kolom mitras.total_reviews TIDAK ada di DB. Update lama yang
 * ikut menulisnya selalu gagal diam-diam sehingga average_rating tidak
 * pernah terbarui; jumlah ulasan dihitung dari tabel reviews saat tampil.
 */
export async function recalcMitraRating(adminClient: AdminClient, mitraId: string) {
  const summary = await getMitraReviewSummary(adminClient, mitraId)
  await adminClient
    .from('mitras')
    .update({ average_rating: summary.averageRating })
    .eq('id', mitraId)
}
