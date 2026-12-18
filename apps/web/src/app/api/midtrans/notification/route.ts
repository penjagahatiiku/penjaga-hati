import { NextRequest, NextResponse } from 'next/server'
import * as Sentry from '@sentry/nextjs'
import { createAdminClient } from '@/utils/supabase/admin'
import { verifyMidtransSignature, amountsMatch, mapMidtransStatus, MidtransNotification } from '@/lib/midtrans'

/**
 * POST /api/midtrans/notification
 * Webhook handler for Midtrans payment notifications.
 * Midtrans will POST here when a transaction status changes.
 *
 * Configure the webhook URL in Midtrans Dashboard:
 * Settings > Configuration > Payment Notification URL
 * URL: https://yourdomain.com/api/midtrans/notification
 *
 * Logika signature/amount/status di-extract ke @/lib/midtrans (unit-tested).
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as MidtransNotification
    const { order_id: midtransOrderId, gross_amount, transaction_status } = body

    // 🔐 1. Verify signature to prevent spoofing
    const serverKey = process.env.MIDTRANS_SERVER_KEY || ''
    if (!verifyMidtransSignature(body, serverKey)) {
      console.error('Invalid Midtrans signature!', { midtransOrderId })
      return NextResponse.json({ error: 'Invalid signature' }, { status: 403 })
    }

    const adminClient = createAdminClient()

    // Find the payment by midtrans_order_id
    const { data: payment, error: paymentError } = await adminClient
      .from('payments')
      .select('id, order_id, status, amount')
      .eq('midtrans_order_id', midtransOrderId)
      .single()

    if (paymentError || !payment) {
      console.error('Payment not found for midtrans_order_id:', midtransOrderId)
      return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
    }

    // 🔐 2. Defense-in-depth: nominal harus sama dengan tagihan di DB.
    if (!amountsMatch(payment.amount, gross_amount ?? '')) {
      console.error('Midtrans amount mismatch!', {
        midtransOrderId,
        notified: gross_amount,
        expected: payment.amount,
      })
      return NextResponse.json({ error: 'Amount mismatch' }, { status: 400 })
    }

    // 3. Determine new statuses (null = status tidak dikenali, jangan ubah apa pun)
    const mapped = mapMidtransStatus(body)
    if (!mapped) {
      console.warn('Unhandled Midtrans transaction_status:', transaction_status)
      return NextResponse.json({ success: true, status: payment.status })
    }

    // Idempotensi: lewati kalau payment sudah berada di status tujuan.
    if (payment.status === mapped.paymentStatus && !mapped.orderStatus) {
      return NextResponse.json({ success: true, status: payment.status })
    }

    // Update payment status (jangan turunkan verified/completed)
    if (!['verified', 'completed'].includes(payment.status)) {
      await adminClient
        .from('payments')
        .update({
          status: mapped.paymentStatus,
          payment_type: body.payment_type || null,
          verified_at: mapped.paymentStatus === 'verified' ? new Date().toISOString() : null,
        })
        .eq('id', payment.id)
    }

    // Update order status hanya bila masih menunggu pembayaran.
    if (mapped.orderStatus && payment.order_id) {
      await adminClient
        .from('orders')
        .update({
          status: mapped.orderStatus,
        })
        .eq('id', payment.order_id)
        .eq('status', 'pending_payment')
    }

    console.log(`✅ Midtrans webhook processed: ${midtransOrderId} → ${mapped.paymentStatus}`)

    return NextResponse.json({ success: true, status: mapped.paymentStatus })
  } catch (err) {
    console.error('Midtrans Notification Error:', err)
    Sentry.captureException(err, { tags: { route: 'midtrans-notification' } })
    // Webhook Midtrans hanya butuh status 5xx untuk retry; jangan bocorkan detail.
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
