'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'
import { BookingInput, BookingSchema } from './schema'

export async function submitBookingAction(
  formData: BookingInput,
  paymentProofUrl: string | null
) {
  try {
    const validatedData = BookingSchema.parse(formData);
    const supabase = await createClient()
    const { data: { user }, error: userError } = await supabase.auth.getUser()

    if (userError || !user) {
      return { success: false, error: 'Silakan login kembali.' }
    }

    const adminClient = createAdminClient()

    const { data: existingUser } = await adminClient
      .from('users')
      .select('id')
      .eq('id', user.id)
      .single()

    if (!existingUser) {
      const { error: insertUserError } = await adminClient
        .from('users')
        .insert({
          id: user.id,
          full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
          phone: user.user_metadata?.phone || user.phone || '-',
          // B1 SECURITY: user_metadata.role tidak dipercaya (bisa ditulis user
          // sendiri). Auto-create selalu 'user'.
          role: 'user'
        })

      if (insertUserError) {
        return { success: false, error: 'Gagal memvalidasi akun pengguna.' }
      }
    }

    const { data: packageData, error: pkgError } = await adminClient
      .from('service_packages')
      .select('base_price, price_per_unit, duration_hours')
      .eq('id', validatedData.packageId)
      .single()

    if (pkgError || !packageData) {
      return { success: false, error: 'Paket layanan tidak ditemukan.' }
    }

    const { data: mitraData } = await adminClient
      .from('mitras')
      .select('id, is_verified, is_available')
      .eq('id', validatedData.mitraId)
      .maybeSingle()
    if (!mitraData || !mitraData.is_verified || !mitraData.is_available) {
      return { success: false, error: 'Mitra tidak tersedia atau belum terverifikasi.' }
    }

    const { data: hospitalData } = await adminClient
      .from('hospitals')
      .select('id')
      .eq('id', validatedData.hospitalId)
      .maybeSingle()
    if (!hospitalData) {
      return { success: false, error: 'Rumah sakit tidak ditemukan.' }
    }

    if (validatedData.startDate) {
      const startAt = new Date(`${validatedData.startDate}T${validatedData.startTime || '00:00'}:00+07:00`)
      if (!Number.isNaN(startAt.getTime()) && startAt.getTime() < Date.now() - 60 * 60 * 1000) {
        return { success: false, error: 'Tanggal layanan tidak boleh di masa lalu.' }
      }
    }

    if (paymentProofUrl) {
      const marker = '/payment_proofs/'
      const idx = paymentProofUrl.indexOf(marker)
      const path = idx >= 0 ? paymentProofUrl.slice(idx + marker.length) : paymentProofUrl
      if (!path.startsWith(`${user.id}-`) || path.includes('..') || path.includes('\\')) {
        return { success: false, error: 'Bukti pembayaran tidak valid.' }
      }
      paymentProofUrl = path
    }

    // Harga: tier per unit dikali durasi pilihan; flat memakai base_price
    // dan durasi wajib sama dengan durasi paket.
    let totalAmount = 0;
    if (packageData.base_price && Number(packageData.base_price) > 0) {
      if (packageData.duration_hours && validatedData.durationHours !== packageData.duration_hours) {
        return { success: false, error: 'Durasi tidak sesuai paket yang dipilih.' }
      }
      totalAmount = Number(packageData.base_price);
    } else if (packageData.price_per_unit && Number(packageData.price_per_unit) > 0) {
      totalAmount = Number(packageData.price_per_unit) * validatedData.durationHours;
    }
    if (totalAmount <= 0) {
      return { success: false, error: 'Harga paket tidak valid. Silakan pilih paket lain.' }
    }

    // Rumus final: komisi flat dari setting (snapshot per order), batas order
    // dari setting ditegakkan di sini (sebelumnya pajangan UI saja).
    const { data: settingRows } = await adminClient
      .from('system_settings')
      .select('setting_key, setting_value')
      .in('setting_key', ['commission_percentage', 'min_order_amount', 'max_order_amount']);
    const settings = new Map((settingRows ?? []).map((s) => [s.setting_key, s.setting_value]));
    const commissionRate = Math.min(100, Math.max(0, Number(settings.get('commission_percentage') ?? 15) || 0));
    const minOrder = Number(settings.get('min_order_amount') ?? 0) || 0;
    const maxOrder = Number(settings.get('max_order_amount') ?? 0) || 0;
    if (minOrder > 0 && totalAmount < minOrder) {
      return { success: false, error: `Total pesanan di bawah minimum Rp ${minOrder.toLocaleString('id-ID')}.` }
    }
    if (maxOrder > 0 && totalAmount > maxOrder) {
      return { success: false, error: `Total pesanan melebihi maksimum Rp ${maxOrder.toLocaleString('id-ID')}.` }
    }
    const mitraEarnings = Math.round(totalAmount * (1 - commissionRate / 100) * 100) / 100;
    const orderNumber = `PGH-${new Date().getFullYear()}${crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()}`;

    // Gabungkan diagnosa + info tambahan sebagai kondisi pasien
    const patientCondition = [
      validatedData.diagnosis,
      validatedData.roomNumber ? `Ruangan: ${validatedData.roomNumber}` : '',
    ].filter(Boolean).join(' | ');

    // Catatan tambahan pesanan (durasi, catatan khusus)
    const orderNotes = [
      validatedData.durationHours ? `Durasi: ${validatedData.durationHours} jam` : '',
      validatedData.specialNotes ? `Catatan: ${validatedData.specialNotes}` : '',
    ].filter(Boolean).join(' | ') || null;

    // Kolom orders yang benar memakai start_datetime (timestamptz)
    const startDatetime = validatedData.startDate && validatedData.startTime
      ? `${validatedData.startDate}T${validatedData.startTime}:00`
      : validatedData.startDate
        ? `${validatedData.startDate}T00:00:00`
        : null;

    const { data: orderData, error: orderError } = await adminClient
      .from('orders')
      .insert({
        order_number: orderNumber,
        user_id: user.id,
        mitra_id: validatedData.mitraId,
        hospital_id: validatedData.hospitalId,
        package_id: validatedData.packageId,
        patient_name: validatedData.patientName,
        patient_age: validatedData.patientAge,
        patient_condition: patientCondition,
        status: 'pending_payment',
        total_amount: totalAmount,
        mitra_earnings: mitraEarnings,
        commission_rate: commissionRate,
        start_datetime: startDatetime,
        order_notes: orderNotes
      })
      .select()
      .single()

    if (orderError) {
      console.error('Create order failed:', orderError)
      return { success: false, error: 'Gagal membuat pesanan. Silakan coba lagi.' }
    }

    const { error: paymentError } = await adminClient
      .from('payments')
      .insert({
        order_id: orderData.id,
        amount: totalAmount,
        proof_of_transfer_url: paymentProofUrl,
        status: 'pending'
      });

    if (paymentError) {
      console.error('Create payment failed:', paymentError)
      await adminClient.from('orders').delete().eq('id', orderData.id)
      return { success: false, error: 'Gagal menyimpan pembayaran. Pesanan dibatalkan otomatis, silakan coba lagi.' }
    }

    // Send WhatsApp Notifications (CS & Mitra)
    try {
      const { data: hospitalData } = await adminClient
        .from('hospitals')
        .select('name')
        .eq('id', validatedData.hospitalId)
        .single();
      
      const { data: rawMitraData } = await adminClient
        .from('mitras')
        .select('users:user_id (full_name, phone)')
        .eq('id', validatedData.mitraId)
        .single();
      
      const mitraProfile = rawMitraData?.users ? (Array.isArray(rawMitraData.users) ? rawMitraData.users[0] : rawMitraData.users) : null;
      const hospitalName = hospitalData?.name || 'Rumah Sakit Terkait';
      const clientName = user.user_metadata?.full_name || user.email?.split('@')[0] || 'Klien Penjaga Hati';
      const clientPhone = user.user_metadata?.phone || user.phone || '-';

      const csMessage = `🔔 *PESANAN BARU MASUK* 🔔\n\nHalo Admin Penjaga Hati,\nAda pesanan pendampingan baru:\n\n*No. Pesanan:* ${orderNumber}\n*Pasien:* ${validatedData.patientName} (${validatedData.patientAge} th)\n*RS:* ${hospitalName}\n*Klien:* ${clientName} (${clientPhone})\n*Total:* Rp ${totalAmount.toLocaleString('id-ID')}\n\nSilakan periksa dashboard Admin.`;
      
      const { sendWhatsAppNotification, WHATSAPP_CONTACTS } = await import('@/utils/whatsapp');
      await sendWhatsAppNotification(WHATSAPP_CONTACTS.CS_NUMBERS, csMessage);

      if (mitraProfile?.phone) {
        const mitraMessage = `👋 *TAWARAN TUGAS PENDAMPINGAN* 👋\n\nHalo *${mitraProfile.full_name}*,\nAnda menerima pesanan pendampingan baru:\n\n*No. Pesanan:* ${orderNumber}\n*Pasien:* ${validatedData.patientName} (${validatedData.patientAge} th)\n*RS:* ${hospitalName}\n*Waktu:* ${validatedData.startDate} jam ${validatedData.startTime}\n\nSilakan buka Portal Mitra Penjaga Hati untuk merespon tugas ini.`;
        await sendWhatsAppNotification(mitraProfile.phone, mitraMessage);
      }
    } catch (notifyErr) {
      console.error('WhatsApp notification error:', notifyErr);
    }

    revalidatePath('/user')
    revalidatePath('/admin')
    return { success: true, orderId: orderData.id }

  } catch (error) {
    if (error instanceof Error && error.name === 'ZodError') {
      const issues = (error as { issues?: { message: string }[]; errors?: { message: string }[] }).issues ?? (error as { issues?: { message: string }[]; errors?: { message: string }[] }).errors ?? []
      return { success: false, error: 'Validasi data gagal: ' + issues.map((e) => e.message).join(', ') };
    }
    return { success: false, error: (error instanceof Error ? error.message : 'Terjadi kesalahan sistem saat memproses pesanan.') }
  }
}






