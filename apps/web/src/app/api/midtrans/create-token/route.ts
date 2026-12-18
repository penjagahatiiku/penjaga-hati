import { NextRequest, NextResponse } from 'next/server'
import * as Sentry from '@sentry/nextjs'
import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
// @ts-expect-error midtrans-client tanpa deklarasi tipe
import midtransClient from 'midtrans-client'

/**
 * POST /api/midtrans/create-token
 * Creates a Midtrans Snap transaction token for an order.
 * Called when user wants to pay for a booking.
 * Body: { orderId: string }
 *
 * FIX 2026-09-12 (jalur pembayaran):
 * - Tolak pesanan berstatus final (cancelled/rejected/completed).
 * - Tolak jika pembayaran sudah `verified` — upsert sebelumnya menimpa status
 *   lunas menjadi `pending` (reset riwayat bayar).
 * - Nominal pakai order.total_amount (bukan harga paket saat ini) supaya
 *   cocok dengan verifikasi `gross_amount` di webhook & tidak pecah untuk
 *   paket tier (base_price null, hanya price_per_unit).
 */

const FINAL_ORDER_STATUSES = ['cancelled', 'rejected', 'completed']

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { orderId } = body

    if (!orderId || typeof orderId !== 'string') {
      return NextResponse.json({ error: 'orderId is required' }, { status: 400 })
    }

    // Auth check
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const adminClient = createAdminClient()

    // Fetch order details with user & package info
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select(`
        id,
        user_id,
        status,
        total_amount,
        service_packages:package_id (id, name, base_price, price_per_unit),
        users:user_id (full_name, email, phone)
      `)
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return NextResponse.json({ error: 'Order tidak ditemukan' }, { status: 404 })
    }

    // Only the order owner can pay
    if (order.user_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // 1. Pesanan final tidak boleh dibayar lagi.
    if (FINAL_ORDER_STATUSES.includes(String(order.status))) {
      return NextResponse.json(
        { error: 'Pesanan sudah ditutup dan tidak dapat dibayar.' },
        { status: 409 }
      )
    }

    // 2. Jangan reset pembayaran yang sudah lunas/valid.
    const { data: existingPayment } = await adminClient
      .from('payments')
      .select('status')
      .eq('order_id', orderId)
      .maybeSingle()

    if (existingPayment?.status === 'verified') {
      return NextResponse.json(
        { error: 'Pembayaran untuk pesanan ini sudah diverifikasi.' },
        { status: 409 }
      )
    }

    const pkg = Array.isArray(order.service_packages) ? order.service_packages[0] : order.service_packages
    const userData = Array.isArray(order.users) ? order.users[0] : order.users

    // 3. Nominal: tagihan pesanan > harga paket base > paket tier.
    const grossAmount = Math.round(
      Number(order.total_amount ?? pkg?.base_price ?? pkg?.price_per_unit ?? 0)
    )
    if (!Number.isFinite(grossAmount) || grossAmount <= 0) {
      return NextResponse.json({ error: 'Nominal pesanan tidak valid' }, { status: 400 })
    }

    // Init Midtrans Snap
    const snap = new midtransClient.Snap({
      isProduction: process.env.MIDTRANS_IS_PRODUCTION === 'true',
      serverKey: process.env.MIDTRANS_SERVER_KEY,
    })

    const midtransOrderId = `PH-${orderId.slice(0, 8).toUpperCase()}-${Date.now()}`

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
    const orderUrl = `${appUrl}/user/orders/${orderId}`

    const parameter = {
      transaction_details: {
        order_id: midtransOrderId,
        gross_amount: grossAmount,
      },
      customer_details: {
        first_name: userData?.full_name || 'Customer',
        email: userData?.email || user.email,
        phone: userData?.phone || '',
      },
      item_details: [
        {
          id: pkg?.id ?? orderId,
          price: grossAmount,
          quantity: 1,
          name: `Layanan: ${pkg?.name ?? 'Penjaga Hati'}`.substring(0, 50),
        },
      ],
      callbacks: {
        finish: `${orderUrl}?payment=success`,
        error: `${orderUrl}?payment=error`,
        pending: `${orderUrl}?payment=pending`,
      },
    }

    const transaction = await snap.createTransaction(parameter)

    // Simpan snap_token TANPA menimpa payment `verified`: update kondisional
    // (race check-then-upsert lama bisa me-reset status lunas menjadi pending).
    // Baris belum ada (percobaan pertama) -> insert; baris ada -> update bila
    // belum verified; 0 baris ter-update berarti baru saja terverifikasi -> 409.
    if (existingPayment) {
      const { data: updatedRows, error: updErr } = await adminClient
        .from('payments')
        .update({
          amount: grossAmount,
          status: 'pending',
          midtrans_order_id: midtransOrderId,
          snap_token: transaction.token,
          payment_url: transaction.redirect_url,
        })
        .eq('order_id', orderId)
        .neq('status', 'verified')
        .select('id')
      if (updErr) throw updErr
      if (!updatedRows?.length) {
        return NextResponse.json(
          { error: 'Pembayaran untuk pesanan ini sudah diverifikasi.' },
          { status: 409 }
        )
      }
    } else {
      const { error: insErr } = await adminClient
        .from('payments')
        .insert({
          order_id: orderId,
          amount: grossAmount,
          status: 'pending',
          midtrans_order_id: midtransOrderId,
          snap_token: transaction.token,
          payment_url: transaction.redirect_url,
          created_at: new Date().toISOString(),
        })
      if (insErr) throw insErr
    }

    return NextResponse.json({
      success: true,
      snap_token: transaction.token,
      payment_url: transaction.redirect_url,
      midtrans_order_id: midtransOrderId,
    })
  } catch (err) {
    console.error('Midtrans Create Token Error:', err)
    Sentry.captureException(err, { tags: { route: 'midtrans-create-token' } })
    // Error generik ke klien; detail hanya di log server.
    return NextResponse.json({ error: 'Gagal membuat transaksi pembayaran. Coba lagi.' }, { status: 500 })
  }
}

