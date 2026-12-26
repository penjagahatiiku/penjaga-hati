import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireMobileUser } from '@/utils/server/mobileAuth'
import { advanceMitraOrderStep, type MitraStepStatus } from '@/utils/server/mitraStepActions'

/**
 * POST /api/mobile/mitra/orders/[id]/step
 * Langkah tugas aktif mitra dari app (PR-34): inti server yang sama
 * dengan web, transisi berurutan dan foto bukti wajib ditegakkan server.
 * Body: { status, photoUrl?, notes? }
 */
const ALLOWED: MitraStepStatus[] = ['in_transit', 'arrived', 'in_progress', 'service_done']

export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await requireMobileUser(req)
  if (!user) {
    return NextResponse.json({ success: false, error: 'Silakan login kembali.' }, { status: 401 })
  }
  const { id: orderId } = await context.params
  const body = await req.json().catch(() => ({}))
  const status = body?.status as MitraStepStatus
  if (!ALLOWED.includes(status)) {
    return NextResponse.json({ success: false, error: 'Langkah tugas tidak valid.' }, { status: 400 })
  }
  const admin = createAdminClient()
  const { data: mitra } = await admin.from('mitras').select('id').eq('user_id', user.id).maybeSingle()
  if (!mitra) {
    return NextResponse.json({ success: false, error: 'Profil mitra tidak ditemukan.' }, { status: 403 })
  }
  const result = await advanceMitraOrderStep(user.id, mitra.id, orderId, status, {
    photoUrl: typeof body?.photoUrl === 'string' ? body.photoUrl : undefined,
    notes: typeof body?.notes === 'string' ? body.notes : undefined,
  })
  return NextResponse.json(result, { status: result.success ? 200 : 400 })
}
