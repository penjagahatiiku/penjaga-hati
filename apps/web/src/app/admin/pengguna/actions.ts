'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'
import { restoreSuspendedSession, revokeSuspendedSession } from '@/utils/auth/revoke-session'

/**
 * Get all active users
 */
export async function getPenggunaAction(limit: number = 50, offset: number = 0) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { success: false, data: [], error: 'Silakan login kembali.' }

    const adminClient = createAdminClient()
    const { data: adminUser, error: roleError } = await adminClient.from('users').select('role').eq('id', user.id).single()
    if (roleError) throw roleError
    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') return { success: false, data: [], error: 'Unauthorized' }

    const safeLimit = Math.min(Math.max(limit, 1), 200)
    const safeOffset = Math.max(offset, 0)

    const { data, count, error } = await adminClient
      .from('users')
      .select(`id, full_name, phone, email, created_at, is_active, deleted_at, orders!orders_user_id_fkey(id)`, { count: 'exact' })
      .eq('role', 'user')
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .range(safeOffset, safeOffset + safeLimit - 1)
    if (error) throw error
    return { success: true, data: (data ?? []).map((item) => ({ ...item, total_orders: Array.isArray(item.orders) ? item.orders.length : 0 })), total: count ?? 0, limit: safeLimit, offset: safeOffset }
  } catch (err) {
    console.error('Server Action getPengguna Error:', err)
    return { success: false, data: [], error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengambil data pengguna.' }
  }
}

/**
 * Suspend a user account (soft delete)
 */
export async function suspendUserAction(
  userId: string,
  reason: string,
  duration?: number
) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: 'Login required' }
    }

    const adminClient = createAdminClient()

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: 'Unauthorized - admin or owner only' }
    }

    // Validate input
    if (!userId || !reason || reason.length < 5) {
      return { success: false, error: 'Invalid input - reason required (min 5 chars)' }
    }

    // Suspend the user
    const { error: updateError } = await adminClient
      .from('users')
      .update({
        is_active: false,
        deleted_at: new Date().toISOString()
      })
      .eq('id', userId)

    if (updateError) throw updateError

    // Cabut sesi berjalan, bukan hanya tandai nonaktif (PR-26).
    await revokeSuspendedSession(adminClient, userId)

    // Log to audit trail
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'suspend_user',
      resource_type: 'user',
      resource_id: userId,
      old_values: { is_active: true, deleted_at: null },
      new_values: { is_active: false, deleted_at: new Date().toISOString() },
      changes: { reason, duration: duration || null }
    })

    revalidatePath('/admin/pengguna')
    revalidatePath('/admin/dashboard')

    return { success: true }
  } catch (err) {
    console.error('Suspend User Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menggantung akun.' }
  }
}

/**
 * Reactivate a suspended user
 */
export async function reactivateUserAction(userId: string) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: 'Login required' }
    }

    const adminClient = createAdminClient()

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: 'Unauthorized' }
    }

    // Reactivate user
    const { error: updateError } = await adminClient
      .from('users')
      .update({
        is_active: true,
        deleted_at: null
      })
      .eq('id', userId)

    if (updateError) throw updateError

    await restoreSuspendedSession(adminClient, userId)

    // Log action
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'unsuspend_user',
      resource_type: 'user',
      resource_id: userId,
      old_values: { is_active: false },
      new_values: { is_active: true }
    })

    revalidatePath('/admin/pengguna')

    return { success: true }
  } catch (err) {
    console.error('Reactivate User Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengaktifkan kembali akun.' }
  }
}

/**
 * Get all deleted/suspended users
 */
export async function getDeletedUsersAction(limit: number = 50, offset: number = 0) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: 'Login required', data: [] }
    }

    const adminClient = createAdminClient()

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: 'Unauthorized', data: [] }
    }

    const { data, count, error } = await adminClient
      .from('users')
      .select('id, full_name, email, phone, deleted_at, created_at', { count: 'exact' })
      .not('deleted_at', 'is', null)
      .order('deleted_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) throw error

    return { success: true, data: data || [], count: count || 0 }
  } catch (err) {
    console.error('Get Deleted Users Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan."), data: [] }
  }
}

