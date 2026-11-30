'use server'

import { createAdminClient } from '@/utils/supabase/admin'
import { requireAdmin } from '@/utils/auth/admin'
import { revalidatePath } from 'next/cache'

export async function getHospitalsAction() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, data: [], error: auth.error }
    const { data, error } = await createAdminClient().from('hospitals').select('*').order('name', { ascending: true })
    if (error) throw error
    return { success: true, data: data ?? [] }
  } catch (err: any) {
    console.error('Get Hospitals Error:', err)
    return { success: false, data: [], error: err.message || 'Gagal mengambil rumah sakit.' }
  }
}

export async function addHospitalAction(data: { name: string, city: string, address: string }) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const { error } = await createAdminClient().from('hospitals').insert(data)
    if (error) throw error
    revalidatePath('/admin/hospitals'); revalidatePath('/booking')
    return { success: true }
  } catch (err: any) { console.error('Add Hospital Error:', err); return { success: false, error: err.message || 'Gagal menambahkan rumah sakit.' } }
}

export async function updateHospitalAction(id: string, data: { name: string, city: string, address: string }) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const { error } = await createAdminClient().from('hospitals').update(data).eq('id', id)
    if (error) throw error
    revalidatePath('/admin/hospitals'); revalidatePath('/booking')
    return { success: true }
  } catch (err: any) { console.error('Update Hospital Error:', err); return { success: false, error: err.message || 'Gagal memperbarui rumah sakit.' } }
}

export async function deleteHospitalAction(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const { error } = await createAdminClient().from('hospitals').delete().eq('id', id)
    if (error) throw error
    revalidatePath('/admin/hospitals'); revalidatePath('/booking')
    return { success: true }
  } catch (err: any) { console.error('Delete Hospital Error:', err); return { success: false, error: err.message || 'Gagal menghapus rumah sakit.' } }
}
