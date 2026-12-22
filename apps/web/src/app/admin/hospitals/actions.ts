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
  } catch (err) {
    console.error('Get Hospitals Error:', err)
    return { success: false, data: [], error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengambil rumah sakit.' }
  }
}

type HospitalInput = {
  name: string
  city: string
  address: string
  latitude?: number | null
  longitude?: number | null
}

const cleanHospital = (data: HospitalInput) => ({
  name: data.name?.trim() ?? '',
  city: data.city?.trim() ?? '',
  address: data.address?.trim() ?? '',
  latitude: typeof data.latitude === 'number' && Number.isFinite(data.latitude) ? data.latitude : null,
  longitude: typeof data.longitude === 'number' && Number.isFinite(data.longitude) ? data.longitude : null,
})

const validateHospital = (data: HospitalInput) => {
  const c = cleanHospital(data)
  if (c.name.length < 2) return 'Nama rumah sakit wajib diisi (min 2 karakter).'
  if (c.city.length < 2) return 'Kota wajib diisi.'
  if (c.address.length < 5) return 'Alamat wajib diisi (min 5 karakter).'
  if ((c.latitude === null) !== (c.longitude === null)) return 'Latitude dan longitude harus diisi bersamaan.'
  if (c.latitude !== null && (c.latitude < -90 || c.latitude > 90)) return 'Latitude tidak valid (-90 sampai 90).'
  if (c.longitude !== null && (c.longitude < -180 || c.longitude > 180)) return 'Longitude tidak valid (-180 sampai 180).'
  return null
}

export async function addHospitalAction(data: HospitalInput) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const invalid = validateHospital(data)
    if (invalid) return { success: false, error: invalid }
    const { error } = await createAdminClient().from('hospitals').insert(cleanHospital(data))
    if (error) throw error
    revalidatePath('/admin/hospitals'); revalidatePath('/booking')
    return { success: true }
  } catch (err) { console.error('Add Hospital Error:', err); return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menambahkan rumah sakit.' } }
}

export async function updateHospitalAction(id: string, data: HospitalInput) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const invalid = validateHospital(data)
    if (invalid) return { success: false, error: invalid }
    const { data: updatedRows, error } = await createAdminClient().from('hospitals').update(cleanHospital(data)).eq('id', id).select('id')
    if (error) throw error
    if (!updatedRows || updatedRows.length === 0) return { success: false, error: 'Rumah sakit tidak ditemukan.' }
    revalidatePath('/admin/hospitals'); revalidatePath('/booking')
    return { success: true }
  } catch (err) { console.error('Update Hospital Error:', err); return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal memperbarui rumah sakit.' } }
}

export async function deleteHospitalAction(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const { data: deletedRows, error } = await createAdminClient().from('hospitals').delete().eq('id', id).select('id')
    if (error) throw error
    if (!deletedRows?.length) return { success: false, error: 'Rumah sakit tidak ditemukan.' }
    revalidatePath('/admin/hospitals'); revalidatePath('/booking')
    return { success: true }
  } catch (err) { console.error('Delete Hospital Error:', err); return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menghapus rumah sakit.' } }
}

