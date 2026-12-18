-- Agregasi dashboard admin: satu panggilan, tanpa tarik semua baris payments.
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_stats()
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'totalRevenue', COALESCE((SELECT SUM(amount) FROM public.payments WHERE status = 'verified'), 0),
    'newOrders', (SELECT COUNT(*) FROM public.orders WHERE status IN ('pending_payment', 'waiting_mitra')),
    'activeMitras', (SELECT COUNT(*) FROM public.users WHERE role = 'mitra'),
    'pendingVerification', (SELECT COUNT(*) FROM public.payments WHERE status = 'pending')
  );
$$;

REVOKE ALL ON FUNCTION public.get_admin_dashboard_stats() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_stats() TO service_role;
