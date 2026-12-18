-- P0 hardening: cabut hak tulis lebar anon/authenticated pada tabel inti.
-- Temuan audit 2026-12-15: authenticated bisa UPDATE users.role,
-- mitras.balance/rating/is_verified, orders.status/total_amount/mitra_earnings,
-- payments.status/verified_at karena policy hanya cek kepemilikan.
-- Semua write sah aplikasi lewat Server Action service_role
-- (createAdminClient) atau RPC SECURITY DEFINER; keduanya bypass grant ini.
-- Satu-satunya write sesi langsung: profil user (full_name, phone, avatar_url).

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.users FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.orders FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.mitras FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.payments FROM anon, authenticated;

-- Profil sendiri tetap bisa diubah dari klien (kolom aman saja).
GRANT UPDATE (full_name, phone, avatar_url) ON public.users TO authenticated;

-- Storage payment_proofs (bucket private):
-- sebelumnya SELECT public untuk semua orang + INSERT tanpa batas path.
-- Path upload aplikasi: `${user_id}-${timestamp}.ext` di root bucket.
DROP POLICY IF EXISTS "Public can view payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload payment proofs" ON storage.objects;

CREATE POLICY "Owners and staff can view payment proofs"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment_proofs'
    AND (
      split_part(name, '-', 1) = (auth.uid())::text
      OR EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = auth.uid() AND u.role IN ('admin', 'owner')
      )
    )
  );

CREATE POLICY "Users upload own payment proofs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment_proofs'
    AND split_part(name, '-', 1) = (auth.uid())::text
  );
-- Tidak ada policy UPDATE/DELETE: bukti tidak bisa ditimpa/dihapus klien.
