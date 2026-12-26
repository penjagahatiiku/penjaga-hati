import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireMobileUser } from '@/utils/server/mobileAuth'
import { cancelOrderForUser } from '@/utils/server/orderActions'

/**
 * POST /api/mobile/orders/[id]/cancel
 * Body: { reason }. Logika sama persis dengan cancelOrderAction web
 * (inti `cancelOrderForUser`, refund per segmen PR-12). Mobile tidak
 * menulis tabel orders/order_cancellations dan tidak menghitung refund.
 */
export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await requireMobileUser(req)
  if (!user) {
    return NextResponse.json({ success: false, error: 'Silakan login kembali.' }, { status: 401 })
  }

  const { id: orderId } = await context.params
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ success: false, error: 'Body tidak valid.' }, { status: 400 })
  }
  const reason = (body as { reason?: unknown } | null)?.reason

  try {
    const result = await cancelOrderForUser(createAdminClient(), user.id, orderId, reason, 'mobile')
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    }
    return NextResponse.json({ success: true, data: result.data })
  } catch (err) {
    console.error('POST /api/mobile/orders/[id]/cancel failed:', err)
    return NextResponse.json({ success: false, error: 'Gagal membatalkan pesanan. Coba lagi sebentar.' }, { status: 500 })
  }
}
