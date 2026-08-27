import { supabase } from './supabase';

/**
 * Feed notifikasi untuk user.
 *
 * Belum ada tabel `notifications` di database, jadi notifikasi diturunkan dari
 * `order_timeline` (event penting pada pesanan milik user). RLS order_timeline
 * sudah membatasi baris ke pesanan milik user, jadi query ini aman dengan token
 * user biasa.
 *
 * Status "sudah dibaca" disimpan lokal (AsyncStorage via caller) karena tidak
 * ada kolom read/unread di sumber data.
 */

export interface AppNotification {
  id: string;
  orderId: string;
  orderNumber: string | null;
  title: string;
  message: string;
  icon: string;
  color: string;
  createdAt: string;
}

const EVENT_META: Record<string, { title: string; icon: string; color: string; msg: (o: string) => string }> = {
  payment_verified: {
    title: 'Pembayaran Terverifikasi',
    icon: 'shield-checkmark',
    color: '#059669',
    msg: (o) => `Pembayaran pesanan ${o} telah diverifikasi. Kami segera mencarikan mitra.`,
  },
  payment_rejected: {
    title: 'Pembayaran Ditolak',
    icon: 'close-circle',
    color: '#EF4444',
    msg: (o) => `Pembayaran pesanan ${o} ditolak. Silakan unggah ulang bukti transfer.`,
  },
  mitra_assigned: {
    title: 'Mitra Ditugaskan',
    icon: 'person-add',
    color: '#3B82F6',
    msg: (o) => `Mitra pendamping untuk pesanan ${o} telah ditugaskan.`,
  },
  completed: {
    title: 'Layanan Selesai',
    icon: 'checkmark-done',
    color: '#086257',
    msg: (o) => `Pesanan ${o} telah selesai. Jangan lupa beri ulasan untuk mitra Anda.`,
  },
  cancelled: {
    title: 'Pesanan Dibatalkan',
    icon: 'ban',
    color: '#EF4444',
    msg: (o) => `Pesanan ${o} telah dibatalkan.`,
  },
};

/** Ambil notifikasi user dari event timeline pesanannya. */
export async function fetchNotifications(userId: string): Promise<AppNotification[]> {
  // Ambil pesanan user untuk memetakan order_id -> order_number.
  const { data: orders } = await supabase
    .from('orders')
    .select('id, order_number')
    .eq('user_id', userId);

  if (!orders || orders.length === 0) return [];

  const orderMap = new Map(orders.map((o: any) => [o.id, o.order_number]));
  const orderIds = orders.map((o: any) => o.id);

  const { data: events, error } = await supabase
    .from('order_timeline')
    .select('id, order_id, event_type, created_at')
    .in('order_id', orderIds)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error || !events) return [];

  return events
    .filter((e: any) => EVENT_META[e.event_type])
    .map((e: any) => {
      const meta = EVENT_META[e.event_type];
      const orderNumber = orderMap.get(e.order_id) || null;
      const label = orderNumber ? `#${orderNumber}` : 'Anda';
      return {
        id: e.id,
        orderId: e.order_id,
        orderNumber,
        title: meta.title,
        message: meta.msg(label),
        icon: meta.icon,
        color: meta.color,
        createdAt: e.created_at,
      };
    });
}
