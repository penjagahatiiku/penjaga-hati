'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'
import { orderPhotoPath, signOrderPhotoRows } from '@/utils/server/orderPhotos'
import {
  decideHandover,
  isHandoverChecklistComplete,
  HANDOVER_CHECKLIST_KEYS,
  type HandoverChecklist,
} from '@/utils/server/offer'
import { acceptOfferForMitra, rejectOfferForMitra } from '@/utils/server/mitraOfferActions'
import { advanceMitraOrderStep, type MitraStepStatus } from '@/utils/server/mitraStepActions'

/**
 * Resolve the mitra record for the currently authenticated user.
 * SECURITY: never trust a mitraId sent from the client. If the caller passes
 * a claimedMitraId, it must match the session's own mitra id, otherwise reject.
 * Returns { mitraId } on success or { error } on failure.
 */
async function resolveMitraId(
  claimedMitraId?: string
): Promise<{ mitraId: string; userId: string } | { error: string }> {
  const supabase = await createClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) {
    return { error: 'Silakan login kembali.' }
  }

  const adminClient = createAdminClient()
  const { data: mitra, error: mitraError } = await adminClient
    .from('mitras')
    .select('id')
    .eq('user_id', user.id)
    .single()

  if (mitraError || !mitra) {
    return { error: 'Profil mitra tidak ditemukan.' }
  }
  if (claimedMitraId && claimedMitraId !== mitra.id) {
    return { error: 'Anda tidak berhak mengakses data mitra lain.' }
  }
  return { mitraId: mitra.id, userId: user.id }
}

/**
 * Verify the given order is assigned to the current user's mitra profile.
 * Used by read actions that only receive an orderId.
 */
async function assertOrderOwnedByCurrentMitra(
  orderId: string
): Promise<{ mitraId: string } | { error: string }> {
  const auth = await resolveMitraId()
  if ('error' in auth) return auth

  const adminClient = createAdminClient()
  const { data: order, error } = await adminClient
    .from('orders')
    .select('mitra_id')
    .eq('id', orderId)
    .single()

  if (error || !order) {
    return { error: 'Pesanan tidak ditemukan.' }
  }
  if (order.mitra_id !== auth.mitraId) {
    return { error: 'Anda tidak berhak mengakses pesanan ini.' }
  }
  return { mitraId: auth.mitraId }
}

/**
 * Get all orders assigned to a specific mitra
 * Filters by status and includes related data
 */
export async function getMitraOrdersAction(
  mitraId: string,
  statusFilter?: string,
  limit: number = 50,
  offset: number = 0
) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: [], error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()

    const safeLimit = Math.min(Math.max(limit, 1), 200)
    const safeOffset = Math.max(offset, 0)

    let query = adminClient
      .from('orders')
      .select(`
        id,
        order_number,
        patient_name,
        patient_age,
        patient_condition,
        status,
        created_at,
        start_datetime,
        hospitals:hospital_id (id, name, address, latitude, longitude),
        service_packages:package_id (id, name, duration_hours, base_price),
        users:user_id (id, full_name, phone),
        payments (id, status, amount)
      `, { count: 'exact' })
      .eq('mitra_id', mitraId)
      .order('created_at', { ascending: false })
      .range(safeOffset, safeOffset + safeLimit - 1)

    // Apply status filter if provided
    if (statusFilter && statusFilter !== 'all') {
      query = query.eq('status', statusFilter)
    }

    const { data, count, error } = await query

    if (error) throw error

    // Segmen milik mitra ini per pesanan (PR-30): hak segmen rupiah,
    // jam segmen, dan batas tawaran tampil persis, bukan estimasi paket.
    const orderIds = (data ?? []).map((row) => row.id)
    const { data: mySegments } = orderIds.length
      ? await adminClient
          .from('order_segments')
          .select('id, order_id, segment_index, status, starts_at, ends_at, mitra_earning, customer_price_share, offer_expires_at')
          .eq('mitra_id', mitraId)
          .in('order_id', orderIds)
          .order('segment_index', { ascending: true })
      : { data: [] }
    const { data: mitraRow } = await adminClient
      .from('mitras')
      .select('latitude, longitude, location_updated_at')
      .eq('id', mitraId)
      .maybeSingle()
    const withSegments = (data ?? []).map((row) => ({
      ...row,
      segments: (mySegments ?? []).filter((seg) => seg.order_id === row.id),
    }))

    return { success: true, data: withSegments, total: count ?? 0, limit: safeLimit, offset: safeOffset, mitraLocation: mitraRow ?? null }
  } catch (err) {
    console.error('Get Mitra Orders Error:', err)
    return { success: false, data: [], error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengambil daftar pesanan.' }
  }
}

/**
 * Terima tawaran tugas. Inti bersama web dan mobile ada di
 * utils/server/mitraOfferActions (PR-30); di sini hanya verifikasi
 * sesi kepemilikan mitra dan revalidate halaman web.
 */
export async function acceptOrderAction(orderId: string, mitraId: string) {
  const auth = await resolveMitraId(mitraId)
  if ('error' in auth) return { success: false, error: auth.error }
  const result = await acceptOfferForMitra(createAdminClient(), auth.userId, auth.mitraId, orderId)
  if (result.success) {
    revalidatePath('/mitra/pesanan')
    revalidatePath('/mitra/dashboard')
    revalidatePath(`/admin/pesanan/${orderId}`)
  }
  return result
}

/**
 * Tolak tawaran dengan alasan. Menolak tawaran yang belum diterima
 * tidak dikenai strike (PR-18); inti bersama di mitraOfferActions.
 */
export async function rejectOrderAction(orderId: string, mitraId: string, reason?: string) {
  const auth = await resolveMitraId(mitraId)
  if ('error' in auth) return { success: false, error: auth.error }
  const result = await rejectOfferForMitra(createAdminClient(), auth.userId, auth.mitraId, orderId, reason)
  if (result.success) {
    revalidatePath('/mitra/pesanan')
    revalidatePath('/mitra/dashboard')
    revalidatePath(`/admin/pesanan/${orderId}`)
  }
  return result
}

/**
 * Update order status during execution
 * Valid transitions:
 * waiting_mitra -> accepted
 * accepted -> in_transit
 * in_transit -> arrived
 * arrived -> in_progress (pendampingan dimulai)
 * in_progress -> service_done (mitra menandai selesai dikerjakan;
 * completed hanya via RPC oleh user/admin/owner/cron)
 */
export async function updateOrderStatusAction(
  orderId: string,
  mitraId: string,
  newStatus: MitraStepStatus,
  proof?: { photoUrl?: string; notes?: string }
) {
  const auth = await resolveMitraId(mitraId)
  if ('error' in auth) return { success: false, error: auth.error }
  const result = await advanceMitraOrderStep(auth.userId, auth.mitraId, orderId, newStatus, proof)
  if (result.success) {
    revalidatePath('/mitra/pesanan')
    revalidatePath('/mitra/dashboard')
    revalidatePath(`/admin/pesanan/${orderId}`)
  }
  return result
}

/**
 * Get detailed view of a single order
 * Used when mitra opens order detail
 */
export async function getMitraOrderDetailAction(orderId: string, mitraId: string) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: null, error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()

    const { data: order, error } = await adminClient
      .from('orders')
      .select(`
        id,
        order_number,
        patient_name,
        patient_age,
        patient_condition,
        order_notes,
        status,
        photo_count,
        attendance_count,
        mitra_id,
        created_at,
        hospitals:hospital_id (id, name, address, city, latitude, longitude),
        service_packages:package_id (id, name, duration_hours, base_price, description),
        users:user_id (id, full_name, phone),
        payments (id, status, amount)
      `)
      .eq('id', orderId)
      .single()

    if (error || !order) {
      return { success: false, data: null, error: 'Pesanan tidak ditemukan.' }
    }
    // Mitra segmen mana pun (termasuk pengganti serah terima yang bukan
    // orders.mitra_id legacy) boleh membuka detail pesanan ini (PR-18).
    const { data: segments } = await adminClient
      .from('order_segments')
      .select('id, segment_index, status, mitra_id, starts_at, ends_at, mitra_earning, customer_price_share, offer_expires_at, assignment_source, handover_check_in_at')
      .eq('order_id', orderId)
      .order('segment_index', { ascending: true })
    const isSegmentMitra = (segments ?? []).some((seg) => seg.mitra_id === mitraId)
    if ((order as { mitra_id?: string | null }).mitra_id !== mitraId && !isSegmentMitra) {
      return { success: false, data: null, error: 'Pesanan tidak ditemukan.' }
    }

    return { success: true, data: { ...order, segments: segments ?? [] } }
  } catch (err) {
    console.error('Get Mitra Order Detail Error:', err)
    return { success: false, data: null, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Get summary statistics for mitra orders
 * Shows counts by status, total earnings, etc
 */
export async function getMitraOrderStatsAction(mitraId: string) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, data: null, error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()

    // Fetch all orders for this mitra
    const { data: orders, error } = await adminClient
      .from('orders')
      .select('id, status, payments (amount)')
      .eq('mitra_id', mitraId)

    if (error) throw error

    // Calculate statistics
    const stats = {
      total: orders?.length || 0,
      accepted: orders?.filter(o => o.status === 'accepted').length || 0,
      in_transit: orders?.filter(o => o.status === 'in_transit').length || 0,
      arrived: orders?.filter(o => o.status === 'arrived').length || 0,
      in_progress: orders?.filter(o => o.status === 'in_progress').length || 0,
      completed: orders?.filter(o => o.status === 'completed').length || 0,
      total_earnings: orders?.reduce((sum, o) => {
        const paymentData = o.payments;
        const payment = paymentData ? (Array.isArray(paymentData) ? paymentData[0] : paymentData) : null;
        const amount = payment?.amount || 0;
        return sum + Number(amount);
      }, 0) || 0
    }

    return { success: true, data: stats }
  } catch (err) {
    console.error('Get Mitra Order Stats Error:', err)
    return { success: false, data: null, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Upload foto bukti workflow ke storage bucket 'order_photos'
 * Path: {mitra_user_id}/{order_id}-{step}-{timestamp}.ext
 * Bypass RLS via admin client. Return path storage (bucket privat).
 */
export async function uploadWorkflowPhotoAction(formData: FormData) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()
    if (userError || !user) {
      return { success: false, error: 'Silakan login kembali.' }
    }

    const file = formData.get('file') as File | null
    const orderId = formData.get('orderId') as string
    const step = (formData.get('step') as string) || 'photo'
    if (!file) {
      return { success: false, error: 'File foto tidak ditemukan.' }
    }

    // Validasi ukuran (maks 5MB) dan tipe
    if (file.size > 5 * 1024 * 1024) {
      return { success: false, error: 'Ukuran foto maksimal 5MB.' }
    }
    if (!file.type.startsWith('image/')) {
      return { success: false, error: 'File harus berupa gambar.' }
    }

    // 'transit' istilah lama: diterima dari klien lama, ditulis in_transit.
    const ALLOWED_STEPS = ['accepted', 'in_transit', 'transit', 'arrived', 'started', 'completed', 'photo']
    if (!ALLOWED_STEPS.includes(step)) {
      return { success: false, error: 'Langkah foto tidak valid.' }
    }
    const extMap: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
    const fileExt = extMap[file.type]
    if (!fileExt) {
      return { success: false, error: 'Format gambar tidak didukung.' }
    }

    const adminClient = createAdminClient()
    const { data: mitraRow } = await adminClient.from('mitras').select('id').eq('user_id', user.id).maybeSingle()
    if (!mitraRow) return { success: false, error: 'Bukan mitra.' }
    const { data: ownedOrder } = await adminClient.from('orders').select('id').eq('id', orderId).eq('mitra_id', mitraRow.id).maybeSingle()
    if (!ownedOrder) return { success: false, error: 'Pesanan bukan milik Anda.' }
    const fileName = `${user.id}/${orderId}-${step === 'transit' ? 'in_transit' : step}-${Date.now()}.${fileExt}`
    const buffer = Buffer.from(await file.arrayBuffer())

    const { error: uploadError } = await adminClient.storage
      .from('order_photos')
      .upload(fileName, buffer, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: true,
      })

    if (uploadError) throw uploadError

    // Bucket privat (PR-03): kembalikan path storage, bukan URL publik.
    // Field publicUrl dipertahankan agar pemanggil lama tidak berubah;
    // nilainya sekarang path yang ditandatangani server saat ditampilkan.
    return { success: true, publicUrl: fileName, path: fileName }
  } catch (err) {
    console.error('Upload Workflow Photo Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengunggah foto.' }
  }
}

/**
 * Submit absensi mitra (check-in setiap 6 jam)
 * Guard: interval minimal 6 jam sejak absensi terakhir.
 */
export async function submitAttendanceAction(
  orderId: string,
  mitraId: string,
  data: { photoUrl?: string; gps?: { lat: number; lng: number } | null; notes?: string }
) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, error: auth.error }
    mitraId = auth.mitraId

    const adminClient = createAdminClient()

    // Verifikasi kepemilikan order
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, mitra_id, status, attendance_count')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }
    if (order.mitra_id !== mitraId) {
      return { success: false, error: 'Anda tidak berhak mengakses pesanan ini.' }
    }
    if (order.status !== 'in_progress') {
      return { success: false, error: 'Absensi hanya bisa dilakukan saat pendampingan berlangsung.' }
    }

    // Guard interval 6 jam
    const { data: lastAtt } = await adminClient
      .from('attendances')
      .select('check_in_time')
      .eq('order_id', orderId)
      .order('check_in_time', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (lastAtt?.check_in_time) {
      const elapsedMs = Date.now() - new Date(lastAtt.check_in_time).getTime()
      const sixHoursMs = 6 * 60 * 60 * 1000
      if (elapsedMs < sixHoursMs) {
        const remainingMin = Math.ceil((sixHoursMs - elapsedMs) / 60000)
        const h = Math.floor(remainingMin / 60)
        const m = remainingMin % 60
        return {
          success: false,
          error: `Absensi berikutnya dapat dilakukan dalam ${h > 0 ? `${h} jam ` : ''}${m} menit lagi.`,
        }
      }
    }

    // Insert absensi
    const { error: insertError } = await adminClient
      .from('attendances')
      .insert({
        order_id: orderId,
        mitra_id: mitraId,
        check_in_time: new Date().toISOString(),
        status: 'checked_in',
        photo_url: orderPhotoPath(data.photoUrl) || null,
        gps_location: data.gps ? data.gps : null,
        notes: data.notes || null,
      })

    if (insertError) throw insertError

    // Update attendance_count
    await adminClient
      .from('orders')
      .update({ attendance_count: (order.attendance_count || 0) + 1 })
      .eq('id', orderId)

    revalidatePath(`/mitra/pesanan/${orderId}`)
    return { success: true }
  } catch (err) {
    console.error('Submit Attendance Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menyimpan absensi.' }
  }
}

/**
 * Ambil riwayat foto bukti (order_photos) untuk sebuah order
 */
export async function getOrderPhotosAction(orderId: string) {
  try {
    const guard = await assertOrderOwnedByCurrentMitra(orderId)
    if ('error' in guard) return { success: false, data: [], error: guard.error }

    const adminClient = createAdminClient()
    const { data, error } = await adminClient
      .from('order_photos')
      .select('id, step, photo_url, notes, created_at')
      .eq('order_id', orderId)
      .order('created_at', { ascending: false })

    if (error) throw error
    return { success: true, data: await signOrderPhotoRows(data || []) }
  } catch (err) {
    console.error('Get Order Photos Error:', err)
    return { success: false, data: [], error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}

/**
 * Ambil riwayat absensi (attendances) untuk sebuah order
 */
export async function getOrderAttendancesAction(orderId: string) {
  try {
    const guard = await assertOrderOwnedByCurrentMitra(orderId)
    if ('error' in guard) return { success: false, data: [], error: guard.error }

    const adminClient = createAdminClient()
    const { data, error } = await adminClient
      .from('attendances')
      .select('id, check_in_time, check_out_time, status, photo_url, gps_location, notes, created_at')
      .eq('order_id', orderId)
      .order('check_in_time', { ascending: false })

    if (error) throw error
    return { success: true, data: await signOrderPhotoRows(data || []) }
  } catch (err) {
    console.error('Get Order Attendances Error:', err)
    return { success: false, data: [], error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}






/**
 * Check-in serah terima mitra pengganti (PR-18): mitra segmen berikutnya
 * check-in sebelum mitra sebelumnya check-out (target tumpang tindih
 * 15 menit) dengan checklist minimal lengkap. Tercatat di segmen pengganti
 * dan timeline handover_checkin.
 */
export async function handoverCheckInAction(
  orderId: string,
  mitraId: string,
  checklist: Partial<HandoverChecklist>,
  note?: string,
) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, error: auth.error }
    mitraId = auth.mitraId

    if (!isHandoverChecklistComplete(checklist)) {
      return {
        success: false,
        error: 'Checklist serah terima wajib lengkap: kondisi pasien, obat terakhir, pesan dokter/keluarga.',
      }
    }
    const cleanChecklist = Object.fromEntries(
      HANDOVER_CHECKLIST_KEYS.map((k) => [k, checklist[k] === true]),
    )

    const adminClient = createAdminClient()
    const { data: segments } = await adminClient
      .from('order_segments')
      .select('id, segment_index, status, mitra_id, ends_at, handover_check_in_at')
      .eq('order_id', orderId)
      .neq('status', 'batal')
      .order('segment_index', { ascending: true })
    const mine = (segments ?? []).find(
      (seg) => seg.mitra_id === mitraId && seg.segment_index > 1,
    )
    if (!mine) {
      return { success: false, error: 'Anda bukan mitra pengganti pada pesanan ini.' }
    }
    if (!['diterima', 'berangkat', 'tiba', 'berlangsung'].includes(mine.status)) {
      return { success: false, error: 'Terima tawaran segmen dulu sebelum check-in serah terima.' }
    }
    const previous = (segments ?? [])
      .filter((seg) => seg.segment_index < mine.segment_index)
      .pop()
    const now = new Date()
    const { data: updated, error } = await adminClient
      .from('order_segments')
      .update({
        handover_check_in_at: now.toISOString(),
        handover_checklist: cleanChecklist,
        handover_note: note?.trim() || null,
        status: mine.status === 'diterima' || mine.status === 'berangkat' ? 'tiba' : mine.status,
        arrived_at: now.toISOString(),
        updated_at: now.toISOString(),
      })
      .eq('id', mine.id)
      .eq('mitra_id', mitraId)
      .select('id')
    if (error) throw error
    if (!updated?.length) return { success: false, error: 'Konfirmasi serah terima gagal, coba lagi.' }

    await adminClient.from('order_timeline').insert({
      order_id: orderId,
      event_type: 'handover_checkin',
      status_before: 'in_progress',
      status_after: 'in_progress',
      details: {
        segment_id: mine.id,
        segment_index: mine.segment_index,
        previous_segment_id: previous?.id ?? null,
        previous_segment_index: previous?.segment_index ?? null,
        mitra_id: mitraId,
        checklist: cleanChecklist,
        overlap_minutes: previous
          ? Math.round((new Date(previous.ends_at).getTime() - now.getTime()) / 60000)
          : null,
        note: 'Mitra pengganti check-in serah terima dengan checklist lengkap.',
      },
      triggered_by: 'mitra',
      created_by: auth.userId,
    })

    revalidatePath(`/mitra/pesanan/${orderId}`)
    revalidatePath(`/admin/pesanan/${orderId}`)
    return { success: true }
  } catch (err) {
    console.error('Handover Check-In Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : 'Terjadi kesalahan.') || 'Gagal check-in serah terima.' }
  }
}
