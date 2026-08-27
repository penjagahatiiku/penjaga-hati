import 'server-only'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'

/**
 * SECURITY: verify current session admin (or owner) role.
 * Required any action using service_role client, bypasses RLS.
 * @param extraRoles additional roles allowed besides admin/owner (e.g. 'keuangan')
 */
export async function requireAdmin(
  ...extraRoles: string[]
): Promise<{ userId: string; role: string } | { error: string }> {
  const supabase = await createClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) return { error: 'Silakan login kembali.' }

  const adminClient = createAdminClient()
  const { data: profile } = await adminClient
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  const role = profile?.role
  if (!role || (role !== 'admin' && role !== 'owner' && !extraRoles.includes(role))) {
    return { error: 'Unauthorized' }
  }
  return { userId: user.id, role }
}
