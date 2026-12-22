import { createClient } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'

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
 * POST /api/mobile/orders/[id]/complete
 * Mengikuti `confirmOrderCompletionAction` web: cek pemilik + status
 * `service_done`, lalu RPC `complete_order_transaction` (service role)
 * agar saldo mitra, counter, dan ledger tertulis atomik.
 */
export async function POST(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const user = await requireMobileUser(req)
  if (!user) {
    return NextResponse.json({ success: false, error: 'Silakan login kembali.' }, { status: 401 })
  }

  const { id: orderId } = await context.params
  const adminClient = createAdminClient()

  const { data: order, error: orderError } = await adminClient
    .from('orders')
    .select('id, user_id, status, mitra_id')
    .eq('id', orderId)
    .single()

  if (orderError || !order) {
    return NextResponse.json({ success: false, error: 'Pesanan tidak ditemukan.' }, { status: 404 })
  }
  if (order.user_id !== user.id) {
    return NextResponse.json({ success: false, error: 'Anda tidak berhak menyelesaikan pesanan ini.' }, { status: 403 })
  }
  if (order.status !== 'service_done') {
    return NextResponse.json({ success: false, error: 'Pesanan belum dapat dikonfirmasi selesai.' }, { status: 409 })
  }

  const { error: rpcError } = await adminClient.rpc('complete_order_transaction', { p_order_id: orderId })
  if (rpcError) {
    console.error('complete_order_transaction failed:', rpcError)
    return NextResponse.json({ success: false, error: 'Gagal menyelesaikan pesanan. Coba lagi sebentar.' }, { status: 500 })
  }

  await adminClient.from('order_timeline').insert({
    order_id: orderId,
    event_type: 'completed',
    status_before: 'service_done',
    status_after: 'completed',
    details: { confirmation_by: 'user', channel: 'mobile' },
    triggered_by: 'user',
    created_by: user.id,
  })

  return NextResponse.json({ success: true })
}
