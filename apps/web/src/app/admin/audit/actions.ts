'use server'

import { requireAdmin } from '@/utils/auth/admin'
import { createAdminClient } from '@/utils/supabase/admin'

export async function getActivityLogAction(limit = 100, offset = 0) {
  const auth = await requireAdmin()
  if ('error' in auth) return { success: false, data: [], error: auth.error }

  const safeLimit = Math.min(Math.max(limit, 1), 200)
  const safeOffset = Math.max(offset, 0)

  const adminClient = createAdminClient()
  const { data, error, count } = await adminClient
    .from('admin_activity_log')
    .select(
      'id, action, resource_type, resource_id, changes, old_values, new_values, created_at, users!admin_activity_log_admin_id_fkey(full_name, email)',
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(safeOffset, safeOffset + safeLimit - 1)

  if (error) return { success: false, data: [], error: 'Log aktivitas gagal dimuat. Coba lagi.' }
  return { success: true, data: data ?? [], total: count ?? 0 }
}
