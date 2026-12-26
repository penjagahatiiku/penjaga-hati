'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'
import type { BookingInput } from './schema'
import { createOrderForUser, normalizeProofPath } from './create'
import { LEGAL_DRAFT_VERSION } from '@/lib/legal'

export async function submitBookingAction(formData: BookingInput, paymentProofUrl: string | null) {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, error: 'Silakan login kembali.' }
    }

    // Persetujuan wajib jalur web (PR-24): syarat dan privasi, plus
    // persetujuan data kesehatan yang terpisah dan eksplisit.
    if (formData.consentTerms !== true) {
      return { success: false, error: 'Anda harus menyetujui Syarat Layanan dan Kebijakan Privasi untuk membuat pesanan.' }
    }
    if (formData.consentHealthData !== true) {
      return { success: false, error: 'Anda harus menyetujui pemrosesan data kesehatan pasien untuk membuat pesanan.' }
    }

    const proofPath = normalizeProofPath(user.id, paymentProofUrl)
    if (proofPath === 'invalid') {
      return { success: false, error: 'Bukti pembayaran tidak valid.' }
    }

    const adminClient = createAdminClient()
    const result = await createOrderForUser(adminClient, user, formData, proofPath)
    if (!result.success) return result

    // Catat persetujuan dengan waktu dan versi teks (PR-24) di
    // timeline pesanan, sumber audit yang sama dengan notifikasi.
    try {
      await adminClient.from('order_timeline').insert({
        order_id: result.orderId,
        event_type: 'consent_recorded',
        details: {
          consent_terms: true,
          consent_health_data: true,
          legal_text_version: LEGAL_DRAFT_VERSION,
          consented_at: new Date().toISOString(),
          channel: 'web',
        },
        triggered_by: 'user',
        created_by: user.id,
      })
    } catch (consentErr) {
      console.error('Gagal mencatat persetujuan pesanan:', consentErr)
    }

    // Send WhatsApp Notifications (CS & Mitra)
    try {
      const { data: hospitalData } = await adminClient
        .from('hospitals')
        .select('name')
        .eq('id', formData.hospitalId)
        .single()

      const { data: rawMitraData } = await adminClient
        .from('mitras')
        .select('users:user_id (full_name, phone)')
        .eq('id', formData.mitraId)
        .single()

      const mitraProfile = rawMitraData?.users
        ? Array.isArray(rawMitraData.users)
          ? rawMitraData.users[0]
          : rawMitraData.users
        : null
      const hospitalName = hospitalData?.name || 'Rumah Sakit Terkait'
      const clientName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Klien Penjaga Hati'
      const clientPhone = user.user_metadata?.phone || user.phone || '-'

      const csMessage = `🔔 *PESANAN BARU MASUK* 🔔\n\nHalo Admin Penjaga Hati,\nAda pesanan pendampingan baru:\n\n*No. Pesanan:* ${result.orderNumber}\n*Pasien:* ${formData.patientName} (${formData.patientAge} th)\n*RS:* ${hospitalName}\n*Klien:* ${clientName} (${clientPhone})\n*Total:* Rp ${result.totalAmount.toLocaleString('id-ID')}\n\nSilakan periksa dashboard Admin.`
      const { sendWhatsAppNotification, WHATSAPP_CONTACTS } = await import('@/utils/whatsapp')
      const csSend = await sendWhatsAppNotification(WHATSAPP_CONTACTS.CS_NUMBERS, csMessage)

      let mitraSend: { success: boolean; error?: string } | null = null
      if (mitraProfile?.phone) {
        const mitraMessage = `👋 *TAWARAN TUGAS PENDAMPINGAN* 👋\n\nHalo *${mitraProfile.full_name}*,\nAnda menerima pesanan pendampingan baru:\n\n*No. Pesanan:* ${result.orderNumber}\n*Pasien:* ${formData.patientName} (${formData.patientAge} th)\n*RS:* ${hospitalName}\n*Waktu:* ${formData.startDate} jam ${formData.startTime}\n\nSilakan buka Portal Mitra Penjaga Hati untuk merespon tugas ini.`
        mitraSend = await sendWhatsAppNotification(mitraProfile.phone, mitraMessage)
      }

      // Hasil WA dicatat ke timeline agar kegagalan kirim terlihat di audit
      // order, bukan hilang sebagai pesan terkirim semu (ADR-0001 notifikasi).
      await adminClient.from('order_timeline').insert({
        order_id: result.orderId,
        event_type: 'whatsapp_booking_notification',
        details: {
          cs: { success: csSend.success, error: csSend.error ?? null },
          mitra: mitraSend ? { success: mitraSend.success, error: mitraSend.error ?? null } : null,
        },
        triggered_by: 'system',
        created_by: user.id,
      })
    } catch (notifyErr) {
      console.error('WhatsApp notification error:', notifyErr)
    }

    revalidatePath('/user')
    revalidatePath('/admin')
    return { success: true, orderId: result.orderId, orderNumber: result.orderNumber }
  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      const issues =
        (error as { issues?: { message: string }[]; errors?: { message: string }[] }).issues ??
        (error as { issues?: { message: string }[]; errors?: { message: string }[] }).errors ??
        []
      return { success: false, error: 'Validasi data gagal: ' + issues.map((e) => e.message).join(', ') }
    }
    return {
      success: false,
      error:
        (error instanceof Error ? error.message : 'Terjadi kesalahan sistem saat memproses pesanan.'),
    }
  }
}
