import { orderPhotoPath } from './orderPhotos'
import { decideHandover, type HandoverChecklist } from './offer'
import { checkMitraStepTimeGate } from './mitraStepGate'
import { createAdminClient } from '@/utils/supabase/admin'

/**
 * Inti langkah tugas mitra (PR-34): satu jalur untuk web dan mobile.
 * Transisi berurutan, foto bukti wajib di langkah lapangan, gerbang
 * serah terima shift, timeline dan notifikasi sama persis.
 */
export type MitraStepStatus = 'accepted' | 'in_transit' | 'arrived' | 'in_progress' | 'completed' | 'service_done'

export async function advanceMitraOrderStep(
  userId: string,
  mitraId: string,
  orderId: string,
  newStatus: MitraStepStatus,
  proof?: { photoUrl?: string; notes?: string }
) {
  const auth = { userId }
  try {

    // Validate status transition
    const validStatuses = ['accepted', 'in_transit', 'arrived', 'in_progress', 'completed', 'service_done']
    if (!validStatuses.includes(newStatus)) {
      return { success: false, error: 'Status tidak valid.' }
    }

    const adminClient = createAdminClient()

    // Verify ownership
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

    // Gerbang waktu (temuan 31 Des 2026): alur mitra tidak boleh
    // dijalankan jauh sebelum jadwal shift. Jadwal diambil dari segmen
    // mitra ini yang belum selesai; pesanan lama tanpa segmen memakai
    // orders.start_datetime. Override admin/owner tidak lewat sini.
    const { data: mySegments } = await adminClient
      .from('order_segments')
      .select('id, segment_index, status, starts_at, started_at')
      .eq('order_id', orderId)
      .eq('mitra_id', mitraId)
      .order('segment_index', { ascending: true })
    const currentSegment = (mySegments ?? []).find(
      (seg) => !['selesai', 'batal', 'tidak_datang'].includes(seg.status),
    ) ?? (mySegments ?? [])[(mySegments ?? []).length - 1]
    let careStartedAt: Date | null = currentSegment?.started_at
      ? new Date(currentSegment.started_at)
      : null
    if (newStatus === 'service_done' && !careStartedAt) {
      // Catatan mulai lama: foto bukti langkah 'started'.
      const { data: startedPhoto } = await adminClient
        .from('order_photos')
        .select('created_at')
        .eq('order_id', orderId)
        .eq('mitra_id', mitraId)
        .eq('step', 'started')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (startedPhoto?.created_at) careStartedAt = new Date(startedPhoto.created_at)
    }
    const timeGate = checkMitraStepTimeGate({
      newStatus,
      now: new Date(),
      shiftStartsAt: currentSegment?.starts_at
        ? new Date(currentSegment.starts_at)
        : order.start_datetime
          ? new Date(order.start_datetime)
          : null,
      careStartedAt,
    })
    if (!timeGate.allowed) {
      return { success: false, error: timeGate.error }
    }

    // Foto bukti wajib untuk langkah lapangan dan harus dari bucket order_photos.
    const PHOTO_REQUIRED = ['arrived', 'in_progress', 'service_done']
    if (PHOTO_REQUIRED.includes(newStatus)) {
      const path = orderPhotoPath(proof?.photoUrl?.trim())
      if (!path) {
        return { success: false, error: 'Foto bukti wajib diunggah dari aplikasi.' }
      }
      if (!path.startsWith(`${auth.userId}/`)) {
        return { success: false, error: 'Foto bukti bukan milik Anda.' }
      }
    }

    // Gerbang serah terima (PR-18): bila ada segmen berikutnya, segmen
    // berjalan tidak bisa diselesaikan sebelum pengganti check-in dengan
    // checklist lengkap. Tanpa check-in, admin dieskalasi (sekali per segmen).
    if (newStatus === 'service_done') {
      const { data: segments } = await adminClient
        .from('order_segments')
        .select('id, segment_index, status, mitra_id, ends_at, handover_check_in_at, handover_checklist, handover_escalated_at')
        .eq('order_id', orderId)
        .neq('status', 'batal')
        .order('segment_index', { ascending: true })
      const mine = (segments ?? []).filter((seg) => seg.mitra_id === mitraId)
      const current = mine[mine.length - 1]
      const next = current
        ? (segments ?? []).find((seg) => seg.segment_index > current.segment_index)
        : undefined
      if (current && next) {
        const decision = decideHandover({
          now: new Date(),
          currentEndsAt: new Date(current.ends_at),
          hasNextSegment: true,
          replacementCheckedInAt: next.handover_check_in_at
            ? new Date(next.handover_check_in_at)
            : null,
          checklist: (next.handover_checklist ?? null) as Partial<HandoverChecklist> | null,
        })
        if (decision.action !== 'ready') {
          if (!current.handover_escalated_at) {
            const { data: claimed } = await adminClient
              .from('order_segments')
              .update({ handover_escalated_at: new Date().toISOString() })
              .eq('id', current.id)
              .is('handover_escalated_at', null)
              .select('id')
            if (claimed?.length) {
              const { data: admins } = await adminClient
                .from('users').select('id').in('role', ['admin', 'owner'])
              if (admins?.length) {
                await adminClient.from('push_outbox').insert(
                  admins.map((a) => ({
                    user_id: a.id,
                    title: 'Serah terima shift belum ada check-in pengganti',
                    body: `Pesanan segmen ${current.segment_index} tidak bisa ditutup: mitra pengganti segmen ${next.segment_index} belum check-in. Hubungi kedua mitra.`,
                    data: { order_id: orderId, segment_id: current.id, recipient: 'admin', source: 'handover_escalated' },
                  })),
                )
              }
              await adminClient.from('order_timeline').insert({
                order_id: orderId,
                event_type: 'handover_escalated',
                status_before: order.status,
                status_after: order.status,
                details: {
                  segment_id: current.id,
                  segment_index: current.segment_index,
                  next_segment_id: next.id,
                  next_segment_index: next.segment_index,
                  replacement_mitra_id: next.mitra_id,
                  note: 'Mitra berjalan mencoba menutup segmen sebelum pengganti check-in; admin dieskalasi.',
                },
                triggered_by: 'system',
              })
            }
          }
          return {
            success: false,
            error: decision.action === 'blocked_checklist'
              ? 'Checklist serah terima pengganti belum lengkap. Segmen belum bisa diselesaikan.'
              : 'Mitra pengganti belum check-in. Segmen belum bisa diselesaikan; admin sudah diberi tahu.',
          }
        }
        // Serah terima sah: tandai segmen berjalan serah_terima -> selesai
        // tercatat di timeline; penyelesaian order tetap jalur existing.
        await adminClient
          .from('order_segments')
          .update({ status: 'selesai', handover_at: new Date().toISOString(), completed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
          .eq('id', current.id)
          .in('status', ['berlangsung', 'serah_terima', 'tiba', 'diterima', 'berangkat'])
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

    // Catat waktu tiba/mulai di segmen (bukti mulai pendampingan untuk
    // gerbang Selesaikan). Best-effort: kegagalan tidak membatalkan
    // transisi order yang sudah sah, foto 'started' jadi catatan cadangan.
    if (currentSegment && (newStatus === 'arrived' || newStatus === 'in_progress')) {
      const stamp = new Date().toISOString()
      const { error: segmentStampError } = await adminClient
        .from('order_segments')
        .update(
          newStatus === 'arrived'
            ? { arrived_at: stamp, updated_at: stamp }
            : { started_at: stamp, updated_at: stamp },
        )
        .eq('id', currentSegment.id)
        .eq('mitra_id', mitraId)
      if (segmentStampError) {
        console.error('Catat waktu segmen error:', segmentStampError)
      }
    }

    // 📸 Simpan foto bukti + catatan ke order_photos (jika ada)
    if (proof?.photoUrl || proof?.notes) {
      // Map status transisi ke step foto (accepted/arrived/started/completed)
      const stepMap: Record<string, string> = {
        accepted: 'accepted',
        in_transit: 'in_transit',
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
            photo_url: orderPhotoPath(proof.photoUrl) || null,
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


    return { success: true }
  } catch (err) {
    console.error('Update Order Status Error:', err)
    return { success: false, error: (err instanceof Error ? err.message : "Terjadi kesalahan.") || 'Gagal memperbarui status pesanan.' }
  }
}

