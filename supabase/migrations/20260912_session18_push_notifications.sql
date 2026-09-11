-- Session 18: Push notification status pesanan (fitur 12-09).
--
-- Alur: orders.status berubah (dari jalur mana pun: web action, mobile,
-- webhook, cron) -> trigger menulis pesan ke push_outbox -> edge function
-- `send-push` di-bangunkan via pg_net -> kirim ke Expo Push API.
--
-- Kenapa outbox? Trigger harus cepat & tidak boleh gagal kalau Expo sedang
-- down; pesan tertahan (status 'pending') dan di-drain batch berikutnya.
-- Edge function hanya boleh dipanggil jalur server/service_role — RLS di
-- push_tokens & push_outbox tidak memberi akses baca lintas user ke anon.
--
-- SETUP setelah deploy (jalankan sekali di SQL editor):
--   ALTER DATABASE postgres SET pjh.push_function_url    = 'https://<ref>.supabase.co/functions/v1/send-push';
--   ALTER DATABASE postgres SET pjh.push_internal_secret = '<string acak panjang>';
--   -- dan secret yang sama untuk fungsi: supabase secrets set PUSH_INTERNAL_SECRET='<string acak>'

CREATE EXTENSION IF NOT EXISTS pg_net;

-- ─── 1. push_tokens ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.push_tokens (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token      text NOT NULL UNIQUE,
  platform   text,                       -- 'ios' | 'android'
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_tokens_user ON public.push_tokens (user_id);

ALTER TABLE public.push_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_tokens FROM anon;

-- Klien yang login hanya boleh mengelola token miliknya sendiri.
CREATE POLICY "push_tokens_select_own" ON public.push_tokens
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "push_tokens_insert_own" ON public.push_tokens
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "push_tokens_update_own" ON public.push_tokens
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "push_tokens_delete_own" ON public.push_tokens
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

COMMENT ON TABLE public.push_tokens IS
  'Expo push token per perangkat. Akses klien: baris miliknya sendiri.';

-- ─── 2. push_outbox ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.push_outbox (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title      text NOT NULL,
  body       text NOT NULL,
  data       jsonb NOT NULL DEFAULT '{}'::jsonb,
  status     text NOT NULL DEFAULT 'pending',   -- pending|sending|sent|failed
  attempts   integer NOT NULL DEFAULT 0,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_push_outbox_pending
  ON public.push_outbox (status, created_at) WHERE status = 'pending';

ALTER TABLE public.push_outbox ENABLE ROW LEVEL SECURITY;
-- SENGAJA tanpa policy: hanya service_role (edge function) yang menyentuh.
REVOKE ALL ON public.push_outbox FROM anon, authenticated;

COMMENT ON TABLE public.push_outbox IS
  'Antrian notifikasi. Klien tidak boleh membaca/menulis (tanpa policy).';

-- ─── 3. pesan per status ─────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.order_status_notification_texts(
  p_new     text,
  p_old     text,
  p_number  text
)
RETURNS TABLE (recipient_role text, title text, body text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT 'patient'::text, t.title, t.body FROM (VALUES
    ('waiting_mitra',     'Mencari mitra pendamping', 'Pesanan ' || p_number || ' sedang kami carikan mitra.'),
    ('accepted_by_mitra', 'Mitra menerima pesanan',    'Pesanan ' || p_number || ' telah diterima mitra. Tunggu kedatangan mitra ya.'),
    ('accepted',          'Mitra menerima pesanan',    'Pesanan ' || p_number || ' telah diterima mitra. Tunggu kedatangan mitra ya.'),
    ('in_transit',        'Mitra dalam perjalanan',    'Mitra menuju lokasi Anda untuk pesanan ' || p_number || '.'),
    ('arrived',           'Mitra tiba di lokasi',     'Mitra sudah tiba di lokasi untuk pesanan ' || p_number || '.'),
    ('in_progress',       'Layanan dimulai',          'Pendampingan pesanan ' || p_number || ' sedang berlangsung.'),
    ('service_done',      'Layanan selesai',          'Pesanan ' || p_number || ' selesai. Silakan beri penilaian Anda.'),
    ('completed',         'Pesanan selesai',          'Pesanan ' || p_number || ' telah selesai. Terima kasih telah mempercayai kami.'),
    ('cancelled',         'Pesanan dibatalkan',       'Pesanan ' || p_number || ' dibatalkan. Hubungi admin bila ada pertanyaan.'),
    ('rejected',          'Pesanan ditolak',          'Pesanan ' || p_number || ' tidak dapat kami penuhi. Tim kami siap membantu.'),
    ('verifying_payment', 'Pembayaran diverifikasi',  'Pembayaran pesanan ' || p_number || ' sedang diverifikasi tim kami.')
  ) AS t(status, title, body)
  WHERE t.status = p_new

  UNION ALL

  SELECT 'mitra'::text, t.title, t.body FROM (VALUES
    ('waiting_mitra',   'Pesanan baru menanti',      'Ada pesanan ' || p_number || ' yang menunggu mitra.'),
    ('pending_payment', 'Pembayaran menunggu',       'Pesanan ' || p_number || ' menunggu pembayaran diverifikasi.'),
    ('in_transit',      'Menuju lokasi',             'Pesanan ' || p_number || ': Anda ditandai dalam perjalanan.'),
    ('arrived',         'Tiba di lokasi',            'Pesanan ' || p_number || ': jangan lupa absen kedatangan.'),
    ('in_progress',     'Layanan berjalan',          'Pesanan ' || p_number || ' sedang berlangsung.'),
    ('service_done',    'Layanan ditandai selesai',  'Pesanan ' || p_number || ' menunggu konfirmasi keluarga/admin.'),
    ('completed',       'Pesanan selesai',           'Pesanan ' || p_number || ' selesai. Saldo Anda diperbarui.'),
    ('cancelled',       'Pesanan dibatalkan',        'Pesanan ' || p_number || ' dibatalkan.'),
    ('rejected',        'Pesanan ditolak',           'Pesanan ' || p_number || ' ditolak sebelum dimulai.')
  ) AS t(status, title, body)
  WHERE t.status = p_new;
$$;

-- ─── 4. trigger pada orders ──────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.enqueue_order_notifications()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_number     text;
  v_mitra_user uuid;
  v_row        record;
  v_enqueued   integer := 0;
  v_url        text;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  v_number := COALESCE(NEW.order_number, 'PGH');

  SELECT m.user_id INTO v_mitra_user
  FROM public.mitras m
  WHERE m.id = NEW.mitra_id;

  FOR v_row IN
    SELECT * FROM public.order_status_notification_texts(NEW.status::text, OLD.status::text, v_number)
  LOOP
    IF v_row.recipient_role = 'patient' AND NEW.user_id IS NOT NULL THEN
      INSERT INTO public.push_outbox (user_id, title, body, data)
      VALUES (
        NEW.user_id, v_row.title, v_row.body,
        jsonb_build_object('order_id', NEW.id, 'status', NEW.status, 'recipient', 'patient')
      );
      v_enqueued := v_enqueued + 1;
    ELSIF v_row.recipient_role = 'mitra' AND v_mitra_user IS NOT NULL THEN
      INSERT INTO public.push_outbox (user_id, title, body, data)
      VALUES (
        v_mitra_user, v_row.title, v_row.body,
        jsonb_build_object('order_id', NEW.id, 'status', NEW.status, 'recipient', 'mitra')
      );
      v_enqueued := v_enqueued + 1;
    END IF;
  END LOOP;

  IF v_enqueued > 0 THEN
    -- URL function bisa dioverride per environment:
    --   ALTER DATABASE postgres SET pjh.push_function_url = 'https://...'
    v_url := coalesce(
      nullif(current_setting('pjh.push_function_url', true), ''),
      'https://ycywlgkzxbfplnceqqxr.supabase.co/functions/v1/send-push'
    );
    -- Fire-and-forget; kegagalan HTTP tidak memblokir UPDATE orders.
    -- NB: signature pg_net = (url, headers, params, body, timeout, content_type).
    PERFORM net.http_post(
      url     := v_url,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-pjh-secret', coalesce(nullif(current_setting('pjh.push_internal_secret', true), ''), '')
      ),
      body    := '{"trigger":"order_status"}'
    );
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_push_notifications ON public.orders;
CREATE TRIGGER trg_orders_push_notifications
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.enqueue_order_notifications();

-- ─── 5. klaim atomik untuk edge function ─────────────────────────────────────
-- Panggilan send-push paralel (trigger beruntun, cold-start ganda) tidak boleh
-- mengirim pesan yang sama dua kali: SKIP LOCKED memisahkan klaim tiap worker.
CREATE OR REPLACE FUNCTION public.claim_push_batch(p_limit integer DEFAULT 50)
RETURNS SETOF public.push_outbox
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.push_outbox o
  SET status = 'sending', updated_at = now()
  WHERE o.id IN (
    SELECT id FROM public.push_outbox
    WHERE (
             (status = 'pending' AND attempts < 5)
          OR (status = 'failed'  AND attempts < 5)          -- retry
          OR (status = 'sending' AND updated_at < now() - interval '5 minutes') -- crash recovery
        )
    ORDER BY created_at
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  RETURNING o.*;
$$;

REVOKE ALL ON FUNCTION public.claim_push_batch(integer) FROM PUBLIC, anon, authenticated;

-- Naikkan counter retry untuk batch yang gagal kirim.
CREATE OR REPLACE FUNCTION public.bump_push_attempts(p_ids bigint[])
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.push_outbox
  SET attempts = attempts + 1, updated_at = now()
  WHERE id = ANY (p_ids);
$$;

REVOKE ALL ON FUNCTION public.bump_push_attempts(bigint[]) FROM PUBLIC, anon, authenticated;


