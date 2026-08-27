'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/utils/supabase/admin'
import { createClient } from '@/utils/supabase/server'

/**
 * KEAMANAN — prinsip file ini:
 * `ai_settings.api_key` adalah rahasia. Fungsi di sini BOLEH menulis kunci,
 * tetapi TIDAK PERNAH mengembalikan nilainya ke browser. Yang dikirim ke klien
 * hanya metadata + kunci bertopeng (mis. `sk-…4f9a`).
 */

/** Pastikan sesi aktif benar-benar milik owner. Jangan percaya id dari klien. */
async function requireOwner(): Promise<{ ownerId: string } | { error: string }> {
  const supabase = await createClient()
  const { data: { user }, error: userError } = await supabase.auth.getUser()
  if (userError || !user) return { error: 'Silakan login kembali.' }

  const adminClient = createAdminClient()
  const { data: profile } = await adminClient
    .from('users')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'owner') return { error: 'Unauthorized' }
  return { ownerId: user.id }
}

/** Tampilkan kunci sebagai `sk-…4f9a` — cukup untuk verifikasi, aman dilihat. */
function maskKey(key: string): string {
  if (!key) return ''
  if (key.length <= 10) return '••••••'
  return `${key.slice(0, 3)}…${key.slice(-4)}`
}

export interface AiSettingsView {
  configured: boolean
  providerName: string
  baseUrl: string
  model: string
  systemPrompt: string
  isEnabled: boolean
  maskedKey: string
  updatedAt: string | null
}

/** Ambil konfigurasi untuk ditampilkan di dashboard (tanpa kunci asli). */
export async function getAiSettingsAction(): Promise<
  { success: true; data: AiSettingsView } | { success: false; error: string }
> {
  const auth = await requireOwner()
  if ('error' in auth) return { success: false, error: auth.error }

  const adminClient = createAdminClient()
  const { data, error } = await adminClient
    .from('ai_settings')
    .select('provider_name, base_url, api_key, model, system_prompt, is_enabled, updated_at')
    .maybeSingle()

  if (error) {
    // Tabel belum dimigrasi.
    if (error.code === '42P01') {
      return { success: false, error: 'Tabel ai_settings belum ada. Jalankan migration terlebih dahulu.' }
    }
    return { success: false, error: error.message }
  }

  if (!data) {
    return {
      success: true,
      data: {
        configured: false,
        providerName: '',
        baseUrl: '',
        model: 'gpt-4o-mini',
        systemPrompt: '',
        isEnabled: true,
        maskedKey: '',
        updatedAt: null,
      },
    }
  }

  return {
    success: true,
    data: {
      configured: Boolean(data.api_key),
      providerName: data.provider_name ?? '',
      baseUrl: data.base_url ?? '',
      model: data.model ?? 'gpt-4o-mini',
      systemPrompt: data.system_prompt ?? '',
      isEnabled: Boolean(data.is_enabled),
      maskedKey: maskKey(data.api_key ?? ''),
      updatedAt: data.updated_at ?? null,
    },
  }
}

export interface SaveAiSettingsInput {
  providerName: string
  baseUrl: string
  /** Kosongkan bila tidak ingin mengubah kunci yang sudah tersimpan. */
  apiKey: string
  model: string
  systemPrompt: string
  isEnabled: boolean
}

/** Simpan konfigurasi. Kunci hanya ditimpa bila `apiKey` diisi. */
export async function saveAiSettingsAction(input: SaveAiSettingsInput) {
  const auth = await requireOwner()
  if ('error' in auth) return { success: false, error: auth.error }

  const baseUrl = input.baseUrl.trim().replace(/\/+$/, '')
  const apiKey = input.apiKey.trim()
  const model = input.model.trim() || 'gpt-4o-mini'

  if (!baseUrl) return { success: false, error: 'Base URL wajib diisi.' }
  if (!/^https:\/\//i.test(baseUrl)) {
    return { success: false, error: 'Base URL harus memakai HTTPS.' }
  }

  const adminClient = createAdminClient()
  const { data: existing } = await adminClient
    .from('ai_settings')
    .select('id, api_key')
    .maybeSingle()

  if (!existing && !apiKey) {
    return { success: false, error: 'API key wajib diisi saat menyimpan konfigurasi pertama kali.' }
  }

  const payload: Record<string, unknown> = {
    singleton: true,
    provider_name: input.providerName.trim() || null,
    base_url: baseUrl,
    model,
    system_prompt: input.systemPrompt.trim() || null,
    is_enabled: input.isEnabled,
    updated_at: new Date().toISOString(),
    updated_by: auth.ownerId,
  }
  // Biarkan kunci lama utuh bila kolom dikosongkan.
  if (apiKey) payload.api_key = apiKey

  const { error } = existing
    ? await adminClient.from('ai_settings').update(payload).eq('id', existing.id)
    : await adminClient.from('ai_settings').insert(payload)

  if (error) return { success: false, error: error.message }

  revalidatePath('/owner/pengaturan-ai')
  return { success: true, message: 'Konfigurasi PINA Care tersimpan.' }
}

/**
 * Uji koneksi ke penyedia AI memakai kunci tersimpan.
 * Dijalankan sepenuhnya di server; kunci tidak pernah keluar.
 */
export async function testAiConnectionAction() {
  const auth = await requireOwner()
  if ('error' in auth) return { success: false, error: auth.error }

  const adminClient = createAdminClient()
  const { data: config } = await adminClient
    .from('ai_settings')
    .select('base_url, api_key, model')
    .maybeSingle()

  if (!config?.base_url || !config?.api_key) {
    return { success: false, error: 'Konfigurasi belum lengkap.' }
  }

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 30_000)

    const res = await fetch(`${config.base_url.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.api_key}`,
      },
      body: JSON.stringify({
        model: config.model || 'gpt-4o-mini',
        messages: [{ role: 'user', content: 'Balas dengan satu kata: OK' }],
        max_tokens: 10,
      }),
      signal: controller.signal,
    })

    clearTimeout(timer)

    if (!res.ok) {
      const map: Record<number, string> = {
        401: 'API key ditolak (401). Periksa kembali kunci Anda.',
        403: 'Akses ditolak (403). Model mungkin tidak tersedia untuk kunci ini.',
        404: 'Endpoint atau model tidak ditemukan (404). Periksa Base URL dan nama model.',
        429: 'Kuota/rate limit penyedia terlampaui (429).',
      }
      return { success: false, error: map[res.status] || `Penyedia menolak permintaan (${res.status}).` }
    }

    const json = await res.json()
    const reply = json?.choices?.[0]?.message?.content
    if (!reply) return { success: false, error: 'Terhubung, tetapi balasan kosong. Periksa nama model.' }

    return { success: true, message: `Koneksi berhasil. Balasan model: "${String(reply).trim().slice(0, 60)}"` }
  } catch (err: unknown) {
    const aborted = err instanceof Error && err.name === 'AbortError'
    console.error('Tes koneksi AI gagal:', err)
    return {
      success: false,
      error: aborted ? 'Waktu tunggu habis (30s).' : 'Gagal menghubungi penyedia. Periksa Base URL.',
    }
  }
}
