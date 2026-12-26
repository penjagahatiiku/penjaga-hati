-- Assertion PR-07, jalankan di staging sesudah migrasi.
DO $$
BEGIN
  IF (SELECT count(*) FROM public.service_packages WHERE is_active) <> 5 THEN
    RAISE EXCEPTION 'Paket aktif harus tepat lima tangga harga';
  END IF;
  IF EXISTS (SELECT 1 FROM public.service_packages WHERE is_active AND (customer_price IS NULL OR customer_price <= 0)) THEN
    RAISE EXCEPTION 'Paket aktif tanpa customer_price';
  END IF;
  IF (SELECT customer_price FROM public.service_packages WHERE is_active AND duration_hours = 8) <> 119000 THEN
    RAISE EXCEPTION 'Harga 8 jam harus 119000';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class WHERE relname = 'order_segments' AND relrowsecurity) THEN
    RAISE EXCEPTION 'RLS order_segments belum aktif';
  END IF;
  IF has_table_privilege('anon', 'public.order_segments', 'SELECT') THEN
    RAISE EXCEPTION 'Anon tidak boleh membaca order_segments';
  END IF;
END $$;
