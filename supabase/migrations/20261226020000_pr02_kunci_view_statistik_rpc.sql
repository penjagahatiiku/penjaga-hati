-- PR-02 (Fase 0): kunci view statistik dan RPC auto-complete.
--
-- Bukti live 26 Des 2026: v_owner_dashboard_stats, v_mitra_performance,
-- v_mitra_active_orders, dan v_package_details memberi grant penuh ke
-- anon dan authenticated. View Postgres berjalan dengan hak pemiliknya
-- dan melewati RLS tabel dasar, jadi omzet owner, performa mitra, dan
-- order aktif (termasuk nama pasien) terbaca publik. RPC
-- auto_complete_expired_orders (SECURITY DEFINER) bisa dieksekusi anon.
--
-- Pemeriksaan kode: tidak ada kode web/mobile yang membaca empat view
-- ini atau memanggil RPC ini dari klien (hanya definisi tipe hasil
-- generate). Dashboard owner membaca lewat server action service_role.
-- Cron auto-complete berjalan lewat route server terkunci CRON_SECRET
-- dan pg_cron sebagai pemilik database, bukan sebagai anon.
--
-- Idempotent terhadap drift: REVOKE/GRANT dan ALTER VIEW aman diulang.

BEGIN;

-- 1) View hanya untuk service_role (jalur server), bukan klien.
REVOKE ALL ON TABLE public.v_owner_dashboard_stats FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.v_mitra_performance FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.v_mitra_active_orders FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.v_package_details FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.v_owner_dashboard_stats TO service_role;
GRANT SELECT ON TABLE public.v_mitra_performance TO service_role;
GRANT SELECT ON TABLE public.v_mitra_active_orders TO service_role;
GRANT SELECT ON TABLE public.v_package_details TO service_role;

-- 2) Pertahanan berlapis: view menghormati RLS pemanggilnya, sehingga
--    kalaupun grant dibuka lagi kelak, baris tetap tersaring policy.
ALTER VIEW public.v_owner_dashboard_stats SET (security_invoker = true);
ALTER VIEW public.v_mitra_performance SET (security_invoker = true);
ALTER VIEW public.v_mitra_active_orders SET (security_invoker = true);
ALTER VIEW public.v_package_details SET (security_invoker = true);

-- 3) RPC auto-complete hanya service_role. pg_cron berjalan sebagai
--    pemilik job dan tidak terpengaruh pencabutan dari anon/authenticated.
REVOKE ALL ON FUNCTION public.auto_complete_expired_orders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auto_complete_expired_orders() TO service_role;

COMMIT;
