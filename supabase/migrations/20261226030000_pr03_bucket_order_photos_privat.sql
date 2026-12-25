-- PR-03 (Fase 0): bucket order_photos menjadi privat.
--
-- Bukti live 26 Des 2026: bucket order_photos public = true, policy
-- Public_can_view_order_photos membuka semua foto bukti pendampingan
-- (tiba, mulai, selesai, absensi di rumah sakit) ke siapa pun tanpa
-- login, tanpa batas ukuran dan mime.
--
-- Sesudah migrasi ini foto hanya bisa dibuka lewat signed URL oleh:
-- customer pemilik order, mitra yang bertugas, admin, owner, keuangan.
-- Path file tidak berubah, jadi foto lama tetap bisa dibuka pihak
-- berhak lewat signed URL. Kode web menandatangani di server action,
-- mobile menandatangani dari klien dan digerbang policy di bawah.
--
-- Idempotent terhadap drift migrasi.

BEGIN;

-- 1) Bucket privat + batas ukuran dan tipe yang sama dengan validasi
--    server action unggah (5MB, jpeg/png/webp).
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('order_photos', 'order_photos', false, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 5242880,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

-- 2) Cabut policy baca publik.
DROP POLICY IF EXISTS "Public_can_view_order_photos" ON storage.objects;

-- 3) Baca hanya pihak pesanan dan staf. photo_url baris baru adalah
--    path storage; baris lama URL publik penuh yang berakhiran path
--    yang sama, keduanya dicocokkan dari ekor string.
DROP POLICY IF EXISTS "Order parties can view order photos" ON storage.objects;
CREATE POLICY "Order parties can view order photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'order_photos'
    AND EXISTS (
      SELECT 1
      FROM public.order_photos op
      JOIN public.orders o ON o.id = op.order_id
      LEFT JOIN public.mitras m ON m.id = o.mitra_id
      WHERE right(op.photo_url, length(storage.objects.name)) = storage.objects.name
        AND (
          o.user_id = auth.uid()
          OR m.user_id = auth.uid()
          OR EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = auth.uid()
              AND u.role IN ('admin', 'owner', 'keuangan')
          )
        )
    )
  );

-- 4) Unggah klien langsung (bila dipakai) tetap hanya ke folder sendiri.
--    Jalur utama unggah adalah server action service_role.
DROP POLICY IF EXISTS "Mitra_can_upload_order_photos" ON storage.objects;
CREATE POLICY "Mitra_can_upload_order_photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'order_photos'
    AND (auth.uid())::text = (string_to_array(name, '/'))[1]
  );

COMMIT;
