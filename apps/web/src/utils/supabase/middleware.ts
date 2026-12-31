import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

/**
 * Session middleware.
 *
 * AUDIT 2026-09-07:
 * - M3: role dibaca dari app_metadata (JWT) — TIDAK ada query DB per request
 *   untuk user yang sudah login setelah deploy. app_metadata hanya bisa ditulis
 *   via service_role, jadi aman dari pemalsuan klien.
 * - Fallback: user lama yang app_metadata-nya belum tersinkron tetap lewat query
 *   DB sekali (berhenti sendiri setelah mereka login lagi).
 * - M1: akun is_active=false (suspend) dilogout paksa dari semua path protected.
 */

type RoleSource = { role: string; active: boolean; fromJwt: boolean }

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // refresh the auth session
  const { data: { user } } = await supabase.auth.getUser()
  const pathname = request.nextUrl.pathname

  // Protected paths definitions
  const isOwnerPath = pathname.startsWith('/owner')
  const isAdminPath = pathname.startsWith('/admin')
  const isMitraPath = pathname.startsWith('/mitra')
  const isUserPath = pathname.startsWith('/user') || pathname.startsWith('/booking')
  const isAuthPath = pathname.startsWith('/auth/login') || pathname.startsWith('/auth/register')

  // Hapus cookie sesi supabase lalu redirect (dipakai untuk logout paksa suspend).
  const redirectWithLogout = (path: string, message?: string) => {
    const url = request.nextUrl.clone()
    url.pathname = path
    if (message) url.searchParams.set('error', message)
    const res = NextResponse.redirect(url)
    for (const c of request.cookies.getAll()) {
      if (c.name.startsWith('sb-')) res.cookies.delete(c.name)
    }
    return res
  }

  // Resolve role & status akun: JWT dulu, fallback query DB bila belum ada.
  const resolveRole = async (): Promise<RoleSource> => {
    const jwtRole = user?.app_metadata?.role
    const jwtActive = user?.app_metadata?.is_active
    if (typeof jwtRole === 'string' && jwtRole && typeof jwtActive === 'boolean') {
      return { role: jwtRole.toLowerCase(), active: jwtActive, fromJwt: true }
    }
    if (!user) return { role: 'user', active: true, fromJwt: false }
    const { data } = await supabase
      .from('users')
      .select('role, is_active')
      .eq('id', user.id)
      .single()
    return {
      role: (data?.role ?? 'user').toLowerCase(),
      active: data?.is_active !== false,
      fromJwt: false,
    }
  }

  const dashboardFor = (role: string) =>
    role === 'owner' ? '/owner/dashboard'
      : role === 'admin' ? '/admin/dashboard'
      : role === 'mitra' ? '/mitra/dashboard'
      : role === 'keuangan' ? '/admin/verifikasi'
      : '/user/dashboard'

  if (isOwnerPath || isAdminPath || isMitraPath || isUserPath) {
    if (!user) {
      const url = request.nextUrl.clone()
      url.pathname = '/auth/login'
      url.searchParams.set('next', pathname)
      return NextResponse.redirect(url)
    }

    const { role, active } = await resolveRole()

    // M1: user suspend dilogout dari path protected.
    if (!active) {
      return redirectWithLogout('/auth/login', 'Akun Anda dinonaktifkan. Hubungi admin.')
    }

    // Gerbang MFA peran staf (PR-26): staf yang sudah mendaftarkan
    // TOTP wajib sesi aal2 untuk area admin dan owner. Staf yang
    // belum mendaftar diarahkan login action ke halaman pengaturan
    // MFA, tetapi tidak dikunci di sini supaya aktivasi dashboard
    // yang belum beres tidak mengunci pemilik dari areanya sendiri.
    if ((isAdminPath || isOwnerPath) && ['admin', 'owner', 'keuangan'].includes(role)) {
      try {
        const { data: factors } = await supabase.auth.mfa.listFactors()
        const hasVerifiedTotp = factors?.totp?.some((f) => f.status === 'verified')
        if (hasVerifiedTotp) {
          const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
          if (aal && aal.currentLevel !== 'aal2') {
            const url = request.nextUrl.clone()
            url.pathname = '/auth/mfa'
            url.search = ''
            url.searchParams.set('next', pathname)
            return NextResponse.redirect(url)
          }
        }
      } catch (mfaErr) {
        console.warn('Pemeriksaan MFA dilewati:', mfaErr)
      }
    }

    // Role-based restrictions
    if (isOwnerPath && role !== 'owner') {
      return NextResponse.redirect(new URL(dashboardFor(role), request.url))
    }

    if (isAdminPath) {
      const isKeuanganPath = pathname.startsWith('/admin/verifikasi') || pathname.startsWith('/admin/laporan')
      const allowed = role === 'admin' || role === 'owner' || (role === 'keuangan' && isKeuanganPath)
      if (!allowed) {
        return NextResponse.redirect(new URL(dashboardFor(role), request.url))
      }
    }

    if (isMitraPath && role !== 'mitra') {
      return NextResponse.redirect(new URL(dashboardFor(role), request.url))
    }

    if (isUserPath && role !== 'user') {
      return NextResponse.redirect(new URL(dashboardFor(role), request.url))
    }
  }

  // If logged in and trying to access auth pages, redirect to their dashboard
  if (isAuthPath && user) {
    const { role, active } = await resolveRole()

    // Suspend user yang membuka /auth/login: bersihkan sesi, biarkan lihat form
    // (pesan error sudah ada di URL).
    if (!active) {
      return redirectWithLogout('/auth/login', 'Akun Anda dinonaktifkan. Hubungi admin.')
    }

    const url = request.nextUrl.clone()
    url.pathname = dashboardFor(role)
    return NextResponse.redirect(url)
  }

  // Halaman terproteksi tidak boleh di-cache browser/CDN: sesudah
  // logout, tombol Back / muat ulang harus menabrak gerbang sesi,
  // bukan menyajikan HTML pesanan lama.
  if (isOwnerPath || isAdminPath || isMitraPath || isUserPath) {
    supabaseResponse.headers.set(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, private',
    )
  }
  return supabaseResponse
}
