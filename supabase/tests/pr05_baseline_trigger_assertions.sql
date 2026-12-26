-- Assertion PR-05: jalankan sesudah migrasi
-- 20261226050000_pr05_hapus_trigger_pembayaran.sql di staging/disposable.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_orders_payment_before_mitra' AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'PR-05 GAGAL: trigger trg_orders_payment_before_mitra masih ada';
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = 'enforce_payment_before_mitra_assignment'
  ) THEN
    RAISE EXCEPTION 'PR-05 GAGAL: fungsi enforce_payment_before_mitra_assignment masih ada';
  END IF;
  RAISE NOTICE 'PR-05 OK: trigger pembayaran terhapus, gerbang penugasan di server';
END;
$$;
