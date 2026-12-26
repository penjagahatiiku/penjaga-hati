import 'server-only'
import type { createAdminClient } from '@/utils/supabase/admin'
import { syncAuthMetadata } from './sync-metadata'

/**
 * Cabut sesi pengguna yang disuspend (PR-26, Tugas 6.3).
 *
 * Middleware menolak pengguna nonaktif dari app_metadata, tetapi
 * sebelum ini aksi suspend hanya mengubah tabel users, jadi
 * app_metadata lama tetap aktif dan sesi berjalan tidak terputus.
 * Helper ini menyinkronkan is_active ke app_metadata (middleware
 * membacanya segar lewat getUser pada request berikutnya, lalu
 * menghapus cookie sesi) dan memasang ban di Supabase Auth supaya
 * refresh token dan login baru juga ditolak.
 *
 * ponytail: tidak di-export dari file 'use server' agar bukan
 * endpoint publik, sama seperti syncAuthMetadata.
 */

const BAN_DURATION = '876000h'

async function setAccountActive(
  adminClient: ReturnType<typeof createAdminClient>,
  userId: string,
  active: boolean
) {
  const { data: profile } = await adminClient
    .from('users')
    .select('role')
    .eq('id', userId)
    .maybeSingle()

  await syncAuthMetadata(adminClient, userId, {
    role: profile?.role ?? 'user',
    is_active: active,
  })

  try {
    await adminClient.auth.admin.updateUserById(userId, {
      ban_duration: active ? 'none' : BAN_DURATION,
    })
  } catch (err) {
    // Middleware tetap menolak dari app_metadata; ban adalah lapisan
    // kedua untuk refresh token dan login baru.
    console.warn('Gagal mengubah ban akun:', err)
  }
}

export async function revokeSuspendedSession(
  adminClient: ReturnType<typeof createAdminClient>,
  userId: string
) {
  await setAccountActive(adminClient, userId, false)
}

export async function restoreSuspendedSession(
  adminClient: ReturnType<typeof createAdminClient>,
  userId: string
) {
  await setAccountActive(adminClient, userId, true)
}
