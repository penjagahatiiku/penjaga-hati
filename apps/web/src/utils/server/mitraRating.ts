import type { SupabaseClient } from '@supabase/supabase-js'

type AdminClient = SupabaseClient

/**
 * Hitung ulang `average_rating` mitra dari ulasan user yang terpublikasi.
 * Hanya `reviewer_role='user'` yang dihitung — ulasan mitra atas user tidak
 * boleh menaikkan rating mitra sendiri. Status `hidden` dikecualikan,
 * jadi moderasi admin selalu memanggil helper ini sesudah hide/publish.
 */
export async function recalcMitraRating(adminClient: AdminClient, mitraId: string) {
  const { data: reviews } = await adminClient
    .from('reviews')
    .select('rating')
    .eq('mitra_id', mitraId)
    .eq('reviewer_role', 'user')
    .neq('status', 'hidden')

  const rows = reviews ?? []
  const avgRating = rows.length ? rows.reduce((sum, r) => sum + r.rating, 0) / rows.length : null

  await adminClient
    .from('mitras')
    .update({
      average_rating: avgRating === null ? null : Math.round(avgRating * 100) / 100,
      total_reviews: rows.length,
    })
    .eq('id', mitraId)
}
