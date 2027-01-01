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

export type AdminDashboardStats = {
  totalOrders: number
  activeOrders: number
  completedOrders: number
  cancelledOrders: number
  mitraSiap: number
  mitraTotal: number
  hospitals: number
  omzetBulanIni: number
  pesanan7Hari: { label: string; count: number }[]
}

export async function getAdminQueueAction(): Promise<
  | { success: true; queues: AdminQueue[]; todayOrders: number; stats: AdminDashboardStats }
  | { success: false; error: string }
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

    const tujuhHariLalu = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000)
    const awalBulan = new Date(
      `${new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit' }).format(new Date())}-01T00:00:00+07:00`,
    ).toISOString()
    const [segments, payments, refunds, documents, disputes, today, allOrders, mitras, hospitals, omzet] =
      await Promise.all([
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
      admin.from('orders').select('status, created_at').order('created_at', { ascending: false }).limit(1000),
      admin.from('mitras').select('is_verified, is_available').limit(500),
      admin.from('hospitals').select('id', { count: 'exact', head: true }),
      admin
        .from('payments')
        .select('amount')
        .in('status', ['verified', 'completed'])
        .gte('created_at', awalBulan)
        .limit(1000),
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
        label: 'Keluhan Terbuka',
        count: disputes.data?.length ?? 0,
        oldestAt: disputes.data?.[0]?.created_at ?? null,
        href: '/admin/sengketa',
        detail: 'Keluhan customer atau mitra menunggu keputusan admin, termasuk refund penuh, sebagian, atau ditolak.',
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

    const orderRows = allOrders.data ?? []
    const hariLabel = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'short' })
    const pesanan7Hari = Array.from({ length: 7 }, (_, i) => {
      const hari = new Date(tujuhHariLalu.getTime() + i * 24 * 60 * 60 * 1000)
      const kunci = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(hari)
      return {
        label: hariLabel.format(hari),
        count: orderRows.filter(
          (row) =>
            new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(row.created_at)) === kunci,
        ).length,
      }
    })
    const stats: AdminDashboardStats = {
      totalOrders: orderRows.length,
      activeOrders: orderRows.filter((row) =>
        ['pending', 'pending_payment', 'confirmed', 'in_progress', 'disputed'].includes(row.status),
      ).length,
      completedOrders: orderRows.filter((row) => row.status === 'completed').length,
      cancelledOrders: orderRows.filter((row) => row.status === 'cancelled').length,
      mitraSiap: (mitras.data ?? []).filter((row) => row.is_verified && row.is_available).length,
      mitraTotal: mitras.data?.length ?? 0,
      hospitals: hospitals.count ?? 0,
      omzetBulanIni: (omzet.data ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0),
      pesanan7Hari,
    }
    return { success: true, queues, todayOrders: today.count ?? 0, stats }
  } catch {
    return { success: false, error: 'Dashboard admin gagal dimuat. Coba lagi beberapa saat.' }
  }
}
