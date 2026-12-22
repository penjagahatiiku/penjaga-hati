'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'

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
        hospitals:hospital_id (id, name, address),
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

    return { success: true, data: data || [], total: count ?? 0, limit: safeLimit, offset: safeOffset }
  } catch (err) {
    console.error('Get Mitra Orders Error:', err)
    return { success: false, data: [], error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal mengambil daftar pesanan.' }
  }
}

/**
 * Accept an incoming order
 * Changes status from 'waiting_mitra' to 'accepted'
 * Updates the order timestamp
 */
export async function acceptOrderAction(orderId: string, mitraId: string) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, error: auth.error }
    mitraId = auth.mitraId

    // Verify that the order belongs to this mitra
    const adminClient = createAdminClient()
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, mitra_id, status')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }

    if (order.mitra_id !== mitraId) {
      return { success: false, error: 'Anda tidak berhak mengakses pesanan ini.' }
    }

    if (order.status !== 'waiting_mitra') {
      return { success: false, error: 'Pesanan tidak dapat diterima pada status ini.' }
    }

    // Kuota order aktif mitra dari setting (sebelumnya pajangan): tegakkan di accept.
    const { data: quotaSetting } = await adminClient
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'mitra_active_orders_limit')
      .maybeSingle();
    const activeLimit = Math.max(1, parseInt(quotaSetting?.setting_value ?? '5', 10) || 5);
    const { count: activeCount } = await adminClient
      .from('orders')
      .select('id', { count: 'exact', head: true })
      .eq('mitra_id', mitraId)
      .in('status', ['accepted', 'in_transit', 'arrived', 'in_progress']);
    if ((activeCount ?? 0) >= activeLimit) {
      return { success: false, error: `Anda sudah mencapai batas ${activeLimit} pesanan aktif. Selesaikan satu pesanan terlebih dahulu.` }
    }

    // Update order status to 'accepted' (CAS status + mitra pemilik,
    // agar mitra lama tidak bisa accept setelah order ditugaskan ulang).
    const { data: acceptedRows, error: updateError } = await adminClient
      .from('orders')
      .update({
        status: 'accepted'
      })
      .eq('id', orderId)
      .eq('mitra_id', mitraId)
      .eq('status', order.status)
      .select('id')

    if (updateError) throw updateError
    if (!acceptedRows?.length) {
      return { success: false, error: 'Status pesanan sudah berubah, coba lagi.' }
    }

    revalidatePath('/mitra/pesanan')
    revalidatePath('/mitra/dashboard')
    revalidatePath(`/admin/pesanan/${orderId}`)

    return { success: true }
  } catch (err) {
    console.error('Accept Order Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menerima pesanan.' }
  }
}

/**
 * Reject an incoming order
 * Changes status back to 'waiting_mitra' (available for other mitras)
 * Stores rejection reason in order notes
 */
export async function rejectOrderAction(
  orderId: string,
  mitraId: string,
  reason?: string
) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, error: auth.error }
    mitraId = auth.mitraId

    // Verify that the order belongs to this mitra
    const adminClient = createAdminClient()
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, mitra_id, status, start_datetime')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }

    if (order.mitra_id !== mitraId) {
      return { success: false, error: 'Anda tidak berhak mengakses pesanan ini.' }
    }

    if (order.status !== 'waiting_mitra' && order.status !== 'accepted') {
      return { success: false, error: 'Pesanan tidak dapat ditolak pada status ini.' }
    }

    // Update order: reset mitra_id to null and set status back to waiting_mitra (CAS)
    const { data: rejectedRows, error: updateError } = await adminClient
      .from('orders')
      .update({
        mitra_id: null,
        status: 'waiting_mitra',
        rejection_reason: reason || null
      })
      .eq('id', orderId)
      .eq('status', order.status)
      .select('id')

    if (updateError) throw updateError
    if (!rejectedRows?.length) {
      return { success: false, error: 'Status pesanan sudah berubah, coba lagi.' }
    }

    // Strike (ADR-0001): menolak <24 jam sebelum jadwal mulai = late_cancel.
    // Order yang belum ada jadwalnya tidak distrike.
    const startMs = order.start_datetime ? new Date(order.start_datetime).getTime() : NaN
    if (Number.isFinite(startMs) && startMs - Date.now() < 24 * 60 * 60 * 1000) {
      const { error: strikeErr } = await adminClient.rpc('record_mitra_strike', {
        p_mitra_id: mitraId,
        p_order_id: orderId,
        p_reason: 'late_cancel',
      })
      if (strikeErr) console.error('late_cancel strike error:', strikeErr)
    }

    revalidatePath('/mitra/pesanan')
    revalidatePath('/mitra/dashboard')
    revalidatePath(`/admin/pesanan/${orderId}`)

    return { success: true }
  } catch (err) {
    console.error('Reject Order Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal menolak pesanan.' }
  }
}

/**
 * Update order status during execution
 * Valid transitions:
 * waiting_mitra -> accepted
 * accepted -> in_transit
 * in_transit -> arrived
 * arrived -> in_progress (pendampingan dimulai)
 * in_progress -> completed
 */
export async function updateOrderStatusAction(
  orderId: string,
  mitraId: string,
  newStatus: 'accepted' | 'in_transit' | 'arrived' | 'in_progress' | 'completed' | 'service_done',
  proof?: { photoUrl?: string; notes?: string }
) {
  try {
    const auth = await resolveMitraId(mitraId)
    if ('error' in auth) return { success: false, error: auth.error }
    mitraId = auth.mitraId

    // Validate status transition
    const validStatuses = ['accepted', 'in_transit', 'arrived', 'in_progress', 'completed', 'service_done']
    if (!validStatuses.includes(newStatus)) {
      return { success: false, error: 'Status tidak valid.' }
    }

    const adminClient = createAdminClient()

    // Verify ownership
    const { data: order, error: orderError } = await adminClient
      .from('orders')
      .select('id, mitra_id, status')
      .eq('id', orderId)
      .single()

    if (orderError || !order) {
      return { success: false, error: 'Pesanan tidak ditemukan.' }
    }

    if (order.mitra_id !== mitraId) {
      return { success: false, error: 'Anda tidak berhak mengakses pesanan ini.' }
    }

    // Peta transisi berurutan. completed hanya dari service_done lewat
    // konfirmasi user/admin; mitra sendiri menandai service_done.
    const NEXT: Record<string, string[]> = {
      waiting_mitra: ['accepted'],
      accepted: ['in_transit'],
      in_transit: ['arrived'],
      arrived: ['in_progress'],
      in_progress: ['service_done'],
      service_done: [],
    }
    if (!NEXT[order.status]?.includes(newStatus)) {
      return { success: false, error: `Transisi status tidak sah: ${order.status} ke ${newStatus}.` }
    }

    // Foto bukti wajib untuk langkah lapangan dan harus dari bucket order_photos.
    const PHOTO_REQUIRED = ['arrived', 'in_progress', 'service_done']
    if (PHOTO_REQUIRED.includes(newStatus)) {
      const photoUrl = proof?.photoUrl?.trim() ?? ''
      const bucketMarker = '/order_photos/'
      const idx = photoUrl.indexOf(bucketMarker)
      if (!photoUrl || idx < 0) {
        return { success: false, error: 'Foto bukti wajib diunggah dari aplikasi.' }
      }
      const path = photoUrl.slice(idx + bucketMarker.length)
      if (!path.startsWith(`${auth.userId}/`)) {
        return { success: false, error: 'Foto bukti bukan milik Anda.' }
      }
    }

    // Update status (atomik terhadap status lama)
    if (newStatus === 'completed') {
      const { error: updateError } = await adminClient.rpc('complete_order_transaction', {
        p_order_id: orderId
      });
      if (updateError) throw updateError;
    } else {
      const updatePayload: { status: string; actual_completion_time?: string } = { status: newStatus };
      if (newStatus === 'service_done') {
        updatePayload.actual_completion_time = new Date().toISOString();
      }
      const { data: updatedRows, error: updateError } = await adminClient
        .from('orders')
        .update(updatePayload)
        .eq('id', orderId)
        .eq('status', order.status)
        .select('id');

      if (updateError) throw updateError
      if (!updatedRows || updatedRows.length === 0) {
        return { success: false, error: 'Status pesanan berubah. Muat ulang lalu coba lagi.' }
      }
    }

    // 📸 Simpan foto bukti + catatan ke order_photos (jika ada)
    if (proof?.photoUrl || proof?.notes) {
      // Map status transisi ke step foto (accepted/arrived/started/completed)
      const stepMap: Record<string, string> = {
        accepted: 'accepted',
        in_transit: 'transit',
        arrived: 'arrived',
        in_progress: 'started',
        service_done: 'completed',
        completed: 'completed',
      };
      const step = stepMap[newStatus];
      if (step) {
        const { error: photoError } = await adminClient
          .from('order_photos')
          .insert({
            order_id: orderId,
            mitra_id: mitraId,
            step,
            photo_url: proof.photoUrl || null,
            notes: proof.notes || null,
          });

        if (photoError) {
          console.error('Insert order_photos error:', photoError);
        } else if (proof.photoUrl) {
          // Increment photo_count
          const { data: cur } = await adminClient
            .from('orders')
            .select('photo_count')
            .eq('id', orderId)
            .single();
          await adminClient
            .from('orders')
            .update({ photo_count: (cur?.photo_count || 0) + 1 })
            .eq('id', orderId);
        }
      }
    }

    // 🔐 Send WhatsApp Notifications for Status Transitions (Mitra -> Client)
    try {
      const { data: orderDetails } = await adminClient
        .from('orders')
        .select(`
          order_number,
          patient_name,
          status,
          hospitals:hospital_id (name),
          users:user_id (full_name, phone),
          mitras:mitra_id (
            users:user_id (full_name, phone)
          )
        `)
        .eq('id', orderId)
        .single();

      if (orderDetails && orderDetails.users) {
        const clientProfile = orderDetails.users ? (Array.isArray(orderDetails.users) ? orderDetails.users[0] : orderDetails.users) : null;
        const rawMitra = orderDetails.mitras ? (Array.isArray(orderDetails.mitras) ? orderDetails.mitras[0] : orderDetails.mitras) : null;
        const mitraProfile = rawMitra?.users ? (Array.isArray(rawMitra.users) ? rawMitra.users[0] : rawMitra.users) : null;
        const rawHospital = orderDetails.hospitals as { name?: string } | { name?: string }[] | null;
        const hospitalName = (Array.isArray(rawHospital) ? rawHospital[0]?.name : rawHospital?.name) || 'Rumah Sakit';
        const clientPhone = clientProfile?.phone;

        if (clientPhone) {
          const { sendWhatsAppNotification } = await import('@/utils/whatsapp');
          const mitraName = mitraProfile?.full_name || 'Mitra Pendamping';
          let clientMessage = '';

          switch (newStatus) {
            case 'accepted':
              clientMessage = `🤝 *PESANAN DITERIMA MITRA* 🤝\n\nHalo *${clientProfile.full_name}*,\nKabar baik! Pesanan pendampingan Anda *#${orderDetails.order_number}* telah diterima oleh mitra *${mitraName}*.\n\nMitra kami akan segera mempersiapkan diri untuk mendampingi pasien pada jadwal yang ditentukan.`;
              break;
            case 'in_transit':
              clientMessage = `🚗 *MITRA DALAM PERJALANAN* 🚗\n\nHalo *${clientProfile.full_name}*,\nMitra pendamping Anda, *${mitraName}*, saat ini sedang dalam perjalanan menuju *${hospitalName}* untuk bertugas.`;
              break;
            case 'arrived':
              clientMessage = `📍 *MITRA TIBA DI LOKASI* 📍\n\nHalo *${clientProfile.full_name}*,\nMitra pendamping Anda, *${mitraName}*, telah tiba di *${hospitalName}* dan siap mendampingi pasien *${orderDetails.patient_name}*.`;
              break;
            case 'in_progress':
              clientMessage = `💼 *PENDAMPINGAN DIMULAI* 💼\n\nHalo *${clientProfile.full_name}*,\nPendampingan pasien *${orderDetails.patient_name}* di *${hospitalName}* oleh mitra *${mitraName}* telah resmi dimulai.`;
              break;
            case 'service_done':
              clientMessage = `🎉 *PENDAMPINGAN SELESAI* 🎉\n\nHalo *${clientProfile.full_name}*,\nMitra pendamping *${mitraName}* telah menyatakan bahwa tugas pendampingan untuk *${orderDetails.patient_name}* telah selesai dilaksanakan.\n\nMohon buka dasbor aplikasi Penjaga Hati Anda dan berikan Konfirmasi Selesai serta review Anda. Terima kasih!`;
              break;
          }

          if (clientMessage) {
            await sendWhatsAppNotification(clientPhone, clientMessage);
          }
        }
      }
    } catch (notifyErr) {
      console.error('WhatsApp status notification error:', notifyErr);
    }

    revalidatePath('/mitra/pesanan')
    revalidatePath('/mitra/dashboard')
    revalidatePath(`/admin/pesanan/${orderId}`)

    return { success: true }
  } catch (err) {
    console.error('Update Order Status Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal memperbarui status pesanan.' }
  }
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
        status,
        photo_count,
        attendance_count,
        created_at,
        hospitals:hospital_id (id, name, address, city),
        service_packages:package_id (id, name, duration_hours, base_price, description),
        users:user_id (id, full_name, phone),
        payments (id, status, amount)
      `)
      .eq('id', orderId)
      .eq('mitra_id', mitraId)
      .single()

    if (error || !order) {
      return { success: false, data: null, error: 'Pesanan tidak ditemukan.' }
    }

    return { success: true, data: order }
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
 * Bypass RLS via admin client. Return public URL.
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

    const ALLOWED_STEPS = ['accepted', 'transit', 'arrived', 'started', 'completed', 'photo']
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
    const fileName = `${user.id}/${orderId}-${step}-${Date.now()}.${fileExt}`
    const buffer = Buffer.from(await file.arrayBuffer())

    const { error: uploadError } = await adminClient.storage
      .from('order_photos')
      .upload(fileName, buffer, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: true,
      })

    if (uploadError) throw uploadError

    const { data: publicUrlData } = adminClient.storage.from('order_photos').getPublicUrl(fileName)
    return { success: true, publicUrl: publicUrlData.publicUrl }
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
        photo_url: data.photoUrl || null,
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
    return { success: true, data: data || [] }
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
    return { success: true, data: data || [] }
  } catch (err) {
    console.error('Get Order Attendances Error:', err)
    return { success: false, data: [], error: (err instanceof Error ? err.message : "Terjadi kesalahan.") }
  }
}




