-- Migration: penyimpanan konfigurasi AI "PINA Care".
--
-- KEAMANAN — inti dari desain ini:
-- Tabel ini menyimpan API key penyedia AI. Kunci TIDAK BOLEH pernah sampai ke
-- aplikasi mobile maupun browser. Karena itu tabel ini SENGAJA TIDAK diberi
-- policy apa pun: dengan RLS aktif dan nol policy, tidak ada satu pun role
-- `anon`/`authenticated` yang bisa SELECT/INSERT/UPDATE/DELETE di sini.
--
-- Satu-satunya jalur akses:
--   1. Server Action dashboard owner (memakai service_role, RLS di-bypass)
--      -> untuk menyimpan/melihat status konfigurasi.
--   2. Edge Function `pina-care` (memakai service_role)
--      -> untuk membaca kunci saat memanggil penyedia AI.
--
-- Catatan: RLS di PostgreSQL tidak bisa membatasi per-kolom. Itulah sebabnya
-- kunci disimpan di tabel terpisah, BUKAN di `system_settings` yang kolomnya
-- perlu dibaca aplikasi (mis. nomor WhatsApp, persentase refund).

CREATE TABLE IF NOT EXISTS public.ai_settings (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Hanya satu baris konfigurasi aktif; dikunci lewat unique constraint.
  singleton     boolean NOT NULL DEFAULT true,
  provider_name text,                       -- label bebas, mis. "OpenAI", "AI Internal"
  base_url      text NOT NULL,              -- mis. https://api.openai.com/v1
  api_key       text NOT NULL,              -- RAHASIA: tidak pernah dikirim ke klien
  model         text NOT NULL DEFAULT 'gpt-4o-mini',
  system_prompt text,                       -- kosong = pakai prompt bawaan Edge Function
  is_enabled    boolean NOT NULL DEFAULT true,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    uuid REFERENCES public.users(id),
  CONSTRAINT ai_settings_singleton_unique UNIQUE (singleton)
);

COMMENT ON TABLE public.ai_settings IS
  'Konfigurasi asisten AI PINA Care. Berisi rahasia — akses hanya via service_role (Server Action owner & Edge Function).';
COMMENT ON COLUMN public.ai_settings.api_key IS
  'RAHASIA. Jangan pernah dikembalikan ke klien; tampilkan bertopeng saja di dashboard.';

-- RLS aktif TANPA policy => menutup akses total bagi anon & authenticated.
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;

-- Tegaskan: cabut hak apa pun yang mungkin terwarisi dari grant default.
REVOKE ALL ON public.ai_settings FROM anon, authenticated;
