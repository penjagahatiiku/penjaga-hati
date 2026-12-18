'use server'

import { requireAdmin } from '@/utils/auth/admin'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'

export async function getWithdrawalsAction() {
  const auth = await requireAdmin()
  if ('error' in auth) return { success: false, data: [], error: auth.error }

  const adminClient = createAdminClient()
  const { data, error } = await adminClient
    .from('mitra_withdrawals')
    .select(
      'id, amount, bank_name, bank_account_number, bank_account_name, status, rejection_reason, requested_at, approved_at, completed_at, mitras(mitra_id:mitra_id, users:users!mitras_user_id_fkey(full_name, phone))'
    )
    .order('requested_at', { ascending: false })
    .limit(100)

  if (error) return { success: false, data: [], error: error.message }
  type WithdrawalJoin = { id: string; amount?: number | null; bank_name?: string | null; bank_account_number?: string | null; bank_account_name?: string | null; status?: string | null; rejection_reason?: string | null; requested_at?: string | null; approved_at?: string | null; completed_at?: string | null; mitras?: { users?: { full_name?: string | null; phone?: string | null } | { full_name?: string | null; phone?: string | null }[] | null } | { users?: { full_name?: string | null; phone?: string | null } | { full_name?: string | null; phone?: string | null }[] | null }[] | null };
  const rows = ((data ?? []) as WithdrawalJoin[]).map((r) => {
    const m = Array.isArray(r.mitras) ? r.mitras[0] : r.mitras
    const u = m ? (Array.isArray(m.users) ? m.users[0] : m.users) : null
    return { ...r, mitra_name: u?.full_name ?? 'Tanpa Nama', mitra_phone: u?.phone ?? '-' }
  })
  return { success: true, data: rows }
}

export async function approveWithdrawalAction(withdrawalId: string) {
  const auth = await requireAdmin()
  if ('error' in auth) return { success: false, error: auth.error }

  const adminClient = createAdminClient()
  const { data: current } = await adminClient
    .from('mitra_withdrawals')
    .select('status')
    .eq('id', withdrawalId)
    .single()
  if (!current) return { success: false, error: 'Penarikan tidak ditemukan.' }
  if (current.status !== 'pending') {
    return { success: false, error: `Penarikan sudah diproses (status: ${current.status}).` }
  }

  const now = new Date().toISOString()
  // Saldo sudah dipotong RPC saat pengajuan; di sini hanya tandai dibayar.
  // CAS + cek baris: update 0-baris (sudah diproses admin lain) tidak boleh sukses.
  const { data: approvedRows, error } = await adminClient
    .from('mitra_withdrawals')
    .update({ status: 'completed', approved_by: auth.userId, approved_at: now, completed_at: now, updated_at: now })
    .eq('id', withdrawalId)
    .eq('status', 'pending')
    .select('id')

  if (error) return { success: false, error: 'Gagal menyetujui penarikan.' }
  if (!approvedRows?.length) return { success: false, error: 'Penarikan sudah diproses.' }

  await adminClient.from('admin_activity_log').insert({
    admin_id: auth.userId,
    action: 'approve_withdrawal',
    resource_type: 'mitra_withdrawal',
    resource_id: withdrawalId,
  }).then(() => undefined, () => undefined)

  revalidatePath('/admin/penarikan')
  revalidatePath('/owner/keuangan')
  return { success: true }
}

export async function rejectWithdrawalAction(withdrawalId: string, reason: string) {
  const auth = await requireAdmin()
  if ('error' in auth) return { success: false, error: auth.error }
  if (!reason || reason.trim().length < 5) {
    return { success: false, error: 'Alasan penolakan wajib diisi (min 5 karakter).' }
  }

  const adminClient = createAdminClient()
  const { data: current } = await adminClient
    .from('mitra_withdrawals')
    .select('status, mitra_id, amount')
    .eq('id', withdrawalId)
    .single()
  if (!current) return { success: false, error: 'Penarikan tidak ditemukan.' }
  if (current.status !== 'pending') {
    return { success: false, error: `Penarikan sudah diproses (status: ${current.status}).` }
  }

  const now = new Date().toISOString()
  // CAS + cek baris SEBELUM refund: tanpa ini, dua reject konkuren sama-sama
  // lolos (update kedua kena 0 baris, tidak error) dan saldo dikredit 2x.
  const { data: rejectedRows, error } = await adminClient
    .from('mitra_withdrawals')
    .update({ status: 'rejected', rejection_reason: reason.trim(), approved_by: auth.userId, approved_at: now, updated_at: now })
    .eq('id', withdrawalId)
    .eq('status', 'pending')
    .select('id')
  if (error) return { success: false, error: 'Gagal menolak penarikan.' }
  if (!rejectedRows?.length) return { success: false, error: 'Penarikan sudah diproses.' }

  // Kembalikan saldo yang dipotong saat pengajuan. RPC wajib; fallback kredit
  // manual dihapus (non-atomik, sumber double-refund saat RPC error parsial).
  // ponytail: refund hanya via RPC `reject_withdrawal_refund`; migrasi Task 4
  // memperkuat RPC itu (FOR UPDATE + guard status). Bila RPC gagal, error
  // eksplisit agar admin bisa retry manual lewat ledger.
  const { error: refundErr } = await adminClient.rpc('reject_withdrawal_refund', {
    p_withdrawal_id: withdrawalId,
    p_mitra_id: current.mitra_id,
    p_amount: current.amount,
  })
  if (refundErr) {
    console.error('Refund penarikan gagal:', refundErr)
    return { success: false, error: 'Penarikan ditolak, tetapi pengembalian saldo gagal. Hubungi dukungan.' }
  }

  revalidatePath('/admin/penarikan')
  revalidatePath('/owner/keuangan')
  return { success: true }
}

