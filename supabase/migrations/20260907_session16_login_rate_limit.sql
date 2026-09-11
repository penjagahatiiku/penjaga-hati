-- Migration: rate limiting login berbasis DB (M2).
--
-- Tanpa dependency eksternal (Upstash dkk) — cukup Postgres.
-- Tabel SENGAJA tanpa policy: akses hanya via service_role (Server Action login
-- memakai admin client). RPC SECURITY DEFINER supaya bisa dicatat/dibaca
-- dari jalur server saja.

CREATE TABLE IF NOT EXISTS public.login_attempts (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email        text NOT NULL,
  success      boolean NOT NULL,
  ip           text,  
  attempted_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_login_attempts_email_time
  ON public.login_attempts (email, attempted_at DESC);

ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.login_attempts FROM anon, authenticated;

COMMENT ON TABLE public.login_attempts IS
  'Jejak percobaan login untuk rate limiting. Akses hanya via service_role.';

-- Hitung kegagalan login dalam window (default 15 menit) untuk satu email.
CREATE OR REPLACE FUNCTION public.count_failed_login_attempts(
  p_email text,
  p_window_seconds integer DEFAULT 900
)
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::integer
  FROM public.login_attempts
  WHERE email = lower(btrim(p_email))
    AND success = false
    AND attempted_at > now() - make_interval(secs => p_window_seconds);
$$;

-- Catat percobaan login; sekaligus bersihkan baris > 2 hari (murah, ter-index).
CREATE OR REPLACE FUNCTION public.record_login_attempt(
  p_email text,
  p_success boolean,
  p_ip text DEFAULT NULL
)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO public.login_attempts (email, success, ip)
  VALUES (lower(btrim(p_email)), p_success, p_ip);

  DELETE FROM public.login_attempts
  WHERE attempted_at < now() - interval '2 days';
$$;

REVOKE ALL ON FUNCTION public.count_failed_login_attempts(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_login_attempt(text, boolean, text) FROM PUBLIC, anon, authenticated;
