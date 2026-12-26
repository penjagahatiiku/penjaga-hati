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
      adminClient
        .from('mitras')
        .select('id, gender, specializations, is_available, is_verified, users!inner(full_name, avatar_url)')
        .eq('is_verified', true)
        .eq('is_available', true),
      adminClient
        .from('service_packages')
        .select('*')
        .eq('is_active', true)
        .order('customer_price', { ascending: true })
    ])

    return {
      hospitals: hospRes.data || [],
      mitras: mitraRes.data || [],
      packages: pkgRes.data || []
    }
  } catch (err) {
    console.error('getBookingDataAction Error:', err)
    return { hospitals: [], mitras: [], packages: [] }
  }
}

