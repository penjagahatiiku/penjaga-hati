import { supabase } from './supabase';
import { completeOrderViaServer } from './mobileApi';

/**
 * Helper query pesanan untuk aplikasi mobile.
 * Bentuk query & logika disamakan dengan server actions web
 * (apps/web/src/app/user/orders/actions.ts, reviews.ts).
 */

// Status yang dianggap "aktif" (sedang berjalan) — sama dengan app/index.tsx
// `transit` tidak ada di kolom status (hanya current_step lama), jadi tidak
// dimasukkan ke daftar query ini.
export const ACTIVE_ORDER_STATUSES = [
  'pending_payment',
  'waiting_mitra',
  'accepted',
  'in_transit',
  'arrived',
  'in_progress',
  'service_done',
];

const ORDER_DETAIL_SELECT = `
  id,
  order_number,
  user_id,
  patient_name,
  patient_age,
  patient_condition,
  status,
  total_amount,
  created_at,
  start_datetime,
  hospitals:hospital_id (name, city, address),
  mitras:mitra_id (id, average_rating, users:user_id (full_name, phone)),
  service_packages:package_id (name, duration_hours, base_price),
  payments (id, status, amount, proof_of_transfer_url, created_at),
  order_timeline (id, event_type, status_before, status_after, details, triggered_by, created_at),
  reviews (id, rating, comment, created_at),
  order_cancellations (id, reason, refund_status, refund_amount, cancelled_by, cancelled_at)
`;

// Status di mana user masih boleh membatalkan pesanan (parity cancelOrderAction web)
export const CANCELLABLE_STATUSES = ['pending_payment', 'waiting_mitra', 'accepted'];

/** Ambil satu pesanan aktif terbaru milik user. */
export async function fetchActiveOrder(userId: string) {
  const { data } = await supabase
    .from('orders')
    .select(ORDER_DETAIL_SELECT)
    .eq('user_id', userId)
    .in('status', ACTIVE_ORDER_STATUSES)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ?? null;
}

/** Ambil detail lengkap satu pesanan berdasarkan id. */
export async function fetchOrderDetail(orderId: string) {
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_DETAIL_SELECT)
    .eq('id', orderId)
    // Urutkan timeline kronologis (terlama dulu) untuk log aktivitas & stepper.
    .order('created_at', { foreignTable: 'order_timeline', ascending: true })
    .maybeSingle();
  if (error) {
    console.warn('fetchOrderDetail error:', error.message);
    return null;
  }
  return data ?? null;
}

/**
 * Ambil riwayat foto bukti kerja mitra (parity WorkflowPhotosHistory web).
 * Bucket order_photos privat (PR-03): photo_url tersimpan sebagai path
 * (baris lama URL publik penuh). Signed URL dibuat per foto; policy
 * storage hanya mengizinkan customer pemilik order, mitra bertugas,
 * dan staf, jadi pihak lain menerima error dan foto tidak tampil.
 */
export async function fetchOrderPhotos(orderId: string) {
  const { data, error } = await supabase
    .from('order_photos')
    .select('id, step, photo_url, notes, created_at')
    .eq('order_id', orderId)
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('fetchOrderPhotos error:', error.message);
    return [];
  }
  const rows = data ?? [];
  return Promise.all(
    rows.map(async (row: any) => {
      if (!row.photo_url) return row;
      const marker = '/order_photos/';
      const idx = String(row.photo_url).indexOf(marker);
      const path = (idx >= 0 ? String(row.photo_url).slice(idx + marker.length) : String(row.photo_url))
        .split('?')[0]
        .replace(/^\/+/, '');
      const { data: signed } = await supabase.storage
        .from('order_photos')
        .createSignedUrl(path, 300);
      return { ...row, photo_url: signed?.signedUrl ?? null };
    }),
  );
}

/**
 * Konfirmasi penyelesaian pesanan (service_done -> completed).
 * Lewat server web: RPC `complete_order_transaction` mengkredit saldo
 * mitra, counter, dan ledger secara atomik. Jangan update status langsung.
 */
export async function confirmCompletion(orderId: string, userId: string) {
  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id, user_id, status, mitra_id')
    .eq('id', orderId)
    .maybeSingle();

  if (orderError || !order) {
    return { success: false, error: 'Pesanan tidak ditemukan.' };
  }
  if (order.user_id !== userId) {
    return { success: false, error: 'Anda tidak berhak menyelesaikan pesanan ini.' };
  }
  if (order.status !== 'service_done') {
    return { success: false, error: 'Pesanan belum dapat dikonfirmasi selesai.' };
  }

  const res = await completeOrderViaServer(orderId);
  if (!res.success) return { success: false, error: res.error };
  return { success: true };
}

/**
 * Kirim review untuk pesanan yang sudah selesai.
 * Mengikuti submitReviewAction web: validasi + insert + update rating mitra.
 */
export async function submitReview(
  orderId: string,
  mitraId: string,
  userId: string,
  data: { rating: number; comment: string }
) {
  if (data.rating < 1 || data.rating > 5 || !Number.isInteger(data.rating)) {
    return { success: false, error: 'Rating harus antara 1 sampai 5.' };
  }
  if (!data.comment || data.comment.trim().length === 0) {
    return { success: false, error: 'Komentar tidak boleh kosong.' };
  }
  if (data.comment.trim().length > 500) {
    return { success: false, error: 'Komentar maksimal 500 karakter.' };
  }

  // Cegah review ganda
  const { data: existing } = await supabase
    .from('reviews')
    .select('id')
    .eq('order_id', orderId)
    .eq('user_id', userId)
    .maybeSingle();
  if (existing) {
    return { success: false, error: 'Anda sudah memberikan review untuk pesanan ini.' };
  }

  const { error: createError } = await supabase.from('reviews').insert({
    order_id: orderId,
    user_id: userId,
    mitra_id: mitraId,
    reviewer_role: 'user',
    rating: data.rating,
    comment: data.comment.trim(),
    status: 'published',
  });
  if (createError) {
    return { success: false, error: createError.message };
  }

  // Perbarui rata-rata rating mitra (best-effort). Hanya ulasan user
  // terpublikasi yang dihitung — sama dengan helper server web.
  const { data: reviews } = await supabase
    .from('reviews')
    .select('rating')
    .eq('mitra_id', mitraId)
    .eq('reviewer_role', 'user')
    .neq('status', 'hidden');
  if (reviews && reviews.length > 0) {
    const avg = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
    await supabase
      .from('mitras')
      .update({
        average_rating: Math.round(avg * 100) / 100,
        total_reviews: reviews.length,
      })
      .eq('id', mitraId);
  }

  await supabase.from('order_timeline').insert({
    order_id: orderId,
    event_type: 'reviewed',
    triggered_by: 'user',
    created_by: userId,
  });

  return { success: true };
}

/**
 * Batalkan pesanan sebelum layanan berjalan.
 * Mengikuti cancelOrderAction web: hitung refund dari system_settings,
 * catat order_cancellations, update status, lalu tulis timeline.
 */
export async function cancelOrder(orderId: string, userId: string, reason: string) {
  if (!reason || reason.trim().length === 0) {
    return { success: false, error: 'Alasan pembatalan tidak boleh kosong.' };
  }

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .select('id, user_id, status, start_datetime, expected_completion_time, total_amount, created_at, service_packages:package_id (duration_hours), payments (amount, status)')
    .eq('id', orderId)
    .maybeSingle();

  if (orderError || !order) {
    return { success: false, error: 'Pesanan tidak ditemukan.' };
  }
  if (order.user_id !== userId) {
    return { success: false, error: 'Anda tidak berhak membatalkan pesanan ini.' };
  }
  if (!CANCELLABLE_STATUSES.includes(order.status)) {
    return {
      success: false,
      error: 'Pesanan sudah berjalan sehingga tidak dapat dibatalkan. Hubungi CS untuk bantuan.',
    };
  }

  // Hitung nominal refund hanya dari pembayaran terverifikasi (parity
  // computeCancellationRefund web). Abaikan baris pembayaran lain.
  const paymentData: any = (order as any).payments;
  const payments: any[] = paymentData ? (Array.isArray(paymentData) ? paymentData : [paymentData]) : [];
  const payment = payments.find((p) => p.status === 'verified') ?? null;
  let refundAmount = 0;
  if (payment) {
    const { data: setting } = await supabase
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'cancellation_refund_percentage')
      .maybeSingle();
    const pct = setting?.setting_value ? parseInt(setting.setting_value, 10) : 100;
    refundAmount = (Number(payment.amount) * pct) / 100;
    // Kompensasi jam pertama: batal <24 jam sebelum jadwal, belum jalan.
    // Sama dengan rumus web (status cancellable di sini belum in_progress).
    const startMs = new Date((order as any).start_datetime).getTime();
    if (order.status === 'accepted' && Number.isFinite(startMs) && startMs - Date.now() < 24 * 60 * 60 * 1000) {
      const durationHours = Number((order as any).service_packages?.duration_hours ?? 0);
      const total = Number((order as any).total_amount ?? payment.amount);
      if (durationHours > 0 && total > 0) {
        refundAmount += total / durationHours;
      }
    }
    refundAmount = Math.min(refundAmount, Number(payment.amount));
  }

  // CAS dulu: hanya status yang masih bisa dibatalkan yang boleh berubah.
  // Tanpa ini, cancel konkuren dengan completion bisa membalikkan order
  // selesai menjadi cancelled + cancellation yatim (parity web).
  const { data: cancelledRows, error: updateError } = await supabase
    .from('orders')
    .update({ status: 'cancelled' })
    .eq('id', orderId)
    .eq('user_id', userId)
    .in('status', CANCELLABLE_STATUSES)
    .select('id');
  if (updateError) {
    return { success: false, error: updateError.message };
  }
  if (!cancelledRows?.length) {
    return { success: false, error: 'Status pesanan sudah berubah, tidak dapat dibatalkan.' };
  }

  const { error: cancelError } = await supabase.from('order_cancellations').upsert({
    order_id: orderId,
    cancelled_by: 'user',
    reason: reason.trim(),
    refund_status: refundAmount > 0 ? 'pending' : 'processed',
    refund_amount: refundAmount,
  }, { onConflict: 'order_id' });
  if (cancelError) {
    return { success: false, error: cancelError.message };
  }

  await supabase.from('order_timeline').insert({
    order_id: orderId,
    event_type: 'cancelled',
    status_before: order.status,
    status_after: 'cancelled',
    details: { cancellation_reason: reason.trim() },
    triggered_by: 'user',
    created_by: userId,
  });

  return {
    success: true,
    refundAmount,
    message:
      refundAmount > 0
        ? `Pesanan dibatalkan. Refund Rp ${refundAmount.toLocaleString('id-ID')} diproses 3-5 hari kerja.`
        : 'Pesanan berhasil dibatalkan.',
  };
}

/**
 * Riwayat pesanan user (semua status), terbaru dulu.
 * Dipakai tab Aktivitas untuk menampilkan pesanan sebelumnya.
 */
export async function fetchOrderHistory(userId: string, limit = 30) {
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_DETAIL_SELECT)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    console.warn('fetchOrderHistory error:', error.message);
    return [];
  }
  return data ?? [];
}

/**
 * Berlangganan perubahan timeline pesanan secara realtime.
 * Memicu callback saat event baru (status berubah) masuk.
 * Mengembalikan fungsi unsubscribe — WAJIB dipanggil saat unmount.
 */
export function subscribeOrderTimeline(orderId: string, onChange: () => void) {
  const channel = supabase
    .channel(`order_timeline:${orderId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'order_timeline', filter: `order_id=eq.${orderId}` },
      () => onChange()
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Berlangganan UPDATE langsung pada baris orders (status berubah).
 * Menutup celah: event yang tidak menulis timeline (mis. perubahan oleh
 * sistem/owner) tetap membuat UI reload. WAJIB unsub saat unmount.
 */
export function subscribeOrderUpdates(
  orderId: string,
  userId: string,
  onUpdate: (newStatus: string) => void
) {
  const channel = supabase
    .channel(`orders_row:${orderId}:${userId}`)
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'orders',
        filter: `id=eq.${orderId}`,
      },
      (payload) => onUpdate((payload.new as any)?.status ?? '')
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Berlangganan foto laporan mitra baru secara realtime.
 * Mengembalikan fungsi unsubscribe — WAJIB dipanggil saat unmount.
 */
export function subscribeOrderPhotos(orderId: string, onInsert: (photo: any) => void) {
  const channel = supabase
    .channel(`order_photos:${orderId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'order_photos', filter: `order_id=eq.${orderId}` },
      (payload) => onInsert(payload.new)
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
