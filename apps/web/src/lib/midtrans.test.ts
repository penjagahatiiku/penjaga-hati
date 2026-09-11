import { describe, it, expect } from 'vitest'
import crypto from 'crypto'
import {
  verifyMidtransSignature,
  amountsMatch,
  mapMidtransStatus,
  MidtransNotification,
} from '@/lib/midtrans'

const SERVER_KEY = 'SB-Midtrans-ServerKey-Test123'

function sign(n: Pick<MidtransNotification, 'order_id' | 'status_code' | 'gross_amount'>): string {
  return crypto
    .createHash('sha512')
    .update(`${n.order_id}${n.status_code}${n.gross_amount}${SERVER_KEY}`)
    .digest('hex')
}

describe('verifyMidtransSignature', () => {
  it('accepts a correctly signed notification', () => {
    const n = { order_id: 'ORD-1', status_code: '200', gross_amount: '150000' }
    expect(verifyMidtransSignature({ ...n, signature_key: sign(n) }, SERVER_KEY)).toBe(true)
  })

  it('rejects a tampered amount', () => {
    const n = { order_id: 'ORD-1', status_code: '200', gross_amount: '150000' }
    expect(
      verifyMidtransSignature({ ...n, gross_amount: '1', signature_key: sign(n) }, SERVER_KEY)
    ).toBe(false)
  })

  it('rejects a wrong server key', () => {
    const n = { order_id: 'ORD-1', status_code: '200', gross_amount: '150000' }
    expect(verifyMidtransSignature({ ...n, signature_key: sign(n) }, 'wrong-key')).toBe(false)
  })

  it('rejects missing fields without throwing', () => {
    expect(verifyMidtransSignature({} as MidtransNotification, SERVER_KEY)).toBe(false)
    expect(verifyMidtransSignature({ order_id: 'X' } as MidtransNotification, SERVER_KEY)).toBe(false)
    expect(verifyMidtransSignature({ order_id: 'X', signature_key: 'abc' } as MidtransNotification, '')).toBe(false)
  })
})

describe('amountsMatch', () => {
  it('matches string vs numeric IDR', () => {
    expect(amountsMatch(150000, '150000')).toBe(true)
    expect(amountsMatch('150000.00', '150000')).toBe(true)
  })

  it('rejects mismatch', () => {
    expect(amountsMatch(150000, '1000')).toBe(false)
  })

  it('rejects non-numeric garbage', () => {
    expect(amountsMatch(150000, 'abc')).toBe(false)
    expect(amountsMatch(NaN, '150000')).toBe(false)
  })
})

describe('mapMidtransStatus', () => {
  it('settlement + accept -> verified & waiting_mitra', () => {
    expect(mapMidtransStatus({ transaction_status: 'settlement', fraud_status: 'accept' }))
      .toEqual({ paymentStatus: 'verified', orderStatus: 'waiting_mitra' })
  })

  it('capture without fraud_status (non-card) -> verified', () => {
    expect(mapMidtransStatus({ transaction_status: 'capture' }))
      .toEqual({ paymentStatus: 'verified', orderStatus: 'waiting_mitra' })
  })

  it('capture + challenge -> no change', () => {
    expect(mapMidtransStatus({ transaction_status: 'capture', fraud_status: 'challenge' })).toBeNull()
  })

  it('pending -> payment pending, order untouched', () => {
    expect(mapMidtransStatus({ transaction_status: 'pending' }))
      .toEqual({ paymentStatus: 'pending', orderStatus: null })
  })

  it.each(['cancel', 'deny', 'expire', 'failure'])('%s -> cancelled', (s) => {
    expect(mapMidtransStatus({ transaction_status: s }))
      .toEqual({ paymentStatus: 'cancelled', orderStatus: 'cancelled' })
  })

  it('unknown status -> null', () => {
    expect(mapMidtransStatus({ transaction_status: 'nonsense' })).toBeNull()
    expect(mapMidtransStatus({})).toBeNull()
  })
})
