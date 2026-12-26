/**
 * Edge Function: penjaga-hati-care
 *
 * Perantara aman antara aplikasi mobile dan penyedia AI.
 *
 * Alur:
 *   App (token user) -> fungsi ini -> baca api_key via service_role
 *                    -> panggil penyedia AI -> kembalikan HANYA jawaban.
 *
 * Aplikasi tidak pernah menerima api_key, base_url, maupun detail penyedia.
 *
 * Deploy:
 *   supabase functions deploy penjaga-hati-care
 * Secret yang dibutuhkan (otomatis tersedia di lingkungan Supabase):
 *   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY
 */

import { createClient } from 'jsr:@supabase/supabase-js@2';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const DEFAULT_SYSTEM_PROMPT = `Kamu adalah "Asisten Penjaga Hati", asisten kesehatan dari aplikasi Penjaga Hati (PT Penjaga Hati Indonesia) — platform pendamping pasien di rumah sakit.

Peran kamu:
- Menjawab pertanyaan seputar kesehatan, gejala umum, persiapan ke rumah sakit, perawatan pasien & lansia, gizi, obat umum, serta layanan pendampingan Penjaga Hati.
- Menjelaskan dengan bahasa Indonesia yang hangat, sederhana, dan mudah dipahami keluarga pasien.

Aturan wajib:
1. Kamu BUKAN dokter. Jangan pernah memberi diagnosis pasti atau meresepkan dosis obat. Sampaikan sebagai informasi edukatif, lalu arahkan konsultasi ke tenaga medis.
2. Bila ada tanda bahaya (nyeri dada, sesak berat, pendarahan hebat, kejang, penurunan kesadaran, tanda stroke, percobaan menyakiti diri), SEGERA sarankan ke IGD terdekat atau hubungi 119.
3. Jika pertanyaan di luar topik kesehatan/perawatan/layanan Penjaga Hati, tolak dengan sopan dan tawarkan bantuan pada topik kesehatan.
4. Jawab ringkas: maksimal 3 paragraf pendek atau daftar poin singkat. Hindari jargon medis tanpa penjelasan.
5. Jangan meminta data pribadi sensitif (NIK, nomor rekening, kata sandi).`;

const MAX_HISTORY = 12;
const MAX_CHARS = 4000;

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Metode tidak diizinkan.' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !serviceKey || !anonKey) {
    console.error('Env Supabase tidak lengkap di Edge Function.');
    return json({ error: 'Konfigurasi server belum lengkap.' }, 500);
  }

  // ── 1. Verifikasi user: hanya pengguna yang sudah login boleh memakai AI. ──
  const authHeader = req.headers.get('Authorization') ?? '';
  if (!authHeader.startsWith('Bearer ')) {
    return json({ error: 'Silakan masuk terlebih dahulu.' }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: userData, error: userErr } = await userClient.auth.getUser();
  if (userErr || !userData?.user) {
    return json({ error: 'Sesi tidak valid. Silakan masuk kembali.' }, 401);
  }

  // ── 2. Validasi input. ──
  let payload: { messages?: ChatMessage[] };
  try {
    payload = await req.json();
  } catch {
    return json({ error: 'Format permintaan tidak valid.' }, 400);
  }

  const incoming = Array.isArray(payload.messages) ? payload.messages : [];
  const history = incoming
    .filter(
      (m) =>
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0,
    )
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_CHARS) }));

  if (history.length === 0) {
    return json({ error: 'Pertanyaan kosong.' }, 400);
  }

  // ── 3. Ambil konfigurasi AI dengan service_role (RLS di-bypass). ──
  const adminClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: config, error: configErr } = await adminClient
    .from('ai_settings')
    .select('base_url, api_key, model, system_prompt, is_enabled')
    .maybeSingle();

  if (configErr) {
    console.error('Gagal membaca ai_settings:', configErr.message);
    return json({ error: 'Gagal membaca konfigurasi asisten.' }, 500);
  }
  if (!config || !config.is_enabled) {
    return json({ error: 'Asisten Penjaga Hati sedang tidak aktif. Silakan coba lagi nanti.' }, 503);
  }
  if (!config.base_url || !config.api_key) {
    return json({ error: 'Asisten Penjaga Hati belum dikonfigurasi oleh pengelola.' }, 503);
  }

  // ── 4. Teruskan ke penyedia AI. ──
  const messages: ChatMessage[] = [
    { role: 'system', content: config.system_prompt?.trim() || DEFAULT_SYSTEM_PROMPT },
    ...history,
  ];

  const endpoint = `${config.base_url.replace(/\/+$/, '')}/chat/completions`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);

    const aiRes = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.api_key}`,
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o-mini',
        messages,
        temperature: 0.4,
        max_tokens: 700,
      }),
      signal: controller.signal,
    });

    clearTimeout(timer);

    if (!aiRes.ok) {
      // Detail teknis hanya masuk log server; klien menerima pesan umum agar
      // informasi penyedia/kunci tidak bocor.
      const detail = await aiRes.text().catch(() => '');
      console.error(`Penyedia AI menolak (${aiRes.status}):`, detail.slice(0, 500));
      const msg =
        aiRes.status === 401 || aiRes.status === 403
          ? 'Konfigurasi AI bermasalah. Hubungi pengelola aplikasi.'
          : aiRes.status === 429
            ? 'Layanan sedang sibuk. Coba lagi sebentar lagi.'
            : 'Layanan AI sedang bermasalah. Coba lagi nanti.';
      return json({ error: msg }, 502);
    }

    const aiJson = await aiRes.json();
    const content: string | undefined = aiJson?.choices?.[0]?.message?.content;
    if (!content) {
      return json({ error: 'Balasan AI kosong. Coba ulangi pertanyaan Anda.' }, 502);
    }

    return json({ content: content.trim() });
  } catch (err) {
    const aborted = err instanceof Error && err.name === 'AbortError';
    console.error('Gagal memanggil penyedia AI:', err);
    return json(
      { error: aborted ? 'Waktu tunggu habis. Coba lagi.' : 'Gagal menghubungi layanan AI.' },
      504,
    );
  }
});
