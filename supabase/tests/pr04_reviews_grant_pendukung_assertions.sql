-- Assertion PR-04: jalankan sesudah migrasi
-- 20261226040000_pr04_reviews_grant_pendukung.sql di staging/disposable.
-- Read-only; gagal (RAISE EXCEPTION) bila grant/policy masih bocor.
DO $$
DECLARE
  v_table text;
  v_priv text;
  v_result text;
BEGIN
  -- 1) Anon tidak punya hak apa pun pada sembilan tabel pendukung.
  FOREACH v_table IN ARRAY ARRAY[
    'attendances','order_photos','order_timeline','reviews',
    'user_favorites','user_preferences','mitra_withdrawals',
    'order_disputes','admin_activity_log'
  ] LOOP
    FOREACH v_priv IN ARRAY ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE'] LOOP
      IF has_table_privilege('anon', 'public.' || v_table, v_priv) THEN
        RAISE EXCEPTION 'PR-04 GAGAL: anon masih punya % pada public.%', v_priv, v_table;
      END IF;
    END LOOP;
  END LOOP;

  -- 2) Authenticated hanya hak minimal yang dipetakan.
  IF has_table_privilege('authenticated', 'public.attendances', 'INSERT')
     OR has_table_privilege('authenticated', 'public.order_photos', 'INSERT')
     OR has_table_privilege('authenticated', 'public.order_timeline', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.order_timeline', 'DELETE')
     OR has_table_privilege('authenticated', 'public.reviews', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.reviews', 'DELETE')
     OR has_table_privilege('authenticated', 'public.user_preferences', 'DELETE')
     OR has_table_privilege('authenticated', 'public.mitra_withdrawals', 'INSERT')
     OR has_table_privilege('authenticated', 'public.mitra_withdrawals', 'UPDATE')
     OR has_table_privilege('authenticated', 'public.order_disputes', 'SELECT')
     OR has_table_privilege('authenticated', 'public.admin_activity_log', 'SELECT')
  THEN
    RAISE EXCEPTION 'PR-04 GAGAL: authenticated masih punya hak tulis/baca berlebih';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.reviews', 'SELECT')
     OR NOT has_table_privilege('authenticated', 'public.reviews', 'INSERT')
     OR NOT has_table_privilege('authenticated', 'public.user_favorites', 'DELETE')
     OR NOT has_table_privilege('authenticated', 'public.user_preferences', 'UPDATE')
     OR NOT has_table_privilege('authenticated', 'public.order_timeline', 'INSERT')
  THEN
    RAISE EXCEPTION 'PR-04 GAGAL: hak minimal authenticated hilang, fitur klien patah';
  END IF;

  -- 3) Policy reviews publik terbuka hilang; policy tersaring ada dan
  --    menyebut status published.
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'reviews'
      AND cmd = 'SELECT'
      AND (roles @> ARRAY['public']::name[] OR roles @> ARRAY['anon']::name[])
  ) THEN
    RAISE EXCEPTION 'PR-04 GAGAL: masih ada policy SELECT reviews untuk publik/anon';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'reviews'
      AND policyname = 'Reviews visible to parties and staff'
      AND qual LIKE '%published%'
  ) THEN
    RAISE EXCEPTION 'PR-04 GAGAL: policy reviews tersaring tidak ditemukan';
  END IF;

  -- 4) RPC testimoni bisa dijalankan anon, kolomnya aman, dan definisinya
  --    menyaring status published.
  IF NOT has_function_privilege('anon', 'public.get_public_reviews(integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'PR-04 GAGAL: anon tidak bisa menjalankan get_public_reviews';
  END IF;
  SELECT pg_get_function_result(p.oid) || pg_get_functiondef(p.oid) INTO v_result
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'get_public_reviews';
  IF v_result IS NULL OR position('published' IN v_result) = 0 THEN
    RAISE EXCEPTION 'PR-04 GAGAL: get_public_reviews tidak menyaring published';
  END IF;
  IF position('user_id' IN split_part(lower(v_result), 'language', 1)) > 0
     OR position('order_id' IN split_part(lower(v_result), 'language', 1)) > 0 THEN
    RAISE EXCEPTION 'PR-04 GAGAL: get_public_reviews mengekspos id sensitif';
  END IF;

  -- 5) RLS aktif di semua tabel pendukung.
  IF EXISTS (
    SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN ('attendances','order_photos','order_timeline','reviews',
        'user_favorites','user_preferences','mitra_withdrawals',
        'order_disputes','admin_activity_log')
      AND NOT c.relrowsecurity
  ) THEN
    RAISE EXCEPTION 'PR-04 GAGAL: ada tabel pendukung tanpa RLS';
  END IF;

  RAISE NOTICE 'PR-04 OK: reviews tersaring, grant pendukung minimal';
END;
$$;
