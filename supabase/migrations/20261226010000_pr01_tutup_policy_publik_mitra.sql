-- PR-01 (Fase 0): tutup akses publik tabel mitras.
--
-- Bukti live 26 Des 2026: policy "Public can view mitras" USING (true)
-- plus grant SELECT untuk anon membuat SEMUA kolom tabel mitras
-- (termasuk telepon, rekening bank, dan koordinat GPS terakhir)
-- terbaca siapa pun tanpa login.
--
-- Direktori mitra publik tetap berjalan lewat RPC get_available_mitras()
-- (SECURITY DEFINER) yang hanya mengekspos kolom aman: id, full_name,
-- avatar_url, gender, specializations, average_rating,
-- total_orders_completed, experience, bio, is_verified.
-- Mitra login tetap membaca barisnya sendiri lewat policy
-- "pentest_mitras_owner_select" (auth.uid() = user_id).
-- Jalur admin/owner/server memakai service_role dan tidak terpengaruh.
--
-- Idempotent: aman dijalankan ulang dan aman bila sebagian perubahan
-- ini ternyata sudah diterapkan manual di produksi (drift migrasi).

BEGIN;

ALTER TABLE public.mitras ENABLE ROW LEVEL SECURITY;

-- 1) Cabut policy publik yang membuka semua baris ke semua role.
DROP POLICY IF EXISTS "Public can view mitras" ON public.mitras;

-- 2) Cabut hak baca tabel dari anon. Tanpa grant ini anon tidak bisa
--    SELECT mitras sama sekali, policy apa pun yang tersisa.
REVOKE SELECT ON TABLE public.mitras FROM anon;

-- 3) Pastikan policy baca baris sendiri untuk mitra login tetap ada,
--    supaya profil mitra (web server action dan mobile) tidak patah.
DROP POLICY IF EXISTS "pentest_mitras_owner_select" ON public.mitras;
CREATE POLICY "pentest_mitras_owner_select" ON public.mitras
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- 4) Direktori publik hanya lewat RPC kolom aman. Kunci EXECUTE-nya
--    eksplisit ke anon + authenticated, bukan PUBLIC.
REVOKE ALL ON FUNCTION public.get_available_mitras() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_available_mitras() TO anon, authenticated;

COMMIT;
