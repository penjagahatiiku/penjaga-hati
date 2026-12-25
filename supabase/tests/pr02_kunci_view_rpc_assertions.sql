-- Assertion PR-02: jalankan sesudah migrasi
-- 20261226020000_pr02_kunci_view_statistik_rpc.sql
-- di staging/disposable. Read-only; gagal bila kebocoran masih ada.
DO $$
DECLARE
  v_view text;
  v_role text;
BEGIN
  FOREACH v_view IN ARRAY ARRAY[
    'v_owner_dashboard_stats', 'v_mitra_performance',
    'v_mitra_active_orders', 'v_package_details'
  ] LOOP
    FOREACH v_role IN ARRAY ARRAY['anon', 'authenticated'] LOOP
      IF has_table_privilege(v_role, 'public.' || v_view, 'SELECT') THEN
        RAISE EXCEPTION 'PR-02 GAGAL: % masih bisa SELECT %', v_role, v_view;
      END IF;
    END LOOP;
    IF NOT has_table_privilege('service_role', 'public.' || v_view, 'SELECT') THEN
      RAISE EXCEPTION 'PR-02 GAGAL: service_role kehilangan SELECT % (dashboard server patah)', v_view;
    END IF;
  END LOOP;

  IF has_function_privilege('anon', 'public.auto_complete_expired_orders()', 'EXECUTE') THEN
    RAISE EXCEPTION 'PR-02 GAGAL: anon masih bisa menjalankan auto_complete_expired_orders';
  END IF;
  IF has_function_privilege('authenticated', 'public.auto_complete_expired_orders()', 'EXECUTE') THEN
    RAISE EXCEPTION 'PR-02 GAGAL: authenticated masih bisa menjalankan auto_complete_expired_orders';
  END IF;
  IF NOT has_function_privilege('service_role', 'public.auto_complete_expired_orders()', 'EXECUTE') THEN
    RAISE EXCEPTION 'PR-02 GAGAL: service_role kehilangan EXECUTE auto_complete_expired_orders';
  END IF;

  RAISE NOTICE 'PR-02 OK: view statistik dan RPC auto-complete terkunci';
END;
$$;
