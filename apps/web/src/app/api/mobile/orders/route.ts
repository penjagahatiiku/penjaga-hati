import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { createOrderForUser, normalizeProofPath } from '@/features/booking/create'
import { BookingSchema } from '@/features/booking/schema'

/** Validasi JWT Supabase mobile dari header Authorization: Bearer <token>. */
async function requireMobileUser(req: NextRequest) {
  const header = req.headers.get('authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) return null

  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const {
    data: { user },
    error,
  } = await anon.auth.getUser(token)
  if (error || !user) return null
  return user
}

/**
 * POST /api/mobile/orders
 * Body: BookingInput + paymentProofUrl. Rumus uang sama persis dengan web
 * karena memakai `createOrderForUser` yang sama.
 */
export async function POST(req: NextRequest) {
  const user = await requireMobileUser(req)
  if (!user) {
    return NextResponse.json({ success: false, error: 'Silakan login kembali.' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ success: false, error: 'Body tidak valid.' }, { status: 400 })
  }

  const { paymentProofUrl, ...input } = (body ?? {}) as { paymentProofUrl?: string | null }
  const proofPath = normalizeProofPath(user.id, paymentProofUrl ?? null)
  if (proofPath === 'invalid') {
    return NextResponse.json({ success: false, error: 'Bukti pembayaran tidak valid.' }, { status: 400 })
  }

  const parsed = BookingSchema.safeParse(input)
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: 'Validasi data gagal: ' + parsed.error.issues.map((i) => i.message).join(', ') },
      { status: 400 },
    )
  }

  try {
    const result = await createOrderForUser(createAdminClient(), user, parsed.data, proofPath)
    if (!result.success) {
      return NextResponse.json(result, { status: 422 })
    }
    return NextResponse.json(result, { status: 201 })
  } catch (err) {
    console.error('POST /api/mobile/orders failed:', err)
    return NextResponse.json({ success: false, error: 'Terjadi kesalahan sistem.' }, { status: 500 })
  }
}
