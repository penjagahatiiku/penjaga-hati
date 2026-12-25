-- Assertion PR-03: jalankan sesudah migrasi
-- 20261226030000_pr03_bucket_order_photos_privat.sql
-- di staging/disposable. Read-only; gagal bila bucket masih terbuka.
DO $$
DECLARE
  v_public boolean;
  v_limit bigint;
  v_mime text[];
BEGIN
  SELECT public, file_size_limit, allowed_mime_types
    INTO v_public, v_limit, v_mime
  FROM storage.buckets WHERE id = 'order_photos';

  IF v_public IS NULL THEN
    RAISE EXCEPTION 'PR-03 GAGAL: bucket order_photos tidak ditemukan';
  END IF;
  IF v_public THEN
    RAISE EXCEPTION 'PR-03 GAGAL: bucket order_photos masih publik';
  END IF;
  IF COALESCE(v_limit, 0) <> 5242880 THEN
    RAISE EXCEPTION 'PR-03 GAGAL: batas ukuran order_photos bukan 5MB (%)', v_limit;
  END IF;
  IF v_mime IS NULL OR NOT (v_mime @> ARRAY['image/jpeg', 'image/png', 'image/webp']) THEN
    RAISE EXCEPTION 'PR-03 GAGAL: allowed_mime_types order_photos belum jpeg/png/webp';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Public_can_view_order_photos'
  ) THEN
    RAISE EXCEPTION 'PR-03 GAGAL: policy publik order_photos masih ada';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND cmd = 'SELECT'
      AND (roles @> ARRAY['public']::name[] OR roles @> ARRAY['anon']::name[])
      AND qual ILIKE '%order_photos%'
  ) THEN
    RAISE EXCEPTION 'PR-03 GAGAL: masih ada policy SELECT storage terbuka untuk publik pada order_photos';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'Order parties can view order photos'
      AND cmd = 'SELECT'
  ) THEN
    RAISE EXCEPTION 'PR-03 GAGAL: policy pihak pesanan order_photos hilang, foto tidak bisa dibuka pihak berhak';
  END IF;

  RAISE NOTICE 'PR-03 OK: bucket order_photos privat, baca hanya pihak pesanan dan staf';
END;
$$;
