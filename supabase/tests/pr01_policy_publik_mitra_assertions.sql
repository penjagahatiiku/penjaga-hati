-- Assertion PR-01: jalankan sesudah migrasi
-- 20261226010000_pr01_tutup_policy_publik_mitra.sql
-- di database staging/disposable. Semua pemeriksaan read-only;
-- file ini gagal (RAISE EXCEPTION) bila kebocoran masih ada.
DO $$
DECLARE
  v_result text;
  v_sensitive text;
BEGIN
  -- 1) Anon tidak punya hak SELECT tabel mitras.
  IF has_table_privilege('anon', 'public.mitras', 'SELECT') THEN
    RAISE EXCEPTION 'PR-01 GAGAL: anon masih punya SELECT pada public.mitras';
  END IF;

  -- 2) Policy publik "Public can view mitras" sudah hilang.
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'mitras'
      AND policyname = 'Public can view mitras'
  ) THEN
    RAISE EXCEPTION 'PR-01 GAGAL: policy Public can view mitras masih ada';
  END IF;

  -- 3) Tidak ada policy SELECT mitras yang terbuka untuk public/anon
  --    dengan qual true (pengganti policy lama dengan nama lain).
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'mitras'
      AND cmd = 'SELECT'
      AND (roles @> ARRAY['public']::name[] OR roles @> ARRAY['anon']::name[])
      AND qual = 'true'
  ) THEN
    RAISE EXCEPTION 'PR-01 GAGAL: masih ada policy SELECT mitras terbuka untuk publik';
  END IF;

  -- 4) RLS mitras aktif dan policy baris sendiri mitra login tetap ada.
  IF NOT EXISTS (
    SELECT 1 FROM pg_class
    WHERE oid = 'public.mitras'::regclass AND relrowsecurity
  ) THEN
    RAISE EXCEPTION 'PR-01 GAGAL: RLS public.mitras tidak aktif';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'mitras'
      AND policyname = 'pentest_mitras_owner_select'
      AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'PR-01 GAGAL: policy baca baris sendiri mitra hilang';
  END IF;

  -- 5) RPC direktori bisa dijalankan anon (direktori publik tetap hidup)
  --    tetapi hasil kembalinya tidak memuat kolom sensitif.
  IF NOT has_function_privilege('anon', 'public.get_available_mitras()', 'EXECUTE') THEN
    RAISE EXCEPTION 'PR-01 GAGAL: anon tidak bisa menjalankan get_available_mitras, direktori publik mati';
  END IF;

  SELECT pg_get_function_result(p.oid) INTO v_result
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'get_available_mitras';

  IF v_result IS NULL THEN
    RAISE EXCEPTION 'PR-01 GAGAL: fungsi get_available_mitras tidak ditemukan';
  END IF;

  FOREACH v_sensitive IN ARRAY ARRAY[
    'user_id', 'phone', 'whatsapp', 'email',
    'bank_name', 'bank_account_number', 'bank_account_name',
    'latitude', 'longitude', 'location_updated_at', 'balance'
  ] LOOP
    IF position(v_sensitive IN lower(v_result)) > 0 THEN
      RAISE EXCEPTION 'PR-01 GAGAL: get_available_mitras mengekspos kolom sensitif %', v_sensitive;
    END IF;
  END LOOP;

  RAISE NOTICE 'PR-01 OK: anon tertutup dari mitras, direktori RPC aman';
END;
$$;
