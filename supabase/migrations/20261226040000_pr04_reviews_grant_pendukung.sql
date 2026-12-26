-- PR-04 Fase 0: saring reviews publik dan persempit grant tabel pendukung.
-- Bukti live 26 Des 2026: policy "Anyone can read reviews" USING (true)
-- membaca ulasan hidden semua kolom; grant tulis anon/authenticated lebar di
-- attendances, order_photos, order_timeline, reviews, user_favorites,
-- user_preferences, mitra_withdrawals, order_disputes, admin_activity_log.
--
-- Pemetaan pemakai klien (web + mobile, 26 Des 2026):
--   attendances        : tulis/baca server service_role saja.
--   order_photos       : mobile SELECT baris foto pesanan sendiri; tulis server.
--   order_timeline     : mobile SELECT + INSERT (batal/ulasan); web server.
--   reviews            : mobile SELECT testimoni + INSERT ulasan sendiri;
--                        admin web SELECT semua status dari klien login.
--   user_favorites     : customer SELECT/INSERT/UPDATE/DELETE milik sendiri.
--   user_preferences   : customer SELECT + upsert (INSERT/UPDATE) sendiri.
--   mitra_withdrawals  : SELECT mitra sendiri + hitungan badge owner;
--                        tulis server/RPC saja.
--   order_disputes     : server service_role saja, tanpa policy klien.
--   admin_activity_log : server service_role saja, tanpa policy klien.
-- Jalur service_role tidak terpengaruh REVOKE ini.

-- 1) Cabut semua grant publik/anon/authenticated pada tabel pendukung,
--    lalu beri kembali hak minimal authenticated di bawah.
REVOKE ALL ON public.attendances        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.order_photos       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.order_timeline     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.reviews            FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.user_favorites     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.user_preferences   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.mitra_withdrawals  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.order_disputes     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.admin_activity_log FROM PUBLIC, anon, authenticated;

GRANT SELECT                 ON public.attendances       TO authenticated;
GRANT SELECT                 ON public.order_photos      TO authenticated;
GRANT SELECT, INSERT         ON public.order_timeline    TO authenticated;
GRANT SELECT, INSERT         ON public.reviews           TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_favorites   TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.user_preferences  TO authenticated;
GRANT SELECT                 ON public.mitra_withdrawals TO authenticated;
-- order_disputes dan admin_activity_log: tanpa grant klien sama sekali.
GRANT ALL ON public.attendances, public.order_photos, public.order_timeline,
  public.reviews, public.user_favorites, public.user_preferences,
  public.mitra_withdrawals, public.order_disputes, public.admin_activity_log
  TO service_role;

-- 2) Reviews: policy publik terbuka diganti policy login tersaring.
--    Anon tidak membaca tabel reviews lagi; testimoni publik lewat RPC
--    get_public_reviews kolom aman di bawah.
DROP POLICY IF EXISTS "Anyone can read reviews" ON public.reviews;
DROP POLICY IF EXISTS "Reviews visible to parties and staff" ON public.reviews;
CREATE POLICY "Reviews visible to parties and staff" ON public.reviews
  FOR SELECT TO authenticated
  USING (
    COALESCE(status, 'published') = 'published'
    OR user_id = auth.uid()
    OR mitra_id = (SELECT id FROM public.mitras WHERE user_id = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role IN ('admin', 'owner')
    )
  );
-- Policy INSERT "Users write own review" (auth.uid() = user_id) tetap berlaku.

-- 3) RPC testimoni publik: hanya ulasan published dari customer, kolom aman,
--    nama tampil hanya nama depan. SECURITY DEFINER dengan search_path tetap.
CREATE OR REPLACE FUNCTION public.get_public_reviews(p_limit integer DEFAULT 6)
RETURNS TABLE (
  rating integer,
  comment text,
  created_at timestamptz,
  reviewer_name text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    r.rating,
    r.comment,
    r.created_at,
    COALESCE(split_part(u.full_name, ' ', 1), 'Keluarga Pasien')
  FROM public.reviews r
  LEFT JOIN public.users u ON u.id = r.user_id
  WHERE COALESCE(r.status, 'published') = 'published'
    AND r.reviewer_role = 'user'
    AND r.comment IS NOT NULL
    AND btrim(r.comment) <> ''
  ORDER BY r.created_at DESC
  LIMIT LEAST(GREATEST(COALESCE(p_limit, 6), 1), 20);
$$;
REVOKE ALL ON FUNCTION public.get_public_reviews(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_reviews(integer)
  TO anon, authenticated, service_role;

-- 4) Badge owner menghitung penarikan pending dari klien login; policy lama
--    hanya mitra sendiri dan admin. Tambah SELECT staf agar angka benar
--    tanpa membuka tulis klien.
DROP POLICY IF EXISTS "Staff can view withdrawals" ON public.mitra_withdrawals;
CREATE POLICY "Staff can view withdrawals" ON public.mitra_withdrawals
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role IN ('admin', 'owner', 'keuangan')
    )
  );
