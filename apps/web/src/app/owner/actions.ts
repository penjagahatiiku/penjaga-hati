'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/utils/supabase/admin'
import { createClient } from '@/utils/supabase/server'
import { computeCancellationRefund } from '@/utils/server/refund'
import { missingMitraRequirements } from '@/utils/server/mitraDocuments'
import { restoreSuspendedSession, revokeSuspendedSession } from '@/utils/auth/revoke-session'

/**
 * SECURITY: verify the current session belongs to an owner.
 * Never trust an ownerId sent from the client. Returns the authenticated
 * owner's user id (use it for audit fields) or an error.
 */
async function requireOwner(): Promise<{ ownerId: string } | { error: string }> {
  const supabase = await createClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) return { error: 'Silakan login kembali.' }

  const adminClient = createAdminClient()
  const { data: profile } = await adminClient
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'owner') return { error: 'Unauthorized' }
  return { ownerId: user.id }
}

// Mitra Actions
export async function approveMitra(mitraId: string, ownerId: string) {
  try {
    const auth = await requireOwner()
    if ('error' in auth) return { success: false, error: auth.error }
    ownerId = auth.ownerId

    const adminClient = createAdminClient()
    const { data: mitraRow } = await adminClient.from('mitras')
      .select('bank_name, bank_account_number, bank_account_name').eq('id', mitraId).maybeSingle()
    if (!mitraRow) return { success: false, error: 'Mitra tidak ditemukan.' }
    const { data: docs } = await adminClient.from('mitra_documents')
      .select('document_type, verification_status, expires_at').eq('mitra_id', mitraId)
    const missing = missingMitraRequirements(docs ?? [], mitraRow)
    if (missing.length) return { success: false, error: `Belum bisa diverifikasi, kurang: ${missing.join(', ')}.` }
    const { data: updatedRows, error } = await adminClient
      .from('mitras')
      .update({
        is_verified: true,
        updated_at: new Date().toISOString()
      })
      .eq('id', mitraId)
      .select('id')

    if (error) throw error
    if (!updatedRows?.length) return { success: false, error: 'Mitra tidak ditemukan.' }

    // Log in admin activity log if possible (optional but good practice)
    try {
      await adminClient.from('admin_activity_log').insert({
        admin_id: ownerId,
        action: 'register_mitra',
        resource_type: 'mitra',
        resource_id: mitraId,
        new_values: { is_verified: true }
      })
    } catch (logErr) {
      console.warn("Could not write to activity log:", logErr)
    }

    revalidatePath('/owner/mitra')
    revalidatePath('/owner/dashboard')
    return { success: true }
  } catch (err) {
    console.error("Error approving mitra:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menyetujui mitra." }
  }
}

export async function suspendUser(userId: string, ownerId: string, resourceType: 'user' | 'mitra') {
  try {
    const auth = await requireOwner()
    if ('error' in auth) return { success: false, error: auth.error }
    ownerId = auth.ownerId
    if (userId === ownerId) return { success: false, error: 'Tidak dapat menonaktifkan akun sendiri.' }

    const adminClient = createAdminClient()
    const { data: updatedRows, error } = await adminClient
      .from('users')
      .update({
        is_active: false
      })
      .eq('id', userId)
      .select('id')

    if (error) throw error
    if (!updatedRows?.length) return { success: false, error: 'Pengguna tidak ditemukan.' }

    // Cabut sesi berjalan, bukan hanya tandai nonaktif (PR-26).
    await revokeSuspendedSession(adminClient, userId)

    try {
      await adminClient.from('admin_activity_log').insert({
        admin_id: ownerId,
        action: resourceType === 'mitra' ? 'suspend_mitra' : 'suspend_user',
        resource_type: resourceType,
        resource_id: userId,
        new_values: { is_active: false }
      })
    } catch (logErr) {
      console.warn("Could not write to activity log:", logErr)
    }

    revalidatePath('/owner/mitra')
    revalidatePath('/owner/pengguna')
    revalidatePath('/owner/dashboard')
    return { success: true }
  } catch (err) {
    console.error("Error suspending user:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menonaktifkan pengguna." }
  }
}

export async function unsuspendUser(userId: string, ownerId: string, resourceType: 'user' | 'mitra') {
  try {
    const auth = await requireOwner()
    if ('error' in auth) return { success: false, error: auth.error }
    ownerId = auth.ownerId

    const adminClient = createAdminClient()
    const { data: updatedRows, error } = await adminClient
      .from('users')
      .update({
        is_active: true
      })
      .eq('id', userId)
      .select('id')

    if (error) throw error
    if (!updatedRows?.length) return { success: false, error: 'Pengguna tidak ditemukan.' }

    await restoreSuspendedSession(adminClient, userId)

    try {
      await adminClient.from('admin_activity_log').insert({
        admin_id: ownerId,
        action: resourceType === 'mitra' ? 'unsuspend_mitra' : 'unsuspend_user',
        resource_type: resourceType,
        resource_id: userId,
        new_values: { is_active: true }
      })
    } catch (logErr) {
      console.warn("Could not write to activity log:", logErr)
    }

    revalidatePath('/owner/mitra')
    revalidatePath('/owner/pengguna')
    revalidatePath('/owner/dashboard')
    return { success: true }
  } catch (err) {
    console.error("Error unsuspending user:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal mengaktifkan kembali pengguna." }
  }
}

// User Actions
export async function toggleUserStatus(userId: string, currentStatus: boolean, ownerId: string) {
  if (currentStatus) {
    return suspendUser(userId, ownerId, 'user')
  } else {
    return unsuspendUser(userId, ownerId, 'user')
  }
}

// Financial / Withdrawal Actions
export async function approveWithdrawal(withdrawalId: string, ownerId: string) {
  try {
    const auth = await requireOwner()
    if ('error' in auth) return { success: false, error: auth.error }
    ownerId = auth.ownerId

    const adminClient = createAdminClient()
    const now = new Date().toISOString()
    const { data: cur, error: curErr } = await adminClient
      .from('mitra_withdrawals')
      .select('status')
      .eq('id', withdrawalId)
      .maybeSingle()
    if (curErr) throw curErr
    if (!cur || cur.status !== 'pending') return { success: false, error: 'Penarikan sudah diproses.' }
    // CAS + cek baris sebelum refund: tolak 0-baris (sudah diproses pihak lain).
    const { data: approvedRows, error } = await adminClient
      .from('mitra_withdrawals')
      .update({
        status: 'completed',
        approved_by: ownerId,
        approved_at: now,
        completed_at: now,
        updated_at: now
      })
      .eq('id', withdrawalId)
      .eq('status', 'pending')
      .select('id')

    if (error) throw error
    if (!approvedRows?.length) return { success: false, error: 'Penarikan sudah diproses.' }

    revalidatePath('/owner/keuangan')
    revalidatePath('/owner/dashboard')
    return { success: true }
  } catch (err) {
    console.error("Error approving withdrawal:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menyetujui penarikan." }
  }
}

export async function rejectWithdrawal(withdrawalId: string, rejectionReason: string, ownerId: string) {
  try {
    const auth = await requireOwner()
    if ('error' in auth) return { success: false, error: auth.error }
    ownerId = auth.ownerId
    if (!rejectionReason?.trim()) return { success: false, error: 'Alasan penolakan wajib diisi.' }
    const adminClient = createAdminClient()
    // Satu transaksi: status rejected + ledger refund + saldo (PR-11).
    const { data, error } = await adminClient.rpc('reject_withdrawal_transaction', {
      p_withdrawal_id: withdrawalId, p_actor_id: ownerId, p_reason: rejectionReason.trim(),
    })
    if (error) return { success: false, error: error.message || 'Gagal menolak penarikan.' }
    revalidatePath('/owner/keuangan'); revalidatePath('/owner/dashboard')
    return { success: true, data }
  } catch (err) {
    console.error("Error rejecting withdrawal:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menolak penarikan." }
  }
}

// Owner Order Actions
export async function ownerAssignMitra(orderId: string, mitraId: string, ownerId: string) {
  try {
    const auth = await requireOwner()
    if ('error' in auth) return { success: false, error: auth.error }
    ownerId = auth.ownerId

    const adminClient = createAdminClient()

    // Get old order data for audit + guard: jangan hidupkan order terminal,
    // jangan assign mitra tak terverifikasi/tidak ada (samakan guard admin).
    const { data: oldOrder } = await adminClient
      .from('orders')
      .select('mitra_id, status')
      .eq('id', orderId)
      .single()

    if (!oldOrder) return { success: false, error: 'Pesanan tidak ditemukan.' }
    if (['completed', 'cancelled', 'service_done'].includes(oldOrder.status)) {
      return { success: false, error: 'Pesanan sudah selesai/dibatalkan, tidak dapat di-assign.' }
    }
    const { data: mitraCheck } = await adminClient
      .from('mitras')
      .select('id, is_verified, is_available')
      .eq('id', mitraId)
      .maybeSingle()
    if (!mitraCheck) return { success: false, error: 'Mitra tidak ditemukan.' }
    if (!mitraCheck.is_verified || !mitraCheck.is_available) {
      return { success: false, error: 'Mitra tidak tersedia atau belum terverifikasi.' }
    }

    // Alur uang: jangan menugaskan mitra sebelum pembayaran diverifikasi
    // (sama seperti guard RPC complete_order_transaction).
    const { count: verifiedPayments } = await adminClient
      .from('payments')
      .select('id', { count: 'exact', head: true })
      .eq('order_id', orderId)
      .eq('status', 'verified')
    if (!verifiedPayments) return { success: false, error: 'Pembayaran belum diverifikasi, mitra belum dapat ditugaskan.' }

    // Update order: assign mitra dan set status ke 'waiting_mitra' (CAS status lama).
    const { data: assignedRows, error } = await adminClient
      .from('orders')
      .update({
        mitra_id: mitraId,
        status: 'waiting_mitra'
      })
      .eq('id', orderId)
      .eq('status', oldOrder.status)
      .select('id')

    if (error) throw error
    if (!assignedRows?.length) return { success: false, error: 'Status pesanan berubah, coba lagi.' }

    // Log to activity log
    try {
      await adminClient.from('admin_activity_log').insert({
        admin_id: ownerId,
        action: 'assign_mitra',
        resource_type: 'order',
        resource_id: orderId,
        old_values: { mitra_id: oldOrder?.mitra_id, status: oldOrder?.status },
        new_values: { mitra_id: mitraId, status: 'waiting_mitra' }
      })
    } catch (logErr) {
      console.warn("Could not write to activity log:", logErr)
    }

    // Log to order timeline
    try {
      await adminClient.from('order_timeline').insert({
        order_id: orderId,
        event_type: 'mitra_assigned',
        status_before: oldOrder?.status,
        status_after: 'waiting_mitra',
        details: { mitra_id: mitraId },
        triggered_by: 'owner',
        created_by: ownerId
      })
    } catch (logErr) {
      console.warn("Could not write to order timeline:", logErr)
    }

    revalidatePath('/owner/pesanan')
    revalidatePath(`/owner/pesanan/${orderId}`)
    revalidatePath('/owner/dashboard')
    return { success: true }
  } catch (err) {
    console.error("Owner Assign Mitra Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menetapkan mitra." }
  }
}

export async function ownerUpdateOrderStatus(orderId: string, status: string, ownerId: string) {
  try {
    const auth = await requireOwner()
    if ('error' in auth) return { success: false, error: auth.error }
    ownerId = auth.ownerId

    const ALLOWED = ['cancelled', 'completed']
    if (!ALLOWED.includes(status)) return { success: false, error: 'Status tidak diizinkan.' }

    const adminClient = createAdminClient()

    // Get old order data for audit
    const { data: oldOrder } = await adminClient
      .from('orders')
      .select('status, mitra_id, total_amount, start_datetime, package_id, created_at, expected_completion_time')
      .eq('id', orderId)
      .single()

    if (!oldOrder) return { success: false, error: 'Pesanan tidak ditemukan.' }
    if (status === 'cancelled' && (oldOrder.status === 'completed' || oldOrder.status === 'cancelled')) {
      return { success: false, error: 'Pesanan sudah selesai/dibatalkan, tidak dapat dibatalkan lagi.' }
    }
    if (status === 'completed' && oldOrder.status !== 'service_done') {
      return { success: false, error: 'Pesanan hanya dapat diselesaikan dari status Konfirmasi Selesai.' }
    }

    if (status === 'completed') {
      const { error: rpcError } = await adminClient.rpc('complete_order_transaction', { p_order_id: orderId })
      if (rpcError) throw rpcError
      // total_orders_completed di-increment atomik di dalam RPC complete_order_transaction.
    } else {
      const { data: cancelledRows, error } = await adminClient
        .from('orders')
        .update({ status })
        .eq('id', orderId)
        .eq('status', oldOrder.status)
        .select('id')
      if (error) throw error
      if (!cancelledRows?.length) return { success: false, error: 'Status pesanan sudah berubah, coba lagi.' }
    }

    // Cancel oleh owner wajib mencatat refund seperti admin (rumus satu
    // sumber). Tanpa ini order cancelled tanpa jejak uang.
    if (status === 'cancelled') {
      const refundAmount = await computeCancellationRefund(adminClient, { ...oldOrder, id: orderId })
      await adminClient.from('order_cancellations').upsert({
        order_id: orderId,
        cancelled_by: 'owner',
        reason: `Dibatalkan owner (status sebelumnya: ${oldOrder.status})`,
        refund_status: 'pending',
        refund_amount: refundAmount,
        cancelled_at: new Date().toISOString(),
      }, { onConflict: 'order_id' })
    }

    // Log to activity log
    try {
      await adminClient.from('admin_activity_log').insert({
        admin_id: ownerId,
        action: 'update_order_status',
        resource_type: 'order',
        resource_id: orderId,
        old_values: { status: oldOrder?.status },
        new_values: { status }
      })
    } catch (logErr) {
      console.warn("Could not write to activity log:", logErr)
    }

    // Log to order timeline
    try {
      await adminClient.from('order_timeline').insert({
        order_id: orderId,
        event_type: 'owner_status_change',
        status_before: oldOrder?.status,
        status_after: status,
        triggered_by: 'owner',
        created_by: ownerId
      })
    } catch (logErr) {
      console.warn("Could not write to order timeline:", logErr)
    }

    revalidatePath('/owner/pesanan')
    revalidatePath(`/owner/pesanan/${orderId}`)
    revalidatePath('/owner/dashboard')
    return { success: true }
  } catch (err) {
    console.error("Owner Update Order Status Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memperbarui status pesanan." }
  }
}

// ----------------------------------------------------
// NEW SERVER ACTIONS FOR ADMIN MANAGEMENT & METRICS
// ----------------------------------------------------

export async function getAdminAccountsAction() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { success: false, error: 'Unauthorized' }

    const adminClient = createAdminClient()
    const { data: profile } = await adminClient.from('users').select('role').eq('id', user.id).single()
    if (profile?.role !== 'owner') return { success: false, error: 'Unauthorized' }

    const { data, error } = await adminClient
      .from('users')
      .select('id, full_name, email, phone, is_active, created_at')
      .eq('role', 'admin')
      .order('created_at', { ascending: true })

    if (error) throw error
    return { success: true, data: data || [] }
  } catch (err) {
    console.error("getAdminAccountsAction Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal mengambil data admin." }
  }
}

export async function updateAdminProfileAction(
  adminId: string,
  formData: { full_name: string; phone: string; is_active: boolean }
) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { success: false, error: 'Unauthorized' }

    const adminClient = createAdminClient()
    const { data: profile } = await adminClient.from('users').select('role').eq('id', user.id).single()
    if (profile?.role !== 'owner') return { success: false, error: 'Unauthorized' }

    const { error } = await adminClient
      .from('users')
      .update({
        full_name: formData.full_name,
        phone: formData.phone,
        is_active: formData.is_active,
        updated_at: new Date().toISOString()
      })
      .eq('id', adminId)
      .eq('role', 'admin')

    if (error) throw error

    // Toggle aktif admin juga mencabut atau memulihkan sesi (PR-26).
    if (formData.is_active) {
      await restoreSuspendedSession(adminClient, adminId)
    } else {
      await revokeSuspendedSession(adminClient, adminId)
    }

    // Log to activity log
    try {
      await adminClient.from('admin_activity_log').insert({
        admin_id: user.id,
        action: 'update_admin_profile',
        resource_type: 'user',
        resource_id: adminId,
        new_values: formData
      })
    } catch (logErr) {
      console.warn("Could not log activity:", logErr)
    }

    revalidatePath('/owner/admins')
    return { success: true }
  } catch (err) {
    console.error("updateAdminProfileAction Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memperbarui profil admin." }
  }
}

export async function getAdminPerformanceMetricsAction() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return { success: false, error: 'Unauthorized' }

    const adminClient = createAdminClient()
    const { data: profile } = await adminClient.from('users').select('role').eq('id', user.id).single()
    if (profile?.role !== 'owner') return { success: false, error: 'Unauthorized' }

    const { data: logs, error } = await adminClient
      .from('admin_activity_log')
      .select(`
        id,
        admin_id,
        action,
        created_at,
        resource_type,
        resource_id,
        users!admin_activity_log_admin_id_fkey (
          full_name,
          email
        )
      `)
      .order('created_at', { ascending: false })

    if (error) throw error

    return { success: true, data: logs || [] }
  } catch (err) {
    console.error("getAdminPerformanceMetricsAction Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal mengambil metrik kinerja." }
  }
}


/**
 * Undang admin baru (PR-32): tautan email untuk atur kata sandi
 * sendiri, kata sandi tidak pernah diketahui owner. Verifikasi dua
 * langkah diaktifkan admin pada akunnya sendiri; statusnya tidak
 * diklaim dari sini karena belum terbaca dari penyedia autentikasi.
 */
export async function inviteAdminAction(fullName: string, email: string) {
  try {
    const auth = await requireOwner()
    if ('error' in auth) return { success: false, error: auth.error }
    const name = fullName.trim()
    const mail = email.trim().toLowerCase()
    if (name.length < 2) return { success: false, error: 'Nama admin wajib diisi.' }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) return { success: false, error: 'Email admin tidak valid.' }

    const adminClient = createAdminClient()
    const { data: authData, error: authError } = await adminClient.auth.admin.inviteUserByEmail(mail, {
      data: { full_name: name },
    })
    if (authError) {
      if (authError.message.includes('already registered')) {
        return { success: false, error: 'Email sudah terdaftar. Gunakan email lain atau ubah peran akun yang ada lewat pemilik sistem.' }
      }
      return { success: false, error: 'Undangan gagal terkirim. Coba lagi.' }
    }

    const { error: userError } = await adminClient.from('users').upsert({
      id: authData.user.id,
      full_name: name,
      email: mail,
      role: 'admin',
    })
    if (userError) {
      await adminClient.auth.admin.deleteUser(authData.user.id)
      return { success: false, error: 'Profil admin gagal dibuat. Undangan dibatalkan.' }
    }

    await adminClient.from('admin_activity_log').insert({
      admin_id: auth.ownerId,
      action: 'invite_admin',
      resource_type: 'users',
      resource_id: authData.user.id,
      changes: { full_name: name, email: mail },
    })
    revalidatePath('/owner/admins')
    return { success: true }
  } catch (err) {
    console.error('inviteAdminAction Error:', err)
    return { success: false, error: 'Undangan admin gagal. Coba lagi.' }
  }
}
