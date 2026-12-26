import { NextResponse } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { logServerEvent } from '@/utils/server/structuredLog'

/**
 * GET /api/health (PR-35): jujur, bukan hiasan. Memeriksa database
 * bisa dijangkau dengan query ringan dan antrean yang butuh manusia:
 * pembayaran pending lewat SLA, segmen exhausted, penarikan menunggu.
 * Tidak mengembalikan data pasien, hanya hitungan.
 */
export const dynamic = 'force-dynamic'

const PAYMENT_SLA_MINUTES = 60

export async function GET() {
  const started = Date.now()
  try {
    const admin = createAdminClient()
    const slaCutoff = new Date(Date.now() - PAYMENT_SLA_MINUTES * 60_000).toISOString()
    const [pendingPayments, exhausted, waitingWithdrawals] = await Promise.all([
      admin.from('payments').select('id', { count: 'exact', head: true })
        .eq('status', 'pending').lt('created_at', slaCutoff),
      admin.from('order_segments').select('id', { count: 'exact', head: true })
        .eq('status', 'menunggu_mitra').not('dispatch_exhausted_at', 'is', null),
      admin.from('mitra_withdrawals').select('id', { count: 'exact', head: true })
        .eq('status', 'pending'),
    ])
    const dbError = pendingPayments.error || exhausted.error || waitingWithdrawals.error
    if (dbError) throw dbError
    const queues = {
      paymentsPendingOverSla: pendingPayments.count ?? 0,
      segmentsExhausted: exhausted.count ?? 0,
      withdrawalsPending: waitingWithdrawals.count ?? 0,
    }
    const needsHuman = queues.paymentsPendingOverSla + queues.segmentsExhausted > 0
    return NextResponse.json(
      {
        status: needsHuman ? 'attention' : 'ok',
        database: 'reachable',
        queues,
        paymentSlaMinutes: PAYMENT_SLA_MINUTES,
        checkedInMs: Date.now() - started,
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    logServerEvent('error', 'health_check_failed', {
      message: err instanceof Error ? err.message : 'unknown',
    })
    return NextResponse.json(
      { status: 'error', database: 'unreachable', checkedInMs: Date.now() - started },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
