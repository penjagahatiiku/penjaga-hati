'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import AuthCard, { authPrimaryButtonClass } from '@/components/auth/AuthCard'
import PasswordInput from '@/components/auth/PasswordInput'
import {
  PASSWORD_POLICY_TEXT,
  validatePasswordConfirmation,
} from '@/lib/passwordPolicy'

type Phase = 'memeriksa' | 'siap' | 'kedaluwarsa' | 'selesai'

/**
 * Atur ulang kata sandi dari tautan email (PR-26). Tautan Supabase
 * membawa kode PKCE atau sesi pemulihan; keduanya ditukar menjadi
 * sesi, lalu kata sandi diganti dengan updateUser. Tautan
 * kedaluwarsa menampilkan jalan meminta tautan baru.
 */
export default function AturUlangPasswordPage() {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>('memeriksa')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function prepare() {
      const { createClient } = await import('@/utils/supabase/client')
      const supabase = createClient()
      const params = new URLSearchParams(window.location.search)
      const code = params.get('code')
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
        if (!cancelled) setPhase(exchangeError ? 'kedaluwarsa' : 'siap')
        return
      }
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!cancelled) setPhase(session ? 'siap' : 'kedaluwarsa')
    }
    prepare()
    return () => {
      cancelled = true
    }
  }, [])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const validationError = validatePasswordConfirmation(password, confirmation)
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setSaving(true)
    try {
      const { createClient } = await import('@/utils/supabase/client')
      const supabase = createClient()
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        setError(
          'Kata sandi gagal diganti. Tautan mungkin sudah kedaluwarsa, minta tautan baru lalu coba lagi.'
        )
        return
      }
      await supabase.auth.signOut()
      setPhase('selesai')
      window.setTimeout(() => router.push('/auth/login'), 1500)
    } catch {
      setError('Kata sandi gagal diganti. Periksa koneksi lalu coba lagi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AuthCard
      title="Atur Ulang Kata Sandi"
      intro="Buat kata sandi baru untuk akun Anda. Kata sandi lama berhenti berlaku sesudah diganti."
    >
      {phase === 'memeriksa' && (
        <p role="status" className="text-[15px] text-muted">
          Memeriksa tautan atur ulang...
        </p>
      )}

      {phase === 'kedaluwarsa' && (
        <div role="alert" className="rounded-[8px] bg-[#FFF4E0] px-4 py-3 text-[15px] leading-relaxed text-[#9A5B00]">
          <p>Tautan ini tidak berlaku atau sudah kedaluwarsa.</p>
          <p className="mt-3">
            <Link href="/auth/lupa-password" className="font-semibold underline">
              Minta tautan atur ulang baru
            </Link>
          </p>
        </div>
      )}

      {phase === 'selesai' && (
        <p role="status" className="rounded-[8px] bg-[#E7F4EC] px-4 py-3 text-[15px] text-[#146C43]">
          Kata sandi berhasil diganti. Mengalihkan ke halaman masuk...
        </p>
      )}

      {phase === 'siap' && (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <PasswordInput
            id="password"
            label="Kata sandi baru"
            value={password}
            onChange={setPassword}
            autoComplete="new-password"
            helpText={PASSWORD_POLICY_TEXT}
          />
          <PasswordInput
            id="confirmPassword"
            label="Konfirmasi kata sandi baru"
            value={confirmation}
            onChange={setConfirmation}
            autoComplete="new-password"
          />
          {error && (
            <p role="alert" className="rounded-[8px] bg-[#FDECEA] px-4 py-3 text-[15px] text-[#B42318]">
              {error}
            </p>
          )}
          <button type="submit" disabled={saving} className={authPrimaryButtonClass}>
            {saving ? 'Menyimpan kata sandi...' : 'Simpan Kata Sandi Baru'}
          </button>
        </form>
      )}
    </AuthCard>
  )
}
