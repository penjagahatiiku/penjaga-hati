'use server'

import { createAdminClient } from '@/utils/supabase/admin'
import { requireAdmin } from '@/utils/auth/admin'
import { recalcMitraRating } from '@/utils/server/mitraRating'

export async function setReviewStatusAction(reviewId: string, status: 'published' | 'hidden', reason?: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    if (status !== 'published' && status !== 'hidden') return { success: false, error: 'Status tidak valid.' }
    if (status === 'hidden' && (!reason || reason.trim().length < 5)) {
      return { success: false, error: 'Alasan menyembunyikan ulasan wajib diisi, minimal 5 karakter.' }
    }

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('reviews')
      .update({ status })
      .eq('id', reviewId)
      .select('id, mitra_id')
    if (error) throw error
    if (!data?.length) return { success: false, error: 'Ulasan tidak ditemukan.' }

    // Rating tersimpan harus selalu mengikuti moderasi (hide/publish).
    await recalcMitraRating(admin, data[0].mitra_id)

    await admin.from('admin_activity_log').insert({
      admin_id: auth.userId,
      action: status === 'hidden' ? 'hide_review' : 'publish_review',
      resource_type: 'reviews',
      resource_id: reviewId,
      changes: { reason: reason?.trim() ?? null },
    })
    return { success: true }
  } catch {
    return { success: false, error: 'Gagal mengubah status ulasan.' }
  }
}
