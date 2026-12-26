import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireMobileUser } from '@/utils/server/mobileAuth'
import { submitReviewForUser } from '@/utils/server/orderActions'

/**
 * POST /api/mobile/orders/[id]/review
 * Body: { rating, comment }. Logika sama persis dengan
 * submitReviewAction web (inti `submitReviewForUser`): mitra diambil
 * dari pesanan di server dan rating mitra dihitung ulang server.
 * Mobile tidak menulis tabel reviews/mitras langsung.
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
  const { rating, comment } = (body ?? {}) as { rating?: unknown; comment?: unknown }

  try {
    const result = await submitReviewForUser(
      createAdminClient(),
      user.id,
      orderId,
      null,
      { rating, comment },
      'mobile',
    )
    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: result.status })
    }
    return NextResponse.json({ success: true, data: result.data }, { status: 201 })
  } catch (err) {
    console.error('POST /api/mobile/orders/[id]/review failed:', err)
    return NextResponse.json({ success: false, error: 'Gagal mengirim ulasan. Coba lagi sebentar.' }, { status: 500 })
  }
}
