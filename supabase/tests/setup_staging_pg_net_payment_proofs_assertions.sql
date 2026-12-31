-- Assertion setup staging: jalankan sesudah migrasi
-- 20261231010000_setup_staging_pg_net_payment_proofs.sql
-- di staging/disposable. Read-only; gagal bila pg_net atau bucket
-- payment_proofs belum sesuai setup manual 31 Des 2026.
DO $$
DECLARE
  v_public boolean;
  v_limit bigint;
  v_mime text[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
    RAISE EXCEPTION 'SETUP STAGING GAGAL: extension pg_net tidak ada';
  END IF;

  SELECT public, file_size_limit, allowed_mime_types
    INTO v_public, v_limit, v_mime
  FROM storage.buckets WHERE id = 'payment_proofs';

  IF v_public IS NULL THEN
    RAISE EXCEPTION 'SETUP STAGING GAGAL: bucket payment_proofs tidak ditemukan';
  END IF;
  IF v_public THEN
    RAISE EXCEPTION 'SETUP STAGING GAGAL: bucket payment_proofs masih publik';
  END IF;
  IF COALESCE(v_limit, 0) <> 10485760 THEN
    RAISE EXCEPTION 'SETUP STAGING GAGAL: batas ukuran payment_proofs bukan 10MB (%)', v_limit;
  END IF;
  IF v_mime IS NULL OR NOT (v_mime @> ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']) THEN
    RAISE EXCEPTION 'SETUP STAGING GAGAL: allowed_mime_types payment_proofs belum jpeg/png/webp/pdf';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Owners and staff can view payment proofs'
      AND cmd = 'SELECT'
      AND roles @> ARRAY['authenticated']::name[]
      AND qual ILIKE '%payment_proofs%'
      AND qual ILIKE '%keuangan%'
  ) THEN
    RAISE EXCEPTION 'SETUP STAGING GAGAL: policy SELECT pemilik/staf payment_proofs hilang atau belum mencakup keuangan';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Users upload own payment proofs'
      AND cmd = 'INSERT'
      AND roles @> ARRAY['authenticated']::name[]
      AND with_check ILIKE '%payment_proofs%'
      AND with_check ILIKE '%auth.uid()%'
  ) THEN
    RAISE EXCEPTION 'SETUP STAGING GAGAL: policy INSERT path sendiri payment_proofs hilang';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND cmd = 'SELECT'
      AND (roles @> ARRAY['public']::name[] OR roles @> ARRAY['anon']::name[])
      AND qual ILIKE '%payment_proofs%'
  ) THEN
    RAISE EXCEPTION 'SETUP STAGING GAGAL: masih ada policy SELECT storage terbuka untuk publik pada payment_proofs';
  END IF;

  RAISE NOTICE 'SETUP STAGING OK: pg_net ada, bucket payment_proofs privat 10MB, policy pemilik/staf dan unggah sendiri terpasang';
END;
$$;
