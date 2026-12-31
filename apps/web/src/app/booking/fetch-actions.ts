'use server'

import { createAdminClient } from '@/utils/supabase/admin'
import { createClient } from '@/utils/supabase/server'

export async function getBookingDataAction() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { hospitals: [], mitras: [], packages: [], error: 'Silakan login kembali.' }

    const adminClient = createAdminClient()

    const [hospRes, mitraRes, pkgRes] = await Promise.all([
      adminClient
        .from('hospitals')
        .select('*')
        .order('name', { ascending: true }),
      // Daftar mitra pilihan customer hanya lewat RPC kolom aman
      // get_available_mitras (terverifikasi + tersedia; id, nama, avatar,
      // gender, spesialisasi, rating ulasan nyata, total order, pengalaman,
      // bio, is_verified). Tabel mitras tidak dibaca langsung: memuat data
      // sensitif (telepon, rekening, GPS). RPC dipanggil dengan sesi user
      // (grant authenticated), bukan service role.
      supabase.rpc('get_available_mitras'),
      adminClient
        .from('service_packages')
        .select('*')
        .eq('is_active', true)
        .order('customer_price', { ascending: true })
    ])

    if (mitraRes.error) {
      console.error('get_available_mitras gagal:', mitraRes.error.message)
    }

    return {
      hospitals: hospRes.data || [],
      mitras: (mitraRes.data || []).filter((m: { is_verified?: boolean }) => m.is_verified),
      packages: pkgRes.data || []
    }
  } catch (err) {
    console.error('getBookingDataAction Error:', err)
    return { hospitals: [], mitras: [], packages: [] }
  }
}
