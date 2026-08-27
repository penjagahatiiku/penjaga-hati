import 'server-only'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'

/**
 * Resolve the mitra record for the currently authenticated user.
 * SECURITY: never trust a mitraId sent from the client. If claimedMitraId is
 * provided it must match the session's own mitra id, otherwise reject.
 */
export async function resolveMitraId(
  claimedMitraId?: string
): Promise<{ mitraId: string; userId: string } | { error: string }> {
  const supabase = await createClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) return { error: 'Silakan login kembali.' }

  const adminClient = createAdminClient()
  const { data: mitra, error: mitraError } = await adminClient
    .from('mitras')
    .select('id')
    .eq('user_id', user.id)
    .single()

  if (mitraError || !mitra) return { error: 'Profil mitra tidak ditemukan.' }
  if (claimedMitraId && claimedMitraId !== mitra.id) {
    return { error: 'Anda tidak berhak mengakses data mitra lain.' }
  }
  return { mitraId: mitra.id, userId: user.id }
}
