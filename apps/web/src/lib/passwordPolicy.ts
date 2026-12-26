/**
 * Kebijakan kata sandi minimum (PR-26, Rencana Finishing Tugas 6.3).
 * Satu definisi dipakai register, atur ulang kata sandi, dan pesan
 * bantuan di form. Pemilik juga perlu menyamakan kebijakan ini di
 * Supabase Dashboard (Authentication, Policies) supaya jalur lain
 * tidak bisa membuat kata sandi lebih lemah, lihat
 * docs/keamanan-akun-mfa.md.
 */

export const PASSWORD_MIN_LENGTH = 10

export const PASSWORD_POLICY_TEXT =
  'Minimal 10 karakter, mengandung huruf dan angka.'

/** Kembalikan pesan error Bahasa Indonesia, atau null bila lolos. */
export function validatePassword(password: string): string | null {
  if (!password || password.length < PASSWORD_MIN_LENGTH) {
    return `Kata sandi minimal ${PASSWORD_MIN_LENGTH} karakter.`
  }
  if (!/[A-Za-z]/.test(password)) {
    return 'Kata sandi harus mengandung huruf.'
  }
  if (!/[0-9]/.test(password)) {
    return 'Kata sandi harus mengandung angka.'
  }
  return null
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string
): string | null {
  const policyError = validatePassword(password)
  if (policyError) return policyError
  if (password !== confirmation) {
    return 'Konfirmasi kata sandi tidak sama.'
  }
  return null
}
