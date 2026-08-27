import { supabase } from './supabase';

/**
 * Helper chat in-app per pesanan (tabel `order_messages`).
 * RLS membatasi akses hanya ke peserta pesanan (user pemilik atau mitra yang ditugaskan).
 */

export interface OrderMessage {
  id: string;
  order_id: string;
  sender_id: string;
  sender_role: 'user' | 'mitra';
  message: string;
  read_at: string | null;
  created_at: string;
}

/** Ambil seluruh pesan pada satu pesanan, urut kronologis. */
export async function fetchMessages(orderId: string): Promise<OrderMessage[]> {
  const { data, error } = await supabase
    .from('order_messages')
    .select('*')
    .eq('order_id', orderId)
    .order('created_at', { ascending: true });
  if (error) {
    console.warn('Gagal memuat pesan:', error.message);
    return [];
  }
  return (data ?? []) as OrderMessage[];
}

/** Kirim pesan baru. Mengembalikan baris hasil insert agar UI bisa langsung menampilkan. */
export async function sendMessage(
  orderId: string,
  senderId: string,
  message: string,
  senderRole: 'user' | 'mitra' = 'user'
): Promise<{ success: boolean; data?: OrderMessage; error?: string }> {
  const trimmed = message.trim();
  if (!trimmed) return { success: false, error: 'Pesan tidak boleh kosong.' };
  if (trimmed.length > 2000) return { success: false, error: 'Pesan maksimal 2000 karakter.' };

  const { data, error } = await supabase
    .from('order_messages')
    .insert({ order_id: orderId, sender_id: senderId, sender_role: senderRole, message: trimmed })
    .select()
    .single();

  if (error) return { success: false, error: error.message };
  return { success: true, data: data as OrderMessage };
}

/** Tandai pesan dari pihak lain sebagai sudah dibaca. */
export async function markMessagesRead(orderId: string, myUserId: string): Promise<void> {
  await supabase
    .from('order_messages')
    .update({ read_at: new Date().toISOString() })
    .eq('order_id', orderId)
    .neq('sender_id', myUserId)
    .is('read_at', null);
}

/** Jumlah pesan belum dibaca dari pihak lain (untuk badge). */
export async function countUnreadMessages(orderId: string, myUserId: string): Promise<number> {
  const { count } = await supabase
    .from('order_messages')
    .select('id', { count: 'exact', head: true })
    .eq('order_id', orderId)
    .neq('sender_id', myUserId)
    .is('read_at', null);
  return count ?? 0;
}

/**
 * Berlangganan pesan baru secara realtime.
 * Mengembalikan fungsi unsubscribe — WAJIB dipanggil saat unmount agar channel tidak bocor.
 */
export function subscribeMessages(orderId: string, onInsert: (msg: OrderMessage) => void) {
  const channel = supabase
    .channel(`order_messages:${orderId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'order_messages', filter: `order_id=eq.${orderId}` },
      (payload) => onInsert(payload.new as OrderMessage)
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
