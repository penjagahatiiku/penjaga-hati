'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import AuthCard, {
  authInputClass,
  authPrimaryButtonClass,
  authSecondaryButtonClass,
} from '@/components/auth/AuthCard'

type Phase =
  | 'memeriksa'
  | 'belum-masuk'
  | 'tantangan'
  | 'daftar'
  | 'pindai'
  | 'aktif'
  | 'tidak-tersedia'

interface EnrollData {
  factorId: string
  qrCode: string
  secret: string
}

/**
 * Pengaturan dan gerbang MFA TOTP untuk peran staf (PR-26).
 *
 * Memakai API MFA Supabase yang tersedia di versi terpasang
 * (auth.mfa.enroll, challengeAndVerify, listFactors,
 * getAuthenticatorAssuranceLevel). Bila MFA belum diaktifkan pemilik
 * di Supabase Dashboard, halaman ini menjelaskan langkahnya dan staf
 * tetap bisa lanjut, supaya tidak terkunci dari dashboard.
 * Panduan pemilik: docs/keamanan-akun-mfa.md.
 */
export default function MfaPage() {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('memeriksa')
  const [factorId, setFactorId] = useState<string | null>(null)
  const [enroll, setEnroll] = useState<EnrollData | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [nextPath] = useState(() => {
    if (typeof window === 'undefined') return '/user/dashboard'
    const next = new URLSearchParams(window.location.search).get('next')
    return next && next.startsWith('/') && !next.startsWith('//')
      ? next
      : '/user/dashboard'
  })

  const refresh = useCallback(async () => {
    const { createClient } = await import('@/utils/supabase/client')
    const supabase = createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      setPhase('belum-masuk')
      return
    }
    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors()
    if (factorsError) {
      setPhase('tidak-tersedia')
      return
    }
    const verified = factors.totp.find((factor) => factor.status === 'verified')
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (verified && aal && aal.currentLevel !== 'aal2') {
      setFactorId(verified.id)
      setPhase('tantangan')
      return
    }
    if (verified) {
      setFactorId(verified.id)
      setPhase('aktif')
      return
    }
    setPhase('daftar')
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch status MFA eksternal saat mount
    refresh()
  }, [refresh])

  async function startEnroll() {
    setBusy(true)
    setError(null)
    try {
      const { createClient } = await import('@/utils/supabase/client')
      const supabase = createClient()
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Penjaga Hati',
      })
      if (enrollError || !data) {
        setPhase('tidak-tersedia')
        return
      }
      setEnroll({ factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret })
      setPhase('pindai')
    } catch {
      setPhase('tidak-tersedia')
    } finally {
      setBusy(false)
    }
  }

  async function verify(targetFactorId: string) {
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Kode autentikator harus 6 angka.')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { createClient } = await import('@/utils/supabase/client')
      const supabase = createClient()
      const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({
        factorId: targetFactorId,
        code: code.trim(),
      })
      if (verifyError) {
        setError('Kode tidak cocok atau sudah kedaluwarsa. Periksa jam HP Anda lalu coba kode berikutnya.')
        return
      }
      router.push(nextPath)
      router.refresh()
    } catch {
      setError('Verifikasi gagal. Periksa koneksi lalu coba lagi.')
    } finally {
      setBusy(false)
    }
  }

  async function unenroll() {
    if (!factorId) return
    if (!window.confirm('Hapus MFA dari akun ini? Akun staf akan masuk hanya dengan kata sandi.')) {
      return
    }
    setBusy(true)
    setError(null)
    try {
      const { createClient } = await import('@/utils/supabase/client')
      const supabase = createClient()
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId })
      if (unenrollError) {
        setError('MFA gagal dihapus. Coba lagi atau hubungi pemilik.')
        return
      }
      setFactorId(null)
      setPhase('daftar')
    } finally {
      setBusy(false)
    }
  }

  const codeForm = (targetFactorId: string, buttonLabel: string) => (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        verify(targetFactorId)
      }}
      className="flex flex-col gap-4"
    >
      <div>
        <label htmlFor="mfa-code" className="mb-1 block text-sm font-semibold text-[#17201D]">
          Kode 6 angka dari aplikasi autentikator
        </label>
        <input
          id="mfa-code"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
          className={`${authInputClass} tracking-[0.3em]`}
        />
      </div>
      {error && (
        <p role="alert" className="rounded-[8px] bg-[#FDECEA] px-4 py-3 text-[15px] text-[#B42318]">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy} className={authPrimaryButtonClass}>
        {busy ? 'Memverifikasi...' : buttonLabel}
      </button>
    </form>
  )

  return (
    <AuthCard
      title="Verifikasi Dua Langkah"
      intro="Akun admin dan owner dilindungi kode dari aplikasi autentikator, selain kata sandi."
    >
      {phase === 'memeriksa' && (
        <p role="status" className="text-[15px] text-[#4B5A55]">
          Memeriksa status MFA akun Anda...
        </p>
      )}

      {phase === 'belum-masuk' && (
        <div className="flex flex-col gap-4">
          <p className="text-[15px] leading-relaxed text-[#17201D]">
            Masuk dulu dengan akun staf Anda, lalu halaman ini membuka pengaturan MFA.
          </p>
          <Link href="/auth/login" className={authPrimaryButtonClass}>
            Masuk
          </Link>
        </div>
      )}

      {phase === 'tantangan' && factorId && (
        <div className="flex flex-col gap-4">
          <p className="text-[15px] leading-relaxed text-[#17201D]">
            Masukkan kode dari aplikasi autentikator untuk membuka area staf.
          </p>
          {codeForm(factorId, 'Verifikasi dan Lanjut')}
        </div>
      )}

      {phase === 'daftar' && (
        <div className="flex flex-col gap-4">
          <p className="text-[15px] leading-relaxed text-[#17201D]">
            MFA belum aktif di akun ini. Aktifkan sekarang dengan aplikasi autentikator
            seperti Google Authenticator atau Microsoft Authenticator.
          </p>
          {error && (
            <p role="alert" className="rounded-[8px] bg-[#FDECEA] px-4 py-3 text-[15px] text-[#B42318]">
              {error}
            </p>
          )}
          <button type="button" disabled={busy} onClick={startEnroll} className={authPrimaryButtonClass}>
            {busy ? 'Menyiapkan kode QR...' : 'Aktifkan MFA'}
          </button>
          <Link href={nextPath} className={authSecondaryButtonClass}>
            Nanti, lanjut ke dashboard
          </Link>
        </div>
      )}

      {phase === 'pindai' && enroll && (
        <div className="flex flex-col gap-4">
          <p className="text-[15px] leading-relaxed text-[#17201D]">
            Pindai kode QR ini dengan aplikasi autentikator, lalu masukkan kode 6 angka
            yang muncul untuk menyelesaikan pendaftaran.
          </p>
          {/* QR dari Supabase berupa data URI SVG. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={enroll.qrCode}
            alt="Kode QR pendaftaran MFA Penjaga Hati"
            width={200}
            height={200}
            className="mx-auto rounded-[8px] border border-[#D8E0DC]"
          />
          <p className="text-sm leading-relaxed text-[#4B5A55]">
            Tidak bisa memindai? Masukkan kunci ini manual di aplikasi autentikator:{' '}
            <span className="font-mono break-all text-[#17201D]">{enroll.secret}</span>
          </p>
          {codeForm(enroll.factorId, 'Selesaikan Pendaftaran MFA')}
        </div>
      )}

      {phase === 'aktif' && (
        <div className="flex flex-col gap-4">
          <p role="status" className="rounded-[8px] bg-[#E7F4EC] px-4 py-3 text-[15px] text-[#146C43]">
            MFA aktif di akun ini dan sesi ini sudah terverifikasi dua langkah.
          </p>
          <Link href={nextPath} className={authPrimaryButtonClass}>
            Lanjut ke Dashboard
          </Link>
          <button type="button" disabled={busy} onClick={unenroll} className={authSecondaryButtonClass}>
            Hapus MFA dari Akun Ini
          </button>
          {error && (
            <p role="alert" className="rounded-[8px] bg-[#FDECEA] px-4 py-3 text-[15px] text-[#B42318]">
              {error}
            </p>
          )}
        </div>
      )}

      {phase === 'tidak-tersedia' && (
        <div className="flex flex-col gap-4">
          <p role="alert" className="rounded-[8px] bg-[#FFF4E0] px-4 py-3 text-[15px] leading-relaxed text-[#9A5B00]">
            MFA belum bisa diaktifkan dari halaman ini. Pemilik perlu mengaktifkan
            autentikasi multifaktor TOTP di Supabase Dashboard terlebih dahulu,
            panduannya ada di dokumen keamanan akun di repo.
          </p>
          <Link href={nextPath} className={authPrimaryButtonClass}>
            Lanjut ke Dashboard
          </Link>
        </div>
      )}
    </AuthCard>
  )
}
