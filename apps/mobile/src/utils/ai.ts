/**
 * Klien Asisten Penjaga Hati untuk aplikasi mobile.
 *
 * KEAMANAN: aplikasi TIDAK menyimpan API key AI. Semua permintaan diteruskan ke
 * Supabase Edge Function `penjaga-hati-care`, yang menyimpan & memakai kunci di
 * sisi server. Kunci diatur oleh owner lewat dashboard web.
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

async function invokeAssistant(functionName: string, history: ChatMessage[]) {
  return supabase.functions.invoke(functionName, {
    body: { messages: history.slice(-12) },
  });
}

/**
 * Kirim riwayat percakapan ke Edge Function dan ambil balasannya.
 * `history` hanya memuat pesan user/assistant — system prompt disusun di server.
 */
export async function askPenjagaHatiAssistant(history: ChatMessage[]): Promise<AiResult> {
  try {
    let { data, error } = await invokeAssistant('penjaga-hati-care', history);

    // Kompatibilitas transisi deploy (PR-22): fungsi lama bernama
    // pina-care masih terpasang di produksi sampai pemilik men-deploy
    // penjaga-hati-care. Bila fungsi baru belum ada (404), coba nama
    // lama sekali. Hapus fallback ini sesudah deploy baru terkonfirmasi.
    const status = (error as any)?.context?.status;
    if (error && status === 404) {
      ({ data, error } = await invokeAssistant('pina-care', history));
    }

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
      return { success: false, error: 'Gagal menghubungi Asisten Penjaga Hati. Periksa koneksi internet Anda.' };
    }

    if (data?.error) return { success: false, error: data.error };
    if (!data?.content) return { success: false, error: 'Balasan kosong. Coba ulangi pertanyaan Anda.' };

    return { success: true, content: String(data.content).trim() };
  } catch {
    return { success: false, error: 'Gagal menghubungi Asisten Penjaga Hati. Periksa koneksi internet Anda.' };
  }
}
