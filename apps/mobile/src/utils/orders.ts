import { supabase } from './supabase';
import { cancelOrderViaServer, completeOrderViaServer, submitReviewViaServer } from './mobileApi';
import { ACTIVE_ORDER_STATUSES, CANCELLABLE_ORDER_STATUSES } from '@penjaga-hati/utils';

/**
 * Helper query pesanan untuk aplikasi mobile.
 * Bentuk query & logika disamakan dengan server actions web
 * (apps/web/src/app/user/orders/actions.ts, reviews.ts).
 */

// Daftar status aktif dan yang boleh dibatalkan: satu definisi kamus
// bersama web+mobile (PR-21), termasuk verifying_payment. Istilah lama
// transit tidak ditulis lagi; data lama dipetakan kamus saat dibaca.
export { ACTIVE_ORDER_STATUSES };
export const CANCELLABLE_STATUSES: readonly string[] = CANCELLABLE_ORDER_STATUSES;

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

/** Ambil satu pesanan aktif terbaru milik user. */
export async function fetchActiveOrder(userId: string) {
  const { data } = await supabase
    .from('orders')
    .select(ORDER_DETAIL_SELECT)
    .eq('user_id', userId)
    .in('status', [...ACTIVE_ORDER_STATUSES])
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
 * Kirim review untuk pesanan yang sudah selesai lewat API server web
 * (PR-20). Mobile tidak menulis tabel reviews/mitras langsung dan tidak
 * menghitung rating sendiri; server memverifikasi pemilik, status
 * selesai, dan mitra dari pesanan, lalu menghitung ulang rating mitra.
 * Parameter mitraId/userId dipertahankan untuk pemanggil existing,
 * tetapi tidak dikirim: identitas berasal dari token sesi dan mitra
 * berasal dari baris pesanan di server.
 */
export async function submitReview(
  orderId: string,
  _mitraId: string,
  _userId: string,
  data: { rating: number; comment: string }
) {
  const res = await submitReviewViaServer(orderId, data);
  if (!res.success) return { success: false, error: res.error };
  return { success: true };
}

/**
 * Batalkan pesanan sebelum layanan berjalan lewat API server web
 * (PR-20). Mobile tidak menulis tabel orders/order_cancellations
 * langsung dan tidak menghitung refund sendiri (rumus lama dibuang);
 * refund per segmen PR-12 dihitung server, sama persis dengan web.
 * Parameter userId dipertahankan untuk pemanggil existing, tetapi
 * identitas berasal dari token sesi.
 */
export async function cancelOrder(orderId: string, _userId: string, reason: string) {
  const res = await cancelOrderViaServer(orderId, reason);
  if (!res.success) return { success: false, error: res.error };
  const data = (res.data as any)?.data ?? {};
  return {
    success: true,
    refundAmount: Number(data.refund_amount ?? 0),
    message: data.message || 'Pesanan berhasil dibatalkan.',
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
