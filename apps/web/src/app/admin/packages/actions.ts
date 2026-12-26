'use server'

import { createAdminClient } from '@/utils/supabase/admin'
import { requireAdmin } from '@/utils/auth/admin'
import { revalidatePath } from 'next/cache'
import { validatePackageInput, defaultShiftPattern } from '@/utils/server/pricing'

export async function getPackagesAction() {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const adminClient = createAdminClient()
    const { data, error } = await adminClient
      .from('service_packages')
      .select('*')
      .order('duration_hours', { ascending: true })
      
    if (error) throw error
    return { success: true, data }
  } catch (err) {
    console.error("Get Packages Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengambil paket layanan.' }
  }
}

type PackageInput = {
  name: string
  description: string
  duration_hours: number
  customer_price: number
  shift_pattern?: string
  is_active?: boolean
}

const cleanPackage = (data: PackageInput) => ({
  name: data.name?.trim() ?? '',
  description: data.description?.trim() ?? '',
  duration_hours: Number(data.duration_hours) || 0,
  customer_price: Number(data.customer_price) || 0,
  // base_price dipertahankan sebagai cermin selama transisi, bukan sumber harga.
  base_price: Number(data.customer_price) || 0,
  shift_pattern: data.shift_pattern?.trim() || defaultShiftPattern(Number(data.duration_hours) || 0),
  tier: null,
  is_active: data.is_active ?? true,
})

const validatePackage = (data: PackageInput): string | null => {
  const c = cleanPackage(data)
  if (c.name.length < 3) return 'Nama paket wajib diisi (min 3 karakter).'
  return validatePackageInput({
    durationHours: c.duration_hours,
    customerPrice: c.customer_price,
    shiftPattern: c.shift_pattern,
  })
}

export async function addPackageAction(data: PackageInput) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const invalid = validatePackage(data)
    if (invalid) return { success: false, error: invalid }
    const adminClient = createAdminClient()
    const { error } = await adminClient.from('service_packages').insert(cleanPackage(data))
    
    if (error) throw error
    
    revalidatePath('/admin/packages')
    revalidatePath('/booking')
    return { success: true }
  } catch (err) {
    console.error("Add Package Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menambahkan paket layanan.' }
  }
}

export async function updatePackageAction(id: string, data: PackageInput) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const invalid = validatePackage(data)
    if (invalid) return { success: false, error: invalid }
    const adminClient = createAdminClient()
    const { data: updatedRows, error } = await adminClient.from('service_packages').update(cleanPackage(data)).eq('id', id).select('id')
    
    if (error) throw error
    if (!updatedRows || updatedRows.length === 0) return { success: false, error: 'Paket tidak ditemukan.' }
    
    revalidatePath('/admin/packages')
    revalidatePath('/booking')
    return { success: true }
  } catch (err) {
    console.error("Update Package Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal memperbarui paket layanan.' }
  }
}

export async function deletePackageAction(id: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const adminClient = createAdminClient()
    
    // Tolak hapus bila paket masih dirujuk order: riwayat transaksi tidak boleh hilang.
    const { count, error: ordersGetError } = await adminClient
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('package_id', id)

    if (ordersGetError) throw ordersGetError
    if ((count ?? 0) > 0) {
      return { success: false, error: `Paket masih dipakai ${count} pesanan. Nonaktifkan lewat edit harga/nama bila perlu, jangan hapus.` }
    }

    // Akhirnya, hapus paket yang tidak terpakai (cek baris: id tak ada != sukses)
    const { data: deletedRows, error } = await adminClient.from('service_packages').delete().eq('id', id).select('id')

    if (error) throw error
    if (!deletedRows?.length) {
      return { success: false, error: 'Paket layanan tidak ditemukan.' }
    }
    
    revalidatePath('/admin/packages')
    revalidatePath('/booking')
    return { success: true }
  } catch (err) {
    console.error("Delete Package Error:", err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menghapus paket layanan.' }
  }
}

