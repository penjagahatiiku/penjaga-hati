"use server";

import { createAdminClient } from "@/utils/supabase/admin";
import { requireAdmin } from "@/utils/auth/admin";
import { runSegmentDispatch, runExhaustedEscalation } from "@/utils/server/segmentDispatch";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseOfferTimeoutMinutes, offerExpiresAt, OFFER_TIMEOUT_SETTING_KEY } from "@/utils/server/offer";

/**
 * Dispatch segmen segera sesudah pembayaran terverifikasi (best-effort):
 * segmen menunggu mitra order ini dicoba sekarang juga walau mulai
 * berhari-hari lagi; tanpa kandidat layak segmen exhausted masuk antrean
 * admin lalu eskalasi memberi tahu admin. Kegagalan dispatch tidak pernah
 * menggagalkan verifikasi pembayaran yang sudah tercatat.
 */
async function triggerDispatchBestEffort(
  adminClient: ReturnType<typeof createAdminClient>,
  orderId: string,
) {
  try {
    await runSegmentDispatch(adminClient, { orderId, immediate: true });
    await runExhaustedEscalation(adminClient);
  } catch (dispatchErr) {
    console.error('Dispatch sesudah verifikasi pembayaran gagal:', dispatchErr);
  }
}

const errMsg = (e: unknown) => {
  if (e instanceof Error) {
    const msg = e.message;
    if (/Payment not found/i.test(msg)) return "Pembayaran tidak ditemukan. Muat ulang halaman.";
    if (/violates check constraint/i.test(msg) || /23514/.test(msg)) return "Data pesanan tidak konsisten (constraint DB). Hubungi tim teknis.";
    // Pesan DB mentah (skema/constraint) tidak boleh sampai ke klien.
    console.error('Payment verification error:', e);
    return "Terjadi kesalahan tak terduga. Coba lagi atau hubungi dukungan.";
  }
  return "Terjadi kesalahan tak terduga.";
};

const verifySchema = z.object({
  paymentId: z.string().uuid('ID pembayaran tidak valid.'),
});

/**
 * Verify a pending payment and advance the order to 'waiting_mitra'.
 */
export async function verifyPaymentAction(paymentId: string) {
  try {
    const parsed = verifySchema.safeParse({ paymentId });
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
    }

    const auth = await requireAdmin("keuangan");
    if ("error" in auth) return { success: false, error: auth.error };
    const user = { id: auth.userId };

    const adminClient = createAdminClient();

    // 1. Lock the payment row state: must be pending/submitted
    const { data: payment, error: paymentError } = await adminClient
      .from('payments')
      .select('id, order_id, status')
      .eq('id', parsed.data.paymentId)
      .single();

    if (paymentError || !payment) throw new Error('Payment not found');
    if (!['pending', 'submitted'].includes(payment.status)) {
      // Klik ulang setelah kegagalan parsial: payment sudah verified tapi
      // order belum maju. Izinkan penyelesaian order, jangan tolak.
      const { data: ord } = await adminClient
        .from('orders')
        .select('status')
        .eq('id', payment.order_id)
        .maybeSingle();
      if (payment.status !== 'verified' || ord?.status === 'waiting_mitra' || ord?.status === 'cancelled') {
        // Order terverifikasi yang masih menunggu mitra (mis. dispatch
        // sebelumnya gagal / cron tidak jalan): klik ulang tetap memicu
        // percobaan dispatch segmen yang belum exhausted.
        if (payment.status === 'verified' && ord?.status === 'waiting_mitra') {
          await triggerDispatchBestEffort(adminClient, payment.order_id);
        }
        return { success: false, error: 'Pembayaran sudah diverifikasi sebelumnya.' }
      }
    }

    // 2. Advance order status FIRST (trigger timeline menulis catatan;
    // kegagalan di sini tidak menyisakan payment verified yatim).
    // Hanya dari pending_payment/verifying_payment — jangan hidupkan ulang
    // order cancelled/completed/berjalan.
    const { data: advancedRows, error: updateOrderError } = await adminClient
      .from('orders')
      .update({ status: 'waiting_mitra' })
      .eq('id', payment.order_id)
      .in('status', ['pending_payment', 'verifying_payment'])
      .select('id');

    if (updateOrderError) throw updateOrderError;
    if (payment.status !== 'verified' && (!advancedRows || advancedRows.length === 0)) {
      const { data: ordNow } = await adminClient.from('orders').select('status').eq('id', payment.order_id).maybeSingle();
      if (ordNow?.status !== 'waiting_mitra') {
        return { success: false, error: 'Status pesanan tidak memungkinkan verifikasi pembayaran.' };
      }
    }

    // 3. Update payment: status = verified (kondisional = idempotent)
    const { error: updatePaymentError } = await adminClient
      .from('payments')
      .update({
        status: 'verified',
        verified_by_admin_id: user.id,
        verified_at: new Date().toISOString(),
      })
      .eq('id', payment.id)
      .in('status', ['pending', 'submitted', 'verified']);

    if (updatePaymentError) throw updatePaymentError;

    // 4. Log audit trail (best-effort: jangan gagalkan verifikasi)
    const { error: auditError } = await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'verify_payment',
      resource_type: 'payment',
      resource_id: payment.id,
      changes: { status: 'verified', verified_by: user.id },
    });
    if (auditError) console.error('Audit pembayaran gagal:', auditError.message);

    // 5. Timeline pembayaran (best-effort). Trigger DB sudah mencatat
    // payment_verified saat order maju ke waiting_mitra (langkah 2);
    // insert manual tanpa cek membuat peristiwa ganda. Tulis hanya
    // bila belum ada baris payment_verified untuk pesanan ini.
    const { data: existingTimeline } = await adminClient
      .from('order_timeline')
      .select('id')
      .eq('order_id', payment.order_id)
      .eq('event_type', 'payment_verified')
      .limit(1);
    if (!existingTimeline?.length) {
      const { error: timelineError } = await adminClient.from('order_timeline').insert({
        order_id: payment.order_id,
        event_type: 'payment_verified',
        status_before: 'pending_payment',
        status_after: 'waiting_mitra',
        triggered_by: 'admin',
        created_by: user.id,
      });
      if (timelineError) console.error('Timeline pembayaran gagal:', timelineError.message);
    }

    // 5b. Mitra pilihan manual customer: tawaran resmi baru dimulai
    // sekarang (pembayaran terverifikasi), bukan saat booking. Beri
    // offered_at + batas terima agar mitra benar-benar bisa accept.
    const { data: offerSetting } = await adminClient
      .from('system_settings').select('setting_value')
      .eq('setting_key', OFFER_TIMEOUT_SETTING_KEY).maybeSingle();
    const offeredAt = new Date();
    await adminClient.from('order_segments')
      .update({
        offered_at: offeredAt.toISOString(),
        offer_expires_at: offerExpiresAt(
          offeredAt,
          parseOfferTimeoutMinutes(offerSetting?.setting_value),
        ).toISOString(),
        updated_at: offeredAt.toISOString(),
      })
      .eq('order_id', payment.order_id)
      .eq('assignment_source', 'manual_customer')
      .eq('status', 'ditawarkan')
      .is('offered_at', null);

    // 6. Dispatch segmen segera (best-effort, tidak menggagalkan
    // verifikasi): kandidat ditawari sekarang; tanpa kandidat layak
    // segmen masuk antrean admin/exhausted + eskalasi, bukan menunggu cron.
    await triggerDispatchBestEffort(adminClient, payment.order_id);

    // 🔐 Send WhatsApp Notifications (Client & Mitra)
    try {
      const { data: orderDetails } = await adminClient
        .from('orders')
        .select(`
          order_number,
          patient_name,
          total_amount,
          hospitals:hospital_id (name),
          users:user_id (full_name, phone),
          mitras:mitra_id (
            users:user_id (full_name, phone)
          )
        `)
        .eq('id', payment.order_id)
        .single();

      if (orderDetails) {
        const clientProfile = orderDetails.users
          ? (Array.isArray(orderDetails.users) ? orderDetails.users[0] : orderDetails.users)
          : null;
        const rawMitra = orderDetails.mitras
          ? (Array.isArray(orderDetails.mitras) ? orderDetails.mitras[0] : orderDetails.mitras)
          : null;
        const mitraProfile = rawMitra?.users
          ? (Array.isArray(rawMitra.users) ? rawMitra.users[0] : rawMitra.users)
          : null;

        const { sendWhatsAppNotification } = await import('@/utils/whatsapp');

        if (clientProfile?.phone) {
          await sendWhatsAppNotification(
            clientProfile.phone,
            `*PEMBAYARAN DIVERIFIKASI*\n\nHalo *${clientProfile.full_name}*,\nPembayaran *#${orderDetails.order_number}* sebesar Rp ${orderDetails.total_amount?.toLocaleString('id-ID')} telah kami terima. Tim pendamping akan segera bersiap-siap.`,
          );
        }

        if (mitraProfile?.phone) {
          await sendWhatsAppNotification(
            mitraProfile.phone,
            `*TUGAS BARU TERKONFIRMASI*\n\nHalo *${mitraProfile.full_name}*,\nTugas *#${orderDetails.order_number}* (*${orderDetails.patient_name}*) telah terkonfirmasi dan bersiap-siap.`,
          );
        }
      }
    } catch (waErr) {
      console.error('WhatsApp notify failed:', waErr);
    }

    revalidatePath('/admin/verifikasi');
    revalidatePath('/admin/dashboard');
    revalidatePath('/admin/pesanan');
    return { success: true };
  } catch (err) {
    console.error(err);
    return { success: false, error: errMsg(err) };
  }
}

const rejectSchema = z.object({
  paymentId: z.string().uuid('ID pembayaran tidak valid.'),
  rejectionReason: z.string().trim().min(5, 'Alasan penolakan wajib diisi (min 5 karakter).'),
  refundUser: z.boolean(),
});

/**
 * Reject a pending payment; optionally flag for refund.
 */
export async function rejectPaymentAction(
  paymentId: string,
  rejectionReason: string,
  refundUser: boolean
) {
  try {
    const parsed = rejectSchema.safeParse({ paymentId, rejectionReason, refundUser });
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message ?? "Input tidak valid." };
    }

    const auth = await requireAdmin("keuangan");
    if ("error" in auth) return { success: false, error: auth.error };

    const user = { id: auth.userId };
    const adminClient = createAdminClient();

    // Get payment order info
    const { data: payment, error: paymentError } = await adminClient
      .from('payments')
      .select('id, order_id, amount, status')
      .eq('id', parsed.data.paymentId)
      .single();

    if (paymentError || !payment) throw new Error('Payment not found');
    if (!['pending', 'submitted'].includes(payment.status)) {
      return { success: false, error: 'Pembayaran sudah diproses sebelumnya.' };
    }

    // 1. Update payment: status = 'rejected' (CAS: jangan menimpa payment yang
    // sudah diverifikasi/ditolak admin lain di antara baca dan tulis).
    const { data: rejectedRows, error: updatePaymentError } = await adminClient
      .from('payments')
      .update({
        status: 'rejected',
        verified_by_admin_id: user.id,
        verified_at: new Date().toISOString(),
      })
      .eq('id', payment.id)
      .in('status', ['pending', 'submitted'])
      .select('id');

    if (updatePaymentError) throw updatePaymentError;
    if (!rejectedRows?.length) {
      return { success: false, error: 'Pembayaran sudah diproses sebelumnya.' };
    }

    // 2. Reset order status back to pending_payment (allow retry),
    // hanya bila order belum maju dari tahap pembayaran.
    const { data: resetRows, error: updateOrderError } = await adminClient
      .from('orders')
      .update({ status: 'pending_payment' })
      .eq('id', payment.order_id)
      .in('status', ['pending_payment', 'verifying_payment'])
      .select('id');

    if (updateOrderError) throw updateOrderError;
    if (!resetRows || resetRows.length === 0) {
      const { data: ordNow } = await adminClient.from('orders').select('status').eq('id', payment.order_id).maybeSingle();
      if (ordNow?.status !== 'pending_payment') {
        return { success: false, error: 'Status pesanan sudah maju dan tidak dapat dikembalikan.' };
      }
    }

    // 3. Log to audit trail
    await adminClient.from('admin_activity_log').insert({
      admin_id: user.id,
      action: 'reject_payment',
      resource_type: 'payment',
      resource_id: payment.id,
      changes: {
        rejection_reason: parsed.data.rejectionReason,
        refund_requested: refundUser,
      },
    });

    revalidatePath('/admin/verifikasi');
    revalidatePath('/admin/dashboard');
    revalidatePath('/admin/pesanan');
    return { success: true };
  } catch (err) {
    console.error(err);
    return { success: false, error: errMsg(err) };
  }
}



