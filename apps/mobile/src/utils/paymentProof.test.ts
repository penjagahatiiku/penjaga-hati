import { describe, expect, it } from 'vitest'
import { paymentProofPath } from './paymentProof'

// Bukti bayar disimpan sebagai path bucket privat. Fungsi ini yang
// memutuskan path mana yang boleh diminta signed URL-nya dari app,
// jadi penolakan traversal dan host asing wajib terkunci test.

describe('paymentProofPath', () => {
  it('mengambil path dari URL publik lama bucket payment_proofs', () => {
    expect(
      paymentProofPath(
        'https://contoh.supabase.co/storage/v1/object/public/payment_proofs/user-1/bukti.jpg'
      )
    ).toBe('user-1/bukti.jpg')
  })

  it('menerima path mentah dan membuang query string', () => {
    expect(paymentProofPath('user-1/bukti.jpg?token=abc')).toBe('user-1/bukti.jpg')
    expect(paymentProofPath('/user-1/bukti.jpg')).toBe('user-1/bukti.jpg')
  })

  it('menolak host asing bila host yang diharapkan diberikan', () => {
    expect(
      paymentProofPath('https://jahat.example/payment_proofs/user-1/bukti.jpg', 'contoh.supabase.co')
    ).toBeNull()
    expect(
      paymentProofPath('https://contoh.supabase.co/payment_proofs/user-1/bukti.jpg', 'contoh.supabase.co')
    ).toBe('user-1/bukti.jpg')
  })

  it('menolak traversal, backslash, dan nilai kosong', () => {
    expect(paymentProofPath('../rahasia.txt')).toBeNull()
    expect(paymentProofPath('user-1\\..\\rahasia.txt')).toBeNull()
    expect(paymentProofPath('')).toBeNull()
    expect(paymentProofPath(null)).toBeNull()
    expect(paymentProofPath(undefined)).toBeNull()
    expect(paymentProofPath('https://%')).toBeNull()
  })
})
