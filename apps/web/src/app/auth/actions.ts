'use server'

import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import crypto from 'crypto'

/**
 * SECURITY NOTES (audit 2026-09-07):
 * - B1: role TIDAK PERNAH dibaca dari user_metadata (bisa ditulis sendiri oleh
 *   user via supabase.auth.updateUser). Auto-create profile selalu role 'user'.
 *   Upgrade role hanya lewat admin action ber-guard.
 * - M1: akun dengan is_active = false (suspend) ditolak saat login.
 * - M2: rate limiting login per email (DB-backed, lihat migration session16).
 * - M3: role disinkronkan ke app_metadata saat login supaya middleware bisa
 *   membaca dari JWT tanpa query DB (app_metadata tidak bisa ditulis klien).
 */

const MAX_FAILED_LOGINS = 5
const LOCKOUT_WINDOW_SECONDS = 15 * 60

/** Ambil IP klien dari header proxy (Vercel/Cloudflare/Laragon). */
async function clientIp(): Promise<string | null> {
  const h = await headers()
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || null
}

/**
 * Sinkronkan role + status akun ke app_metadata (hanya service_role yang bisa
 * menulisnya). Dipakai oleh login() dan auth/callback agar middleware bisa
 * membaca role dari JWT tanpa query DB.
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

export async function verifyAndGetUserRole() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: 'Sesi telah berakhir. Silakan login kembali.' }
  }

  const adminClient = createAdminClient()

  // Cari profile lewat admin client (bypass RLS).
  const { data: found, error: dbError } = await adminClient
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single()
  let profile = found

  if (dbError || !profile) {
    console.log(`Profile missing in public.users for user ${user.id} (${user.email}). Auto-creating on the fly...`)

    // B1 SECURITY: role auto-create SELALU 'user'. user_metadata tidak dipercaya.
    const securityToken = user.user_metadata?.security_token || crypto.randomUUID()
    const fullName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Pengguna Baru'
    const phone = user.user_metadata?.phone || null

    const { data: newProfile, error: insertError } = await adminClient
      .from('users')
      .insert({
        id: user.id,
        email: user.email,
        full_name: fullName,
        phone: phone,
        role: 'user',
        security_token: securityToken,
        is_active: true,
      })
      .select()
      .single()

    if (insertError) {
      console.error('Gagal auto-insert profile:', insertError)
      return { success: false, error: 'Sinkronisasi database gagal.' }
    }
    profile = newProfile

    // Simpan security_token ke metadata (token acak, bukan data sensitif).
    try {
      await adminClient.auth.admin.updateUserById(user.id, {
        user_metadata: { ...user.user_metadata, security_token: securityToken },
      })
    } catch (authErr) {
      console.warn('Could not save security_token to auth metadata during auto-creation:', authErr)
    }
  }

  const role = profile?.role?.toLowerCase() || 'user'
  return { success: true, role, user, profile }
}

export async function login(formData: FormData) {
  const supabase = await createClient()

  const email = (formData.get('email') as string).replace(/"/g, '').trim().toLowerCase()
  const password = formData.get('password') as string

  const adminClient = createAdminClient()

  // ── M2: rate limiting per email ──────────────────────────────────────────
  try {
    const { data: failCount } = await adminClient.rpc('count_failed_login_attempts', {
      p_email: email,
      p_window_seconds: LOCKOUT_WINDOW_SECONDS,
    })
    if (Number(failCount ?? 0) >= MAX_FAILED_LOGINS) {
      await adminClient.rpc('record_login_attempt', {
        p_email: email,
        p_success: false,
        p_ip: await clientIp(),
      })
      redirect('/auth/login?error=' + encodeURIComponent('Terlalu banyak percobaan login. Coba lagi dalam 15 menit.'))
    }
  } catch (rateErr) {
    // RPC belum ada (migration belum dijalankan) → jangan blokir login.
    console.warn('Rate limit check dilewati:', rateErr)
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    try {
      await adminClient.rpc('record_login_attempt', {
        p_email: email,
        p_success: false,
        p_ip: await clientIp(),
      })
    } catch { /* abaikan */ }

    let errorMessage = 'Terjadi kesalahan saat login'
    if (error.message.includes('Invalid login credentials')) {
      errorMessage = 'Email belum terdaftar atau password salah'
    } else if (error.message.includes('Email not confirmed')) {
      errorMessage = 'Silakan konfirmasi email Anda terlebih dahulu'
    }
    redirect('/auth/login?error=' + encodeURIComponent(errorMessage))
  }

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login?error=' + encodeURIComponent('Sesi tidak valid. Silakan coba lagi.'))
  }

  // Sinkron / pastikan profile ada.
  const result = await verifyAndGetUserRole()
  if (!result.success) {
    await supabase.auth.signOut()
    redirect('/auth/login?error=' + encodeURIComponent(result.error ?? 'Sinkronisasi profil gagal.'))
  }

  // ── M1: akun suspend / nonaktif ditolak ─────────────────────────────────
  if (result.profile?.is_active === false) {
    await supabase.auth.signOut()
    redirect('/auth/login?error=' + encodeURIComponent('Akun Anda dinonaktifkan. Hubungi admin.'))
  }

  // Catat keberhasilan (reset counter kegagalan).
  try {
    await adminClient.rpc('record_login_attempt', {
      p_email: email,
      p_success: true,
      p_ip: await clientIp(),
    })
  } catch { /* abaikan */ }

  revalidatePath('/', 'layout')

  const securityToken = crypto.randomUUID()

  // Simpan token rotasi ke DB + metadata.
  try {
    await adminClient.from('users').update({ security_token: securityToken }).eq('id', user.id)
  } catch (dbErr) {
    console.warn('Could not save security_token to public.users table:', dbErr)
  }

  // ── M3: sinkron role ke app_metadata (dipakai middleware tanpa query DB) ──
  await syncAuthMetadata(adminClient, user.id, result.profile ?? {})

  try {
    await adminClient.auth.admin.updateUserById(user.id, {
      user_metadata: { ...user.user_metadata, security_token: securityToken },
    })
  } catch (authErr) {
    console.warn('Could not save security_token to auth metadata:', authErr)
  }

  const role = result.role || 'user'
  if (role === 'admin') {
    redirect('/admin/dashboard')
  } else if (role === 'mitra') {
    redirect('/mitra/dashboard')
  } else if (role === 'owner') {
    redirect('/owner/dashboard')
  } else {
    redirect('/user/dashboard')
  }
}

export async function signup(formData: FormData) {
  const supabase = await createClient()

  const email = (formData.get('email') as string).replace(/"/g, '').trim().toLowerCase()
  const password = formData.get('password') as string
  const fullName = (formData.get('fullName') as string || '').trim()
  const phone = (formData.get('phone') as string || '').trim()

  // SECURITY CHECK: Block public registration for internal domains
  if (email.endsWith('@penjagahati.com')) {
    redirect('/auth/register?error=' + encodeURIComponent('Registrasi dengan domain internal tidak diizinkan. Hubungi admin.'))
  }

  // Validasi dasar sisi server (Zod belum dipakai di form ini — minimal guard).
  if (!fullName || fullName.length < 3) {
    redirect('/auth/register?error=' + encodeURIComponent('Nama lengkap minimal 3 karakter.'))
  }
  if (!/^[0-9+\-\s]{8,15}$/.test(phone)) {
    redirect('/auth/register?error=' + encodeURIComponent('Nomor WhatsApp tidak valid (8-15 digit).'))
  }

  // 1. Daftar ke Supabase Auth
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email,
    password,
  })

  if (authError) {
    let errorMessage = 'Terjadi kesalahan saat mendaftar'
    if (authError.message.includes('User already registered')) {
      errorMessage = 'Email ini sudah terdaftar. Silakan login.'
    } else if (authError.message.includes('Password should be at least')) {
      errorMessage = 'Password terlalu pendek. Minimal 6 karakter.'
    } else {
      errorMessage = authError.message // fallback
    }
    redirect('/auth/register?error=' + encodeURIComponent(errorMessage))
  }

  // 2. Insert ke tabel public.users
  if (authData.user) {
    const securityToken = crypto.randomUUID()
    const adminClient = createAdminClient()

    const { error: dbError } = await adminClient.from('users').insert({
      id: authData.user.id,
      email: email,
      full_name: fullName,
      phone: phone,
      role: 'user', // B1: role publik selalu 'user'
      security_token: securityToken,
      is_active: true,
    })

    if (dbError) {
      console.error('Gagal menyimpan data profile:', dbError)
      // Fallback lama (retry tanpa kolom) DIHAPUS: kolom sudah pasti ada
      // (dibuat migration 001_add_missing_tables). Error harus terlihat.
      await adminClient.auth.admin.deleteUser(authData.user.id)
      redirect('/auth/register?error=' + encodeURIComponent('Gagal menyimpan profil. Silakan coba lagi.'))
    }

    // M3: sinkron app_metadata sejak awal.
    await syncAuthMetadata(adminClient, authData.user.id, { role: 'user', is_active: true })

    // Save token to auth user metadata
    try {
      await adminClient.auth.admin.updateUserById(authData.user.id, {
        user_metadata: { security_token: securityToken },
      })
    } catch (authErr) {
      console.warn('Gagal menyimpan security_token ke auth metadata:', authErr)
    }
  }

  revalidatePath('/', 'layout')
  redirect('/user/dashboard')
}
