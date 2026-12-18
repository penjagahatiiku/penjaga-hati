-- Perbaiki policy payment_proofs: path aplikasi `${user_id}-${timestamp}.ext`.
-- UUID sendiri mengandung '-', jadi split_part(name,'-',1) tidak pernah sama
-- dengan uid penuh. Gunakan starts_with dengan prefix uid + '-'.
DROP POLICY IF EXISTS "Owners and staff can view payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Users upload own payment proofs" ON storage.objects;

CREATE POLICY "Owners and staff can view payment proofs"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment_proofs'
    AND (
      starts_with(name, (auth.uid())::text || '-')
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
    AND starts_with(name, (auth.uid())::text || '-')
  );
