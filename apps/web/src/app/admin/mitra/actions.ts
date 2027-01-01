'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireAdmin } from '@/utils/auth/admin'
import { revalidatePath } from 'next/cache'
import { isMitraVerified, missingMitraRequirements } from '@/utils/server/mitraDocuments'
import { getMitraReviewSummaries, getMitraReviewSummary } from '@/utils/server/mitraRating'
import { revokeSuspendedSession } from '@/utils/auth/revoke-session'

export async function registerMitraAction(formData: FormData) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }

    const fullName = formData.get('full_name') as string
    const email = formData.get('email') as string
    const phone = formData.get('phone') as string
    const gender = formData.get('gender') as string || 'Perempuan'
    const skillsString = formData.get('skills') as string
    const bankName = formData.get('bank_name') as string
    const bankAccountNumber = formData.get('bank_account_number') as string
    const bankAccountName = formData.get('bank_account_name') as string
    
    // Get admin user for audit logging
    const supabase = await createClient()
    const { data: { user: adminUser } } = await supabase.auth.getUser()

    // Split skills by comma and trim
    const skillsArray = skillsString ? skillsString.split(',').map(s => s.trim()).filter(Boolean) : []

    const adminClient = createAdminClient()

    // 1. Undangan atur password sendiri lewat email (PR-13), tanpa password
    // yang diketahui admin dan tanpa toast password.
    const { data: authData, error: authError } = await adminClient.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
    })

    if (authError) {
      if (authError.message.includes('already registered')) {
        return { success: false, error: 'Email sudah terdaftar di sistem.' }
      }
      return { success: false, error: authError.message }
    }

    const userId = authData.user.id

    const { error: userError } = await adminClient.from('users').upsert({
      id: userId,
      full_name: fullName,
      phone: phone,
      email: email,
      role: 'mitra'
    })

    if (userError) {
      console.error("Gagal insert ke users:", userError)
      // Attempt cleanup
      await adminClient.auth.admin.deleteUser(userId)
      
      if (userError.code === '23505' && userError.message.includes('users_phone_key')) {
        return { success: false, error: 'Nomor WhatsApp sudah terdaftar di sistem. Gunakan nomor lain.' }
      }
      return { success: false, error: 'Gagal membuat profil pengguna. Silakan coba lagi.' }
    }

    // 3. Insert ke tabel public.mitras
    const { error: mitraError } = await adminClient.from('mitras').insert({
      user_id: userId,
      gender: gender,
      specializations: skillsArray,
      bank_name: bankName,
      bank_account_number: bankAccountNumber,
      bank_account_name: bankAccountName,
      is_verified: false, // Pending verification by admin
      is_available: false // baru: tidak tampil sampai terverifikasi + jadwal diatur
    })

    if (mitraError) {
      console.error("Gagal insert ke mitras:", mitraError)
      return { success: false, error: 'Gagal membuat profil mitra.' }
    }

    // Log action (optional, wrap in try-catch so it won't crash if table doesn't exist yet)
    if (adminUser) {
      try {
        await adminClient.from('admin_activity_log').insert({
          admin_id: adminUser.id,
          action: 'register_mitra',
          resource_type: 'mitra',
          resource_id: userId,
          changes: { full_name: fullName, email, phone }
        })
      } catch (logErr) {
        console.warn("Gagal mencatat log aktivitas admin:", logErr)
      }
    }

    revalidatePath('/admin/mitra')
    return { success: true }

  } catch (err) {
    console.error("Register Mitra Error:", err)
    return { success: false, error: 'Terjadi kesalahan sistem yang tidak terduga.' }
  }
}

export async function getMitrasAction() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return []

    const adminClient = createAdminClient()

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') return []

    const { data, error } = await adminClient
      .from('mitras')
      .select(`
        id,
        specializations,
        average_rating,
        is_verified,
        is_available,
        latitude,
        longitude,
        location_updated_at,
        bank_name,
        bank_account_number,
        bank_account_name,
        users!mitras_user_id_fkey (id, full_name, phone, created_at)
      `)
      .order('id', { ascending: false })

    if (error) {
      console.error("Error fetching mitras:", error)
      return []
    }
    const rows = data || []
    // Label terverifikasi dan rating diturunkan dari dokumen + reviews
    // terpublikasi, bukan flag/kolom cache mentah (temuan 31 Des 2026).
    const mitraIds = rows.map((row) => row.id)
    const [{ data: docs }, reviewSummaries] = await Promise.all([
      mitraIds.length
        ? adminClient
            .from('mitra_documents')
            .select('mitra_id, document_type, verification_status, expires_at')
            .in('mitra_id', mitraIds)
        : Promise.resolve({ data: [] }),
      getMitraReviewSummaries(adminClient, mitraIds),
    ])
    return rows.map((row) => {
      const summary = reviewSummaries.get(row.id)
      return {
        ...row,
        average_rating: summary?.averageRating ?? null,
        total_reviews: summary?.totalReviews ?? 0,
        verified_effective: isMitraVerified(
          row.is_verified,
          (docs ?? []).filter((doc) => doc.mitra_id === row.id),
          row,
        ),
      }
    })
  } catch (err) {
    console.error("Server Action getMitras Error:", err)
    return []
  }
}

export async function getMitraDetailAction(mitraId: string) {
  try {
    // SECURITY: memakai service_role, wajib pastikan pemanggil admin/owner.
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }

    const adminClient = createAdminClient()
    const { data: mitra, error: mitraError } = await adminClient
      .from('mitras')
      .select(`
        *,
        users:user_id (id, full_name, phone, email, created_at)
      `)
      .eq('id', mitraId)
      .single()

    if (mitraError) throw mitraError

    const { data: orders, error: ordersError } = await adminClient
      .from('orders')
      .select(`
        *,
        users:user_id (full_name, phone),
        hospitals:hospital_id (name),
        service_packages:package_id (name)
      `)
      .eq('mitra_id', mitraId)
      .order('created_at', { ascending: false })

    if (ordersError) throw ordersError

    // Derivasi tampilan: verified hanya bila dokumen wajib approved,
    // rating/jumlah ulasan dari reviews terpublikasi (bukan cache).
    const [{ data: docs }, reviewSummary] = await Promise.all([
      adminClient
        .from('mitra_documents')
        .select('document_type, verification_status, expires_at')
        .eq('mitra_id', mitraId),
      getMitraReviewSummary(adminClient, mitraId),
    ])
    const missingRequirements = missingMitraRequirements(docs ?? [], mitra)
    const mitraWithDerived = {
      ...mitra,
      average_rating: reviewSummary.averageRating,
      total_reviews: reviewSummary.totalReviews,
      verified_effective: mitra.is_verified === true && missingRequirements.length === 0,
      missing_requirements: missingRequirements,
    }

    return { success: true, data: { mitra: mitraWithDerived, orders } }
  } catch (err) {
    console.error("Server Action getMitraDetail Error:", err)
    return { success: false, error: 'Gagal mengambil data detail mitra.' }
  }
}

/**
 * Approve mitra (set is_verified = true)
 */
export async function approveMitraAction(mitraId: string, notes?: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { success: false, error: 'Not authenticated' }

    const adminClient = createAdminClient()

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: 'Unauthorized' }
    }

    const { data: mitraRow } = await adminClient.from('mitras')
      .select('bank_name, bank_account_number, bank_account_name').eq('id', mitraId).maybeSingle()
    if (!mitraRow) return { success: false, error: 'Mitra tidak ditemukan.' }
    const { data: docs } = await adminClient.from('mitra_documents')
      .select('document_type, verification_status, expires_at').eq('mitra_id', mitraId)
    const missing = missingMitraRequirements(docs ?? [], mitraRow)
    if (missing.length) return { success: false, error: `Belum bisa diverifikasi, kurang: ${missing.join(', ')}.` }
    const { data: updatedApprove, error } = await adminClient
      .from('mitras')
      .update({ is_verified: true })
      .eq('id', mitraId)
      .select('id')

    if (error) throw error
    if (!updatedApprove || updatedApprove.length === 0) return { success: false, error: 'Mitra tidak ditemukan.' }

    // Log action
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'approve_mitra',
      resource_type: 'mitra',
      resource_id: mitraId,
      changes: { is_verified: true, notes: notes || 'Approved' }
    })

    revalidatePath('/admin/mitra')
    revalidatePath(`/admin/mitra/${mitraId}`)

    return { success: true }
  } catch (err) {
    console.error('Approve Mitra Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Reject mitra (set is_verified = false)
 */
export async function rejectMitraAction(mitraId: string, reason: string) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { success: false, error: 'Not authenticated' }

    const adminClient = createAdminClient()

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: 'Unauthorized' }
    }

    if (!reason || reason.length < 5) {
      return { success: false, error: 'Reason required (min 5 characters)' }
    }

    // Update mitra
    const { data: updatedReject, error } = await adminClient
      .from('mitras')
      .update({ is_verified: false })
      .eq('id', mitraId)
      .select('id')

    if (error) throw error
    if (!updatedReject || updatedReject.length === 0) return { success: false, error: 'Mitra tidak ditemukan.' }

    // Log action with reason
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'reject_mitra',
      resource_type: 'mitra',
      resource_id: mitraId,
      changes: { is_verified: false, rejection_reason: reason }
    })

    revalidatePath('/admin/mitra')
    revalidatePath(`/admin/mitra/${mitraId}`)

    return { success: true }
  } catch (err) {
    console.error('Reject Mitra Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Suspend mitra (set is_active = false)
 */
export async function suspendMitraAction(mitraId: string, reason: string, duration?: number) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) return { success: false, error: 'Not authenticated' }

    const adminClient = createAdminClient()

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: 'Unauthorized' }
    }

    if (!reason || reason.length < 5) {
      return { success: false, error: 'Reason required (min 5 characters)' }
    }

    const { data: mitraRow, error: mitraFetchError } = await adminClient
      .from('mitras')
      .select('user_id')
      .eq('id', mitraId)
      .maybeSingle()
    if (mitraFetchError) throw mitraFetchError
    if (!mitraRow) return { success: false, error: 'Mitra tidak ditemukan.' }

    const { error } = await adminClient
      .from('mitras')
      .update({ is_available: false })
      .eq('id', mitraId)
    if (error) throw error

    const { error: userError } = await adminClient
      .from('users')
      .update({ is_active: false })
      .eq('id', mitraRow.user_id)
    if (userError) throw userError

    // Cabut sesi berjalan mitra yang disuspend (PR-26).
    await revokeSuspendedSession(adminClient, mitraRow.user_id)

    // Log action
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'suspend_mitra',
      resource_type: 'mitra',
      resource_id: mitraId,
      changes: { is_available: false, reason, duration: duration || 'permanent' }
    })

    revalidatePath('/admin/mitra')
    revalidatePath(`/admin/mitra/${mitraId}`)
    revalidatePath('/admin/dashboard')

    return { success: true }
  } catch (err) {
    console.error('Suspend Mitra Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Get mitra documents for verification
 */
export async function getMitraDocumentsAction(mitraId: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error, data: [] }

    const adminClient = createAdminClient()

    const { data, error } = await adminClient
      .from('mitra_documents')
      .select('*')
      .eq('mitra_id', mitraId)
      .order('uploaded_at', { ascending: false })

    if (error) throw error

    return { success: true, data: data || [] }
  } catch (err) {
    console.error('Get Mitra Documents Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan."), data: [] }
  }
}

/**
 * Admin: Edit mitra profile (for account recovery / troubleshooting)
 * Can update: full_name, phone, email, password, bank info, specializations, gender
 */
export async function adminEditMitraAction(
  mitraId: string,
  data: {
    full_name?: string
    phone?: string
    email?: string
    new_password?: string
    gender?: string
    specializations?: string[]
    bank_name?: string
    bank_account_number?: string
    bank_account_name?: string
  }
) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) return { success: false, error: 'Tidak terautentikasi.' }

    const adminClient = createAdminClient()

    // Verify admin role
    const { data: adminUser } = await adminClient
      .from('users')
      .select('role')
      .eq('id', user.id)
      .single()

    if (adminUser?.role !== 'admin' && adminUser?.role !== 'owner') {
      return { success: false, error: 'Akses ditolak: Bukan admin atau owner.' }
    }

    // Get mitra's user_id
    const { data: mitra, error: mitraFetchError } = await adminClient
      .from('mitras')
      .select('user_id')
      .eq('id', mitraId)
      .single()

    if (mitraFetchError || !mitra) {
      return { success: false, error: 'Mitra tidak ditemukan.' }
    }

    const targetUserId = mitra.user_id
    const changes: Record<string, unknown> = {}

    // 1. Update Supabase Auth (email & password) via Admin API
    const authUpdates: { email?: string; password?: string } = {}
    if (data.email) authUpdates.email = data.email
    if (data.new_password && data.new_password.length >= 6) authUpdates.password = data.new_password

    if (Object.keys(authUpdates).length > 0) {
      const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(
        targetUserId,
        authUpdates
      )
      if (authUpdateError) {
        return { success: false, error: `Gagal update auth: ${authUpdateError.message}` }
      }
      Object.assign(changes, authUpdates.email ? { email: authUpdates.email } : {})
      if (authUpdates.password) changes.password_reset = true
    }

    // 2. Update public.users table
    const userUpdates: { full_name?: string; phone?: string; email?: string } = {}
    if (data.full_name) userUpdates.full_name = data.full_name
    if (data.phone) userUpdates.phone = data.phone
    if (data.email) userUpdates.email = data.email

    if (Object.keys(userUpdates).length > 0) {
      const { error: userUpdateError } = await adminClient
        .from('users')
        .update(userUpdates)
        .eq('id', targetUserId)

      if (userUpdateError) {
        return { success: false, error: `Gagal update profil: ${userUpdateError.message}` }
      }
      Object.assign(changes, userUpdates)
    }

    // 3. Update public.mitras table
    const mitraUpdates: {
      gender?: string;
      specializations?: string[];
      bank_name?: string;
      bank_account_number?: string;
      bank_account_name?: string;
    } = {}
    if (data.gender) mitraUpdates.gender = data.gender
    if (data.specializations) mitraUpdates.specializations = data.specializations
    if (data.bank_name) mitraUpdates.bank_name = data.bank_name
    if (data.bank_account_number) mitraUpdates.bank_account_number = data.bank_account_number
    if (data.bank_account_name) mitraUpdates.bank_account_name = data.bank_account_name

    if (Object.keys(mitraUpdates).length > 0) {
      const { error: mitraUpdateError } = await adminClient
        .from('mitras')
        .update(mitraUpdates)
        .eq('id', mitraId)

      if (mitraUpdateError) {
        return { success: false, error: `Gagal update data mitra: ${mitraUpdateError.message}` }
      }
      Object.assign(changes, mitraUpdates)
    }

    // 4. Log admin activity
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'edit_mitra_profile',
      resource_type: 'mitra',
      resource_id: mitraId,
      changes
    })

    revalidatePath(`/admin/mitra/${mitraId}`)
    revalidatePath('/admin/mitra')

    return { success: true, message: 'Profil mitra berhasil diperbarui.' }
  } catch (err) {
    console.error('Admin Edit Mitra Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Terjadi kesalahan sistem.' }
  }
}

export async function verifyMitraDocumentAction(
  documentId: string,
  verdict: 'approved' | 'rejected',
  reason?: string,
  expiresAt?: string | null
) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    if (verdict === 'rejected' && (!reason || reason.trim().length < 5)) {
      return { success: false, error: 'Alasan penolakan wajib diisi (min 5 karakter).' }
    }

    const adminClient = createAdminClient()
    const { data: updatedDoc, error } = await adminClient
      .from('mitra_documents')
      .update({
        verification_status: verdict,
        rejection_reason: verdict === 'rejected' ? reason?.trim() : null,
        verified_by: auth.userId,
        verified_at: new Date().toISOString(),
        expires_at: expiresAt ?? null,
      })
      .eq('id', documentId)
      .select('id')

    if (error) throw error
    if (!updatedDoc || updatedDoc.length === 0) return { success: false, error: 'Dokumen tidak ditemukan.' }

    revalidatePath('/admin/mitra')
    return { success: true }
  } catch (err) {
    console.error('Verify Mitra Document Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/** Daftar strike mitra (ADR-0001) untuk halaman detail admin. */
export async function getMitraStrikesAction(mitraId: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }

    const adminClient = createAdminClient()
    const { data, error } = await adminClient
      .from('mitra_strikes')
      .select('id, order_id, reason, occurred_at, waived_at, waiver_reason')
      .eq('mitra_id', mitraId)
      .order('occurred_at', { ascending: false })

    if (error) throw error
    return { success: true, data: data ?? [] }
  } catch (err) {
    console.error('Get Mitra Strikes Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : 'Terjadi kesalahan.') }
  }
}

/**
 * Bebaskan satu strike (bukti medis/kematian keluarga).
 * Setelah waiver, bila strike aktif < 3, mitra TIDAK otomatis aktif lagi —
 * admin mengaktifkan terpisah lewat setMitraAvailableAction (sadar).
 */
export async function waiveMitraStrikeAction(strikeId: string, reason: string) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }
    const cleanReason = reason.trim()
    if (cleanReason.length < 5) return { success: false, error: 'Alasan waiver wajib diisi (min 5 karakter).' }

    const adminClient = createAdminClient()
    const { data: rows, error } = await adminClient
      .from('mitra_strikes')
      .update({ waived_by: auth.userId, waived_at: new Date().toISOString(), waiver_reason: cleanReason })
      .eq('id', strikeId)
      .is('waived_at', null)
      .select('id, mitra_id')
    if (error) throw error
    if (!rows?.length) return { success: false, error: 'Strike tidak ditemukan atau sudah dibebaskan.' }

    await adminClient.from('admin_activity_log').insert({
      admin_id: auth.userId,
      action: 'waive_mitra_strike',
      resource_type: 'mitra',
      resource_id: rows[0].mitra_id,
      new_values: { strike_id: strikeId, reason: cleanReason },
    })

    revalidatePath('/admin/mitra')
    revalidatePath(`/admin/mitra/${rows[0].mitra_id}`)
    return { success: true }
  } catch (err) {
    console.error('Waive Mitra Strike Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : 'Terjadi kesalahan.') }
  }
}

/** Aktifkan/nonaktifkan ketersediaan mitra oleh admin (setelah suspend strike). */
export async function setMitraAvailableAction(mitraId: string, available: boolean) {
  try {
    const auth = await requireAdmin()
    if ('error' in auth) return { success: false, error: auth.error }

    const adminClient = createAdminClient()
    const { error } = await adminClient.from('mitras').update({ is_available: available }).eq('id', mitraId)
    if (error) throw error

    await adminClient.from('admin_activity_log').insert({
      admin_id: auth.userId,
      action: available ? 'activate_mitra' : 'deactivate_mitra',
      resource_type: 'mitra',
      resource_id: mitraId,
      new_values: { is_available: available },
    })

    revalidatePath('/admin/mitra')
    revalidatePath(`/admin/mitra/${mitraId}`)
    return { success: true }
  } catch (err) {
    console.error('Set Mitra Available Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : 'Terjadi kesalahan.') }
  }
}

