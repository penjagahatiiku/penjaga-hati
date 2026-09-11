import crypto from 'crypto'

/**
 * Logika verifikasi notifikasi Midtrans, di-extract dari route handler supaya
 * bisa di-unit test tanpa menyentuh DB / Next.js runtime.
 */

export interface MidtransNotification {
  order_id?: string
  status_code?: string | number
  gross_amount?: string | number
  transaction_status?: string
  fraud_status?: string
  payment_type?: string
  signature_key?: string
}

/**
 * Signature = SHA-512(order_id + status_code + gross_amount + server_key).
 * Perbandingan pakai timingSafeEqual supaya tidak kebocoran lewat waktu respons.
 */
export function verifyMidtransSignature(
  notification: MidtransNotification,
  serverKey: string
): boolean {
  const { order_id, status_code, gross_amount, signature_key } = notification
  if (!serverKey || !order_id || !signature_key) return false
  if (status_code === undefined || gross_amount === undefined) return false

  const raw = `${order_id}${status_code}${gross_amount}${serverKey}`
  const expected = crypto.createHash('sha512').update(raw).digest('hex')

  const given = Buffer.from(String(signature_key), 'utf8')
  const want = Buffer.from(expected, 'utf8')
  if (given.length !== want.length) return false
  return crypto.timingSafeEqual(given, want)
}

/**
 * Cocokkan nominal notifikasi dengan tagihan di DB.
 * Midtrans mengirim gross_amount sebagai string IDR tanpa desimal ("150000"),
 * DB menyimpan numeric(15,2) ("150000.00") — bandingkan sebagai angka.
 */
export function amountsMatch(dbAmount: number | string, notifiedAmount: string | number): boolean {
  const a = Number(dbAmount)
  const b = Number(notifiedAmount)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  return Math.abs(a - b) < 0.005
}

export interface MidtransStatusResult {
  paymentStatus: string
  orderStatus: string | null
}

/**
 * Peta transaction_status Midtrans -> status internal.
 * Mengembalikan null untuk status yang tidak dikenali (tidak ada perubahan).
 */
export function mapMidtransStatus(notification: MidtransNotification): MidtransStatusResult | null {
  const status = notification.transaction_status
  const fraud = notification.fraud_status

  if (status === 'capture' || status === 'settlement') {
    // Untuk transaksi non-card, fraud_status tidak dikirim.
    if (fraud === undefined || fraud === null || fraud === 'accept') {
      return { paymentStatus: 'verified', orderStatus: 'waiting_mitra' }
    }
    // fraud 'challenge' → tunggu, jangan ubah apa pun (sama seperti perilaku awal).
    return null
  }

  if (status === 'pending' || status === 'authorize') {
    return { paymentStatus: 'pending', orderStatus: null }
  }

  if (status && ['cancel', 'deny', 'expire', 'failure'].includes(status)) {
    return { paymentStatus: 'cancelled', orderStatus: 'cancelled' }
  }

  return null
}
