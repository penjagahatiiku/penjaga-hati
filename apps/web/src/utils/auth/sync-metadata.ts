import 'server-only'
import type { createAdminClient } from '@/utils/supabase/admin'

/**
 * Sinkronkan role + status akun ke app_metadata (hanya service_role yang bisa
 * menulisnya). Dipakai login/callback agar middleware bisa membaca role dari
 * JWT tanpa query DB.
 *
 * ponytail: helper ini SENGAJA tidak di-export dari file `'use server'`.
 * Export dari server-action file = endpoint publik; fungsi ini menulis
 * `app_metadata.role` via service_role, jadi surface-nya harus tetap internal.
 */
export async function syncAuthMetadata(
  adminClient: ReturnType<typeof createAdminClient>,
  userId: string,
  profile: { role?: string | null; is_active?: boolean | null }
) {
  try {
    await adminClient.auth.admin.updateUserById(userId, {
      app_metadata: {
        role: profile.role ?? 'user',
        is_active: profile.is_active !== false,
      },
    })
  } catch (err) {
    // Non-fatal: middleware masih punya fallback query DB.
    console.warn('Gagal sinkron app_metadata:', err)
  }
}
