import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireMobileUser } from '@/utils/server/mobileAuth'
import { rejectOfferForMitra } from '@/utils/server/mitraOfferActions'

/**
 * POST /api/mobile/mitra/orders/[id]/reject
 * Body: { reason }. Tolak tawaran beralasan lewat inti server yang
 * sama dengan web (PR-30): segmen kembali menunggu, mitra masuk
 * daftar terkecuali, menolak tawaran tidak dikenai strike (PR-18).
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
  if (typeof reason !== 'string' || reason.trim().length === 0) {
    return NextResponse.json({ success: false, error: 'Alasan penolakan wajib diisi.' }, { status: 400 })
  }
  const admin = createAdminClient()
  const { data: mitra } = await admin.from('mitras').select('id').eq('user_id', user.id).maybeSingle()
  if (!mitra) {
    return NextResponse.json({ success: false, error: 'Profil mitra tidak ditemukan.' }, { status: 403 })
  }
  const result = await rejectOfferForMitra(admin, user.id, mitra.id, orderId, reason.trim())
  return NextResponse.json(result, { status: result.success ? 200 : 400 })
}
