import { describe, expect, it } from 'vitest'
import {
  CANCELLABLE_ORDER_STATUSES,
  validateCancelReason,
  validateReviewInput,
} from './orderActions'

describe('validateCancelReason', () => {
  it('menolak alasan kosong, spasi, dan bukan string', () => {
    expect(validateCancelReason('')).toBe('Alasan pembatalan tidak boleh kosong.')
    expect(validateCancelReason('   ')).toBe('Alasan pembatalan tidak boleh kosong.')
    expect(validateCancelReason(undefined)).toBe('Alasan pembatalan tidak boleh kosong.')
    expect(validateCancelReason(42)).toBe('Alasan pembatalan tidak boleh kosong.')
  })

  it('menerima alasan berisi', () => {
    expect(validateCancelReason('Keluarga berubah pikiran')).toBeNull()
  })
})

describe('validateReviewInput', () => {
  it('menolak rating di luar 1-5, pecahan, dan bukan angka', () => {
    expect(validateReviewInput(0, 'Bagus')).toBe('Rating harus antara 1 sampai 5.')
    expect(validateReviewInput(6, 'Bagus')).toBe('Rating harus antara 1 sampai 5.')
    expect(validateReviewInput(4.5, 'Bagus')).toBe('Rating harus antara 1 sampai 5.')
    expect(validateReviewInput('5', 'Bagus')).toBe('Rating harus antara 1 sampai 5.')
  })

  it('menolak komentar kosong dan lebih dari 500 karakter', () => {
    expect(validateReviewInput(5, '')).toBeNull()
    expect(validateReviewInput(5, '  ')).toBeNull()
    expect(validateReviewInput(5, 'a'.repeat(501))).toBe('Komentar maksimal 500 karakter.')
  })

  it('menerima rating dan komentar sah', () => {
    expect(validateReviewInput(1, 'Kurang')).toBeNull()
    expect(validateReviewInput(5, 'a'.repeat(500))).toBeNull()
  })
})

describe('CANCELLABLE_ORDER_STATUSES', () => {
  it('hanya status sebelum layanan berjalan', () => {
    expect([...CANCELLABLE_ORDER_STATUSES]).toEqual(['pending_payment', 'waiting_mitra', 'accepted'])
  })
})
