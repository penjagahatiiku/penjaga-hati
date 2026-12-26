'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { resolveMitraId } from '@/utils/auth/mitra'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

const errMsg = (e: unknown) =>
  e instanceof Error ? e.message : 'Terjadi kesalahan tak terduga.'

// Batasi pagination agar nilai ekstrem dari client tidak membebani query.
const clampPagination = (limit: number, offset: number) => ({
  limit: Math.min(Math.max(1, Math.floor(limit) || 1), 100),
  offset: Math.max(0, Math.floor(offset) || 0),
})

/** Riwayat ledger saldo mitra (earning/withdrawal/refund), terbaru dulu. */
export async function getMitraLedgerAction(mitraId: string, limit: number = 50) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: [], error: auth.error }
    const page = clampPagination(limit, 0)

    const adminClient = createAdminClient()
    const { data, error } = await adminClient
      .from('mitra_ledger')
      .select('id, entry_type, amount, balance_after, note, created_at, order_id, order_segment_id')
      .eq('mitra_id', auth.mitraId)
      .order('created_at', { ascending: false })
      .limit(page.limit)
    if (error) throw error
    return { success: true, data: data ?? [] }
  } catch {
    return { success: false, data: [], error: 'Gagal memuat riwayat saldo.' }
  }
}

/**
 * Get mitra earnings summary
 * Includes balance, total earnings, pending payments, etc
 */
export async function getMitraEarningsAction(mitraId: string, timeframe: 'month' | 'year' | 'all' = 'month') {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: null, error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()

    // Calculate date range based on timeframe
    const now = new Date()
    let startDate = new Date()

    if (timeframe === 'month') {
      startDate.setMonth(now.getMonth() - 1)
    } else if (timeframe === 'year') {
      startDate.setFullYear(now.getFullYear() - 1)
    } else {
      startDate = new Date('2000-01-01') // All time
    }

    // Fetch orders for this mitra. Pendapatan mitra = mitra_earnings
    // (kolom yang benar-benar dikreditkan ke saldo oleh RPC penyelesaian).
    const { data: orders, error: ordersError } = await adminClient
      .from('orders')
      .select(`
        id,
        order_number,
        created_at,
        status,
        mitra_earnings,
        payments (
          id,
          amount,
          status
        )
      `)
      .eq('mitra_id', mitraId)
      .gte('created_at', startDate.toISOString())
      .order('created_at', { ascending: false })

    if (ordersError) throw ordersError

    // Get balance from mitras table directly
    const { data: mitraData } = await adminClient
      .from('mitras')
      .select('balance')
      .eq('id', mitraId)
      .single()

    // Calculate statistics
    const stats = {
      total_completed_orders: orders?.filter(o => o.status === 'completed').length || 0,
      total_in_progress: orders?.filter(o => o.status === 'in_progress').length || 0,
      total_accepted: orders?.filter(o => o.status === 'accepted').length || 0,
      total_earnings: 0,
      verified_earnings: 0,
      pending_earnings: 0,
      balance: mitraData?.balance || 0
    }

    // Pendapatan dihitung dari mitra_earnings untuk order completed saja.
    // Payment dipakai hanya untuk klasifikasi pending/verified.
    orders?.forEach(order => {
      const paymentData = order.payments
      const payment = paymentData ? (Array.isArray(paymentData) ? paymentData[0] : paymentData) : null
      const earnings = order.status === 'completed' ? (Number(order.mitra_earnings) || 0) : 0
      stats.total_earnings += earnings
      if (payment?.status === 'verified') {
        stats.verified_earnings += earnings
      } else if (payment?.status === 'pending' && order.status === 'completed') {
        stats.pending_earnings += earnings
      }
    })

    return { success: true, data: stats }
  } catch (err) {
    console.error(err)
    return { success: false, data: null, error: errMsg(err) }
  }
}

/**
 * Get detailed earnings breakdown
 * Shows earnings per order with dates and amounts
 */
export async function getMitraEarningsDetailAction(
  mitraId: string,
  limit: number = 50,
  offset: number = 0
) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: null, error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()
    const page = clampPagination(limit, offset)

    const { data: orders, error, count } = await adminClient
      .from('orders')
      .select(
        `
        id,
        order_number,
        patient_name,
        status,
        mitra_earnings,
        created_at,
        hospitals:hospital_id (name),
        service_packages:package_id (name, base_price),
        payments (
          id,
          amount,
          status,
          created_at,
          verified_at
        )
      `,
        { count: 'exact' }
      )
      .eq('mitra_id', mitraId)
      .order('created_at', { ascending: false })
      .range(page.offset, page.offset + page.limit - 1)

    if (error) throw error

    return {
      success: true,
      data: {
        orders: orders || [],
        total: count || 0,
        limit: page.limit,
        offset: page.offset,
      },
    }
  } catch (err) {
    console.error(err)
    return { success: false, data: null, error: errMsg(err) }
  }
}

/**
 * Ekspor lengkap pendapatan + penarikan mitra (maks 1000 baris per jenis).
 * Dipakai tombol CSV agar tidak hanya 20 baris yang termuat di halaman.
 */
export async function getMitraExportDataAction(mitraId: string) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, error: auth.error, data: null }
    mitraId = auth.mitraId
    const adminClient = createAdminClient()

    const [{ data: orders, error: ordersError }, { data: withdrawals, error: withdrawalsError }] = await Promise.all([
      adminClient
        .from('orders')
        .select(`id, patient_name, status, mitra_earnings, created_at, service_packages:package_id (name), payments (amount, status)`)
        .eq('mitra_id', mitraId)
        .order('created_at', { ascending: false })
        .limit(1000),
      adminClient
        .from('mitra_withdrawals')
        .select('id, amount, status, bank_name, bank_account_number, bank_account_name, rejection_reason, requested_at, approved_at, completed_at')
        .eq('mitra_id', mitraId)
        .order('requested_at', { ascending: false })
        .limit(1000),
    ])
    if (ordersError) throw ordersError
    if (withdrawalsError) throw withdrawalsError

    return { success: true, data: { orders: orders || [], withdrawals: withdrawals || [] } }
  } catch (err) {
    console.error(err)
    return { success: false, error: errMsg(err), data: null }
  }
}

/**
 * Get withdrawal history
 * Shows all past withdrawal requests and their status
 */
export async function getWithdrawalHistoryAction(
  mitraId: string,
  limit: number = 50,
  offset: number = 0
) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: null, error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()
    const page = clampPagination(limit, offset)

    const { data: withdrawals, error, count } = await adminClient
      .from('mitra_withdrawals')
      .select('*', { count: 'exact' })
      .eq('mitra_id', mitraId)
      .order('created_at', { ascending: false })
      .range(page.offset, page.offset + page.limit - 1)

    if (error) {
      if (error.code === '42P01') {
        // Table doesn't exist yet, return empty
        return {
          success: true,
          data: {
            withdrawals: [],
            total: 0,
            limit: page.limit,
            offset: page.offset,
            message: 'Fitur penarikan dana sedang dipersiapkan',
          },
        }
      }
      throw error
    }

    return {
      success: true,
      data: {
        withdrawals: withdrawals || [],
        total: count || 0,
        limit: page.limit,
        offset: page.offset,
      },
    }
  } catch (err) {
    console.error(err)
    return { success: false, data: null, error: errMsg(err) }
  }
}

// Input keuangan masuk dari client — divalidasi ketat di trust boundary.
// Batas nominal TIDAK di schema: dibaca dari setting (min/max_withdrawal_amount)
// di requestWithdrawalAction agar satu sumber kebenaran dengan Pengaturan.
const withdrawalSchema = z.object({
  amount: z
    .number()
    .int('Jumlah penarikan harus bilangan bulat.')
    .positive('Jumlah penarikan tidak valid.'),
  bank_name: z.string().trim().min(2, 'Data rekening bank tidak lengkap.'),
  bank_account_number: z
    .string()
    .trim()
    .regex(/^[\d-]{5,30}$/, 'Nomor rekening tidak valid.'),
  bank_account_name: z.string().trim().min(2, 'Nama pemilik rekening tidak lengkap.'),
})

/**
 * Request a withdrawal
 * Creates a new withdrawal record with pending status
 * Admin must approve before funds are transferred
 */
export async function requestWithdrawalAction(
  mitraId: string,
  data: z.infer<typeof withdrawalSchema>
) {
  try {
    // Validate input (amount, bank details) — trust boundary.
    const parsed = withdrawalSchema.safeParse(data)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? 'Input tidak valid.' }
    }
    const input = parsed.data

    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, error: 'Silakan login kembali.' }
    }

    // Verify mitra ownership
    const adminClient = createAdminClient()
    const { data: mitra, error: mitraError } = await adminClient
      .from('mitras')
      .select('id, user_id')
      .eq('id', mitraId)
      .single()

    if (mitraError || !mitra) {
      return { success: false, error: 'Profil mitra tidak ditemukan.' }
    }

    if (mitra.user_id !== user.id) {
      return { success: false, error: 'Anda tidak berhak mengakses profil ini.' }
    }

    // Cek saldo dengan membaca tabel mitras
    const { data: mitraData } = await adminClient
      .from('mitras')
      .select('balance')
      .eq('id', mitraId)
      .single()

    const availableBalance = mitraData?.balance || 0

    // Batas penarikan dari setting (satu sumber kebenaran).
    const { data: wSettings } = await adminClient
      .from('system_settings')
      .select('setting_key, setting_value')
      .in('setting_key', ['min_withdrawal_amount', 'max_withdrawal_amount']);
    const wMap = new Map((wSettings ?? []).map((s) => [s.setting_key, s.setting_value]));
    const minWithdrawal = Number(wMap.get('min_withdrawal_amount') ?? 100_000) || 100_000;
    const maxWithdrawal = Number(wMap.get('max_withdrawal_amount') ?? 50_000_000) || 50_000_000;
    if (input.amount < minWithdrawal) {
      return { success: false, error: `Minimum penarikan Rp ${minWithdrawal.toLocaleString('id-ID')}.` }
    }
    if (input.amount > maxWithdrawal) {
      return { success: false, error: `Maksimum penarikan Rp ${maxWithdrawal.toLocaleString('id-ID')}.` }
    }

    if (input.amount > availableBalance) {
      return {
        success: false,
        error: `Saldo tidak cukup. Saldo tersedia: Rp ${availableBalance.toLocaleString('id-ID')}`,
      }
    }

    // Call RPC request_withdrawal_transaction
    const { error: rpcError } = await adminClient.rpc('request_withdrawal_transaction', {
      p_mitra_id: mitraId,
      p_amount: input.amount,
      p_bank_name: input.bank_name,
      p_bank_account_number: input.bank_account_number,
      p_bank_account_name: input.bank_account_name,
    });

    if (rpcError) {
      if (rpcError.code === '42883') { // function does not exist
        return {
          success: false,
          error: 'Fitur penarikan sedang dalam pengembangan (Prosedur tidak ditemukan). Silakan hubungi admin.'
        }
      }
      throw rpcError
    }

    revalidatePath('/mitra/pendapatan')

    return { success: true, data: { amount: input.amount, status: 'pending' } }
  } catch (err) {
    console.error(err)
    return { success: false, error: errMsg(err) || 'Gagal membuat permintaan penarikan.' }
  }
}

/**
 * Get available balance for withdrawal
 * Only counts verified payments from completed orders
 */
export async function getAvailableBalanceAction(mitraId: string) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: null, error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()

    // Get balance from mitras table
    const { data: mitraData, error } = await adminClient
      .from('mitras')
      .select('balance')
      .eq('id', mitraId)
      .single()

    if (error) throw error

    const balance = mitraData?.balance || 0

    return { success: true, data: { available_balance: balance } }
  } catch (err) {
    console.error(err)
    return { success: false, data: null, error: errMsg(err) }
  }
}

/**
 * Get balance summary
 * Shows available, pending, and total earned
 */
export async function getBalanceSummaryAction(mitraId: string) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: null, error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()

    // Get all orders for this mitra
    const { data: orders, error } = await adminClient
      .from('orders')
      .select('status, mitra_earnings, payments (status, amount)')
      .eq('mitra_id', mitraId)

    if (error) throw error

    // Get balance from mitras table
    const { data: mitraData } = await adminClient
      .from('mitras')
      .select('balance')
      .eq('id', mitraId)
      .single()

    const available = mitraData?.balance || 0
    let pending = 0
    let total = 0

    orders?.forEach(order => {
      const paymentData = order.payments
      const payment = paymentData ? (Array.isArray(paymentData) ? paymentData[0] : paymentData) : null
      const earnings = order.status === 'completed' ? (Number((order as { mitra_earnings?: number }).mitra_earnings) || 0) : 0
      total += earnings
      if (order.status === 'completed' && payment?.status === 'pending') {
        pending += earnings
      }
    })

    return {
      success: true,
      data: {
        available_balance: available,
        pending_balance: pending,
        total_earned: total
      }
    }
  } catch (err) {
    console.error(err)
    return { success: false, data: null, error: errMsg(err) }
  }
}


