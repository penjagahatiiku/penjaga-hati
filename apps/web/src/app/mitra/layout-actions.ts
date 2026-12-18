'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'

export async function getMitraLayoutAuthAction() {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, error: 'Unauthorized' }
    }

    const adminClient = createAdminClient()

    const { data: profile } = await adminClient
      .from('users')
      .select('role, full_name, avatar_url')
      .eq('id', user.id)
      .single()

    if (!profile || profile.role !== 'mitra') {
      return { success: false, error: 'Bukan mitra' }
    }

    const { data: mitraData } = await adminClient
      .from('mitras')
      .select('id, is_verified, is_available')
      .eq('user_id', user.id)
      .single()

    if (!mitraData) {
      return { success: false, error: 'Profil mitra tidak ditemukan' }
    }

    // Hitung badge waiting_mitra
    const { count } = await adminClient
      .from('orders')
      .select('*', { count: 'exact', head: true })
      .eq('mitra_id', mitraData.id)
      .eq('status', 'waiting_mitra')

    return {
      success: true,
      userData: {
        id: mitraData.id,
        full_name: profile.full_name || 'Mitra',
        is_verified: mitraData.is_verified,
        is_available: Boolean(mitraData.is_available),
        avatar_url: profile.avatar_url || null,
      },
      pendingCount: count || 0
    }
  } catch (err) {
    return { success: false, error: (err instanceof Error ? err.message : 'Error server') }
  }
}



