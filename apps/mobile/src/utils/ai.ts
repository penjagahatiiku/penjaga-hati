/**
 * Klien "PINA Care" untuk aplikasi mobile.
 *
 * KEAMANAN: aplikasi TIDAK menyimpan API key AI. Semua permintaan diteruskan ke
 * Supabase Edge Function `pina-care`, yang menyimpan & memakai kunci di sisi
 * server. Kunci diatur oleh owner lewat dashboard web.
 */

import { supabase } from './supabase';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiResult {
  success: boolean;
  content?: string;
  error?: string;
}

/**
 * Kirim riwayat percakapan ke Edge Function dan ambil balasannya.
 * `history` hanya memuat pesan user/assistant — system prompt disusun di server.
 */
export async function askPinaCare(history: ChatMessage[]): Promise<AiResult> {
  try {
    const { data, error } = await supabase.functions.invoke('pina-care', {
      body: { messages: history.slice(-12) },
    });

    if (error) {
      // Edge Function mengirim pesan ramah di body saat status non-2xx;
      // ambil pesan itu bila tersedia.
      const ctx = (error as any)?.context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const body = await ctx.json();
          if (body?.error) return { success: false, error: body.error };
        } catch {
          // abaikan: jatuh ke pesan umum di bawah
        }
      }
      return { success: false, error: 'Gagal menghubungi PINA Care. Periksa koneksi internet Anda.' };
    }

    if (data?.error) return { success: false, error: data.error };
    if (!data?.content) return { success: false, error: 'Balasan kosong. Coba ulangi pertanyaan Anda.' };

    return { success: true, content: String(data.content).trim() };
  } catch {
    return { success: false, error: 'Gagal menghubungi PINA Care. Periksa koneksi internet Anda.' };
  }
}
