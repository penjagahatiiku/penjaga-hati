'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'

/**
 * Antrean admin urut mendesak (PR-31, Bagian 6.4): segmen tanpa
 * mitra, pembayaran menunggu verifikasi, refund menunggu proses,
 * mitra menunggu verifikasi dokumen, sengketa terbuka, pesanan
 * hari ini. Tiap antrean membawa umur menunggu tertua agar admin
 * tahu pekerjaan paling mendesak dalam lima detik.
 */
export type AdminQueue = {
  key: string
  label: string
  count: number
  oldestAt: string | null
  href: string
  detail: string
}

function awalHariWib(now: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
  return new Date(`${parts}T00:00:00+07:00`).toISOString()
}

export async function getAdminQueueAction(): Promise<
  { success: true; queues: AdminQueue[]; todayOrders: number } | { success: false; error: string }
> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'Silakan login kembali.' }

    const admin = createAdminClient()
    const { data: staff } = await admin.from('users').select('role').eq('id', user.id).maybeSingle()
    if (!staff || !['admin', 'owner', 'keuangan'].includes(staff.role)) {
      return { success: false, error: 'Halaman ini khusus admin.' }
    }

    const [segments, payments, refunds, documents, disputes, today] = await Promise.all([
      admin
        .from('order_segments')
        .select('id, created_at, dispatch_exhausted_at, starts_at')
        .eq('status', 'menunggu_mitra')
        .order('created_at', { ascending: true })
        .limit(200),
      admin
        .from('payments')
        .select('id, created_at')
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(200),
      admin
        .from('order_cancellations')
        .select('id, created_at, refund_amount')
        .eq('refund_status', 'pending')
        .gt('refund_amount', 0)
        .order('created_at', { ascending: true })
        .limit(200),
      admin
        .from('mitra_documents')
        .select('id, created_at, mitra_id')
        .eq('verification_status', 'pending')
        .order('created_at', { ascending: true })
        .limit(200),
      admin
        .from('orders')
        .select('id, created_at')
        .eq('status', 'disputed')
        .order('created_at', { ascending: true })
        .limit(200),
      admin
        .from('orders')
        .select('id', { count: 'exact', head: true })
        .gte('created_at', awalHariWib(new Date())),
    ])

    const segRows = segments.data ?? []
    const exhausted = segRows.filter((row) => row.dispatch_exhausted_at)
    const docMitraIds = new Set((documents.data ?? []).map((row) => row.mitra_id))

    const queues: AdminQueue[] = [
      {
        key: 'segmen-tanpa-mitra',
        label: 'Segmen Tanpa Mitra',
        count: segRows.length,
        oldestAt: exhausted[0]?.dispatch_exhausted_at ?? segRows[0]?.created_at ?? null,
        href: '/admin/pesanan',
        detail: exhausted.length
          ? `${exhausted.length} segmen pencarian otomatisnya sudah habis dan butuh admin memilih mitra.`
          : 'Segmen menunggu mitra dari pencarian otomatis atau penugasan manual.',
      },
      {
        key: 'pembayaran',
        label: 'Pembayaran Menunggu Verifikasi',
        count: payments.data?.length ?? 0,
        oldestAt: payments.data?.[0]?.created_at ?? null,
        href: '/admin/verifikasi',
        detail: 'Bukti transfer menunggu diperiksa. Verifikasi memicu pencarian mitra per segmen.',
      },
      {
        key: 'refund',
        label: 'Refund Menunggu Proses',
        count: refunds.data?.length ?? 0,
        oldestAt: refunds.data?.[0]?.created_at ?? null,
        href: '/admin/pesanan',
        detail: 'Refund pembatalan menunggu ditandai terkirim dengan bukti.',
      },
      {
        key: 'dokumen-mitra',
        label: 'Mitra Menunggu Verifikasi Dokumen',
        count: docMitraIds.size,
        oldestAt: documents.data?.[0]?.created_at ?? null,
        href: '/admin/mitra',
        detail: `${documents.data?.length ?? 0} berkas dokumen menunggu diperiksa.`,
      },
      {
        key: 'sengketa',
        label: 'Sengketa Terbuka',
        count: disputes.data?.length ?? 0,
        oldestAt: disputes.data?.[0]?.created_at ?? null,
        href: '/admin/sengketa',
        detail: 'Pesanan dalam sengketa menunggu keputusan refund penuh, sebagian, atau ditolak.',
      },
    ]

    // Urut mendesak: antrean berisi dulu, yang menunggu paling lama
    // di atas; antrean kosong sesudahnya dengan urutan rencana.
    queues.sort((a, b) => {
      if ((a.count > 0) !== (b.count > 0)) return a.count > 0 ? -1 : 1
      if (a.count === 0) return 0
      const aTime = a.oldestAt ? new Date(a.oldestAt).getTime() : Number.MAX_SAFE_INTEGER
      const bTime = b.oldestAt ? new Date(b.oldestAt).getTime() : Number.MAX_SAFE_INTEGER
      return aTime - bTime
    })

    return { success: true, queues, todayOrders: today.count ?? 0 }
  } catch {
    return { success: false, error: 'Antrean admin gagal dimuat. Coba lagi beberapa saat.' }
  }
}
