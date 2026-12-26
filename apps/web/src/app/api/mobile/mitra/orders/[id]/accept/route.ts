import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireMobileUser } from '@/utils/server/mobileAuth'
import { acceptOfferForMitra } from '@/utils/server/mitraOfferActions'

/**
 * POST /api/mobile/mitra/orders/[id]/accept
 * Terima tawaran lewat inti server yang sama dengan web (PR-30):
 * RPC atomik, segmen ditawarkan menjadi diterima, timeline tercatat.
 * Mobile tidak lagi menulis tabel orders langsung.
 */
export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await requireMobileUser(req)
  if (!user) {
    return NextResponse.json({ success: false, error: 'Silakan login kembali.' }, { status: 401 })
  }
  const { id: orderId } = await context.params
  const admin = createAdminClient()
  const { data: mitra } = await admin.from('mitras').select('id').eq('user_id', user.id).maybeSingle()
  if (!mitra) {
    return NextResponse.json({ success: false, error: 'Profil mitra tidak ditemukan.' }, { status: 403 })
  }
  const result = await acceptOfferForMitra(admin, user.id, mitra.id, orderId)
  return NextResponse.json(result, { status: result.success ? 200 : 400 })
}
