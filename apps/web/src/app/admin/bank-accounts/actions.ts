'use server'

import { createAdminClient } from '@/utils/supabase/admin'
import { requireAdmin } from '@/utils/auth/admin'

const digits = (v: string) => v.replace(/[^0-9]/g, '')

export async function getBankAccountsAction() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error, data: [] }
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('bank_accounts')
      .select('id, account_name, bank_name, account_number, account_holder_name, is_active, is_default, usage_type')
      .order('created_at', { ascending: true })
    if (error) throw error
    return { success: true, data: data ?? [] }
  } catch {
    return { success: false, error: 'Gagal memuat rekening bank.', data: [] }
  }
}

export type BankAccountInput = {
  id?: string
  account_name: string
  bank_name: string
  account_number: string
  account_holder_name: string
  is_active: boolean
  is_default: boolean
  usage_type: string
}

export async function saveBankAccountAction(input: BankAccountInput) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const account_number = digits(input.account_number ?? '')
    if (!input.account_name?.trim() || !input.bank_name?.trim() || account_number.length < 6 || !input.account_holder_name?.trim()) {
      return { success: false, error: 'Nama rekening, bank, nomor (min. 6 digit), dan pemilik wajib diisi.' }
    }
    const usage_type = ['payment_instructions', 'payout', 'operating'].includes(input.usage_type) ? input.usage_type : 'payment_instructions'
    const payload = {
      account_name: input.account_name.trim(),
      bank_name: input.bank_name.trim(),
      account_number,
      account_holder_name: input.account_holder_name.trim(),
      is_active: Boolean(input.is_active),
      is_default: Boolean(input.is_default),
      usage_type,
      updated_at: new Date().toISOString(),
    }
    const admin = createAdminClient()

    if (payload.is_default) {
      const { error } = await admin.from('bank_accounts').update({ is_default: false }).neq('id', input.id ?? '00000000-0000-0000-0000-000000000000')
      if (error) throw error
    }

    let id = input.id
    if (id) {
      const { data, error } = await admin.from('bank_accounts').update(payload).eq('id', id).select('id')
      if (error) throw error
      if (!data?.length) return { success: false, error: 'Rekening tidak ditemukan.' }
    } else {
      const { data, error } = await admin.from('bank_accounts').insert({ ...payload, created_at: new Date().toISOString() }).select('id')
      if (error) throw error
      id = data?.[0]?.id
    }

    await admin.from('admin_activity_log').insert({
      admin_id: auth.userId,
      action: input.id ? 'update_bank_account' : 'add_bank_account',
      resource_type: 'bank_accounts',
      resource_id: id,
      new_values: { bank_name: payload.bank_name, is_default: payload.is_default, usage_type },
    })
    return { success: true }
  } catch {
    return { success: false, error: 'Gagal menyimpan rekening bank.' }
  }
}

export async function deleteBankAccountAction(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const admin = createAdminClient()
    const { data, error } = await admin.from('bank_accounts').delete().eq('id', id).select('id')
    if (error) throw error
    if (!data?.length) return { success: false, error: 'Rekening tidak ditemukan.' }
    await admin.from('admin_activity_log').insert({
      admin_id: auth.userId,
      action: 'delete_bank_account',
      resource_type: 'bank_accounts',
      resource_id: id,
    })
    return { success: true }
  } catch {
    return { success: false, error: 'Gagal menghapus rekening bank.' }
  }
}
