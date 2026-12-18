'use server'

import { createAdminClient } from '@/utils/supabase/admin'
import { requireAdmin } from '@/utils/auth/admin'

export async function setReviewStatusAction(reviewId: string, status: 'published' | 'hidden') {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    if (status !== 'published' && status !== 'hidden') return { success: false, error: 'Status tidak valid.' }

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('reviews')
      .update({ status })
      .eq('id', reviewId)
      .select('id')
    if (error) throw error
    if (!data?.length) return { success: false, error: 'Ulasan tidak ditemukan.' }

    await admin.from('admin_activity_log').insert({
      admin_id: auth.userId,
      action: status === 'hidden' ? 'hide_review' : 'publish_review',
      resource_type: 'reviews',
      resource_id: reviewId,
    })
    return { success: true }
  } catch {
    return { success: false, error: 'Gagal mengubah status ulasan.' }
  }
}
