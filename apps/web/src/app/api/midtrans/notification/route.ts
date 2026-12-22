import { NextResponse } from 'next/server'

/**
 * Nonaktif per ADR-0001 (2026-12-22): pembayaran manual saja sampai
 * gateway terhubung resmi ke bank. Webhook lama tidak lagi menurunkan
 * status apa pun. Jangan aktifkan kembali tanpa ADR baru.
 */
export async function POST() {
  return NextResponse.json(
    { error: 'Pembayaran gateway nonaktif. Gunakan transfer bank manual.' },
    { status: 410 },
  )
}

export async function GET() {
  return NextResponse.json(
    { error: 'Pembayaran gateway nonaktif. Gunakan transfer bank manual.' },
    { status: 410 },
  )
}
