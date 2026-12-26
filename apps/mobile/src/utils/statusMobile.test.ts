import { describe, expect, it } from 'vitest'
import {
  ACTIVE_ORDER_STATUSES,
  CANCELLABLE_ORDER_STATUSES,
  LoginSchema,
  formatRupiah,
  isActiveOrderStatus,
  normalizeOrderStatus,
  orderStatusLabel,
  paymentStatusLabel,
  refundStatusLabel,
  segmentStatusLabel,
  withdrawalStatusLabel,
} from '@penjaga-hati/utils'

// Test logika murni yang dipakai layar mobile (PR-23): kamus status
// bersama web dan mobile, format rupiah, dan skema login. Tidak ada
// render React Native di sini; yang diuji adalah kontrak datanya.

describe('kamus status yang tampil di app', () => {
  it('label order Bahasa Indonesia, tidak tampil mentah', () => {
    expect(orderStatusLabel('pending_payment')).toBe('Menunggu Pembayaran')
    expect(orderStatusLabel('verifying_payment')).toBe('Pembayaran Sedang Diverifikasi')
    expect(orderStatusLabel('waiting_mitra')).toBe('Mencari Mitra')
    expect(orderStatusLabel('completed')).toBe('Selesai')
    expect(orderStatusLabel('status_aneh')).toBe('Status Pesanan')
    expect(orderStatusLabel(null)).toBe('Status Pesanan')
    expect(orderStatusLabel(undefined)).toBe('Status Pesanan')
  })

  it('status lama terbaca lewat pemetaan, tidak ditulis lagi', () => {
    expect(normalizeOrderStatus('transit')).toBe('in_transit')
    expect(normalizeOrderStatus('accepted_by_mitra')).toBe('accepted')
    expect([...ACTIVE_ORDER_STATUSES]).not.toContain('transit')
  })

  it('daftar aktif memuat verifikasi pembayaran, tanpa status akhir', () => {
    expect(isActiveOrderStatus('verifying_payment')).toBe(true)
    expect(isActiveOrderStatus('waiting_mitra')).toBe(true)
    expect(isActiveOrderStatus('completed')).toBe(false)
    expect(isActiveOrderStatus('cancelled')).toBe(false)
  })

  it('yang boleh dibatalkan customer hanya sebelum pendampingan berjalan', () => {
    expect([...CANCELLABLE_ORDER_STATUSES]).toEqual([
      'pending_payment',
      'waiting_mitra',
      'accepted',
    ])
  })

  it('label segmen dan uang sama dengan web', () => {
    expect(segmentStatusLabel('ditawarkan')).toBe('Ditawarkan ke Mitra')
    expect(segmentStatusLabel('serah_terima')).toBe('Serah Terima Shift')
    expect(segmentStatusLabel('tidak_datang')).toBe('Mitra Tidak Datang')
    expect(paymentStatusLabel('verified')).toBe('Pembayaran Terverifikasi')
    expect(refundStatusLabel('processed')).toBe('Refund Terkirim')
    expect(withdrawalStatusLabel('rejected')).toBe('Penarikan Ditolak, Saldo Kembali')
  })
})

describe('formatRupiah', () => {
  it('memformat nominal paket tanpa desimal', () => {
    // Intl id-ID menghasilkan "Rp119.000" (spasi bisa non-breaking).
    expect(formatRupiah(119000).replace(/\s/g, '')).toBe('Rp119.000')
    expect(formatRupiah(340000).replace(/\s/g, '')).toBe('Rp340.000')
    expect(formatRupiah(0).replace(/\s/g, '')).toBe('Rp0')
  })
})

describe('LoginSchema', () => {
  it('menerima email dan kata sandi yang masuk akal', () => {
    const hasil = LoginSchema.safeParse({ email: 'a@b.co', password: 'rahasia123' })
    expect(hasil.success).toBe(true)
  })

  it('menolak email rusak dan kata sandi kosong', () => {
    expect(LoginSchema.safeParse({ email: 'bukan-email', password: 'rahasia123' }).success).toBe(false)
    expect(LoginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false)
  })
})
