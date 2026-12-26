'use client'

import Link from 'next/link'
import { useState } from 'react'
import AuthCard, { authInputClass, authPrimaryButtonClass } from '@/components/auth/AuthCard'

/**
 * Minta tautan atur ulang kata sandi (PR-26). Pesan hasil selalu sama
 * ada atau tidak ada akun dengan email itu, supaya halaman ini tidak
 * bisa dipakai memeriksa email mana yang terdaftar.
 */
export default function LupaPasswordPage() {
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSending(true)
    try {
      const { createClient } = await import('@/utils/supabase/client')
      const supabase = createClient()
      await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
        redirectTo: `${window.location.origin}/auth/atur-ulang-password`,
      })
    } catch {
      // Sengaja diam: pesan ke pengguna tidak berubah oleh hasil ini.
    } finally {
      setSending(false)
      setSent(true)
    }
  }

  return (
    <AuthCard
      title="Lupa Kata Sandi"
      intro="Masukkan email akun Anda. Kami mengirim tautan untuk membuat kata sandi baru."
    >
      {sent ? (
        <div role="status" className="rounded-card bg-brand-soft px-4 py-3 text-[15px] leading-relaxed text-ink">
          <p>
            Bila email tersebut terdaftar, tautan atur ulang kata sandi sudah dikirim.
            Periksa kotak masuk dan folder spam, lalu buka tautannya sebelum kedaluwarsa.
          </p>
          <p className="mt-3">
            <Link href="/auth/login" className="font-semibold text-brand-strong underline">
              Kembali ke halaman masuk
            </Link>
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="mb-1 block text-sm font-semibold text-ink">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nama@email.com"
              className={authInputClass}
            />
          </div>
          <button type="submit" disabled={sending} className={authPrimaryButtonClass}>
            {sending ? 'Mengirim tautan...' : 'Kirim Tautan Atur Ulang'}
          </button>
          <p className="text-sm text-muted">
            Ingat kata sandi Anda?{' '}
            <Link href="/auth/login" className="font-semibold text-brand-strong underline">
              Masuk
            </Link>
          </p>
        </form>
      )}
    </AuthCard>
  )
}
