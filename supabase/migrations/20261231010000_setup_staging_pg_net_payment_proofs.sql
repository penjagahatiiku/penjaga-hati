-- Catat setup staging manual (31 Des 2026) sebagai migrasi idempotent:
-- extension pg_net dan bucket payment_proofs beserta policy-nya dibuat
-- manual di staging agar alur bukti pembayaran dan push berjalan.
-- Tanpa migrasi ini, environment baru (atau rebuild staging) kehilangan
-- keduanya karena migrasi lama hanya mengasumsikan bucket/policy ada
-- atau membuatnya tanpa batas ukuran/mime dan tanpa peran keuangan.
--
-- Idempotent: aman dijalankan ulang dan aman bila setup manual sudah ada.
-- Path upload aplikasi: `${user_id}-${timestamp}.ext` di root bucket
-- (lihat booking/page.tsx dan migrasi 20261215180000), jadi kepemilikan
-- dicek dari prefix uid + '-'; prefix folder uid + '/' juga diterima
-- agar path gaya folder tetap sah.

BEGIN;

-- 1) pg_net untuk membangkitkan send-push (net.http_post).
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 2) Bucket bukti pembayaran: privat, maks 10MB, hanya gambar/PDF.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('payment_proofs', 'payment_proofs', false, 10485760,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE
  SET public = false,
      file_size_limit = 10485760,
      allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- 3) Cabut policy lama yang membuka bucket atau memakai pola path salah.
DROP POLICY IF EXISTS "Public can view payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Public read payment proof" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Users upload payment proof" ON storage.objects;
DROP POLICY IF EXISTS "Users upload own payment proof" ON storage.objects;
DROP POLICY IF EXISTS "Users read own payment proof" ON storage.objects;
DROP POLICY IF EXISTS "Users delete own payment proof" ON storage.objects;

-- 4) Baca: pemilik bukti atau staf (admin/owner/keuangan).
DROP POLICY IF EXISTS "Owners and staff can view payment proofs" ON storage.objects;
CREATE POLICY "Owners and staff can view payment proofs"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment_proofs'
    AND (
      starts_with(name, (auth.uid())::text || '-')
      OR starts_with(name, (auth.uid())::text || '/')
      OR EXISTS (
        SELECT 1 FROM public.users u
        WHERE u.id = auth.uid()
          AND u.role::text IN ('admin', 'owner', 'keuangan')
      )
    )
  );

-- 5) Unggah: hanya ke path milik sendiri. Tidak ada policy UPDATE/DELETE:
-- bukti tidak bisa ditimpa/dihapus klien.
DROP POLICY IF EXISTS "Users upload own payment proofs" ON storage.objects;
CREATE POLICY "Users upload own payment proofs"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment_proofs'
    AND (
      starts_with(name, (auth.uid())::text || '-')
      OR starts_with(name, (auth.uid())::text || '/')
    )
  );

-- 6) Backfill zona waktu: booking lama menyimpan start_datetime tanpa
-- offset sehingga terbaca UTC dan tampil +7 jam dari jadwal segmen.
-- Hanya baris yang selisihnya tepat 7 jam dari segmen pertama yang
-- diluruskan ke starts_at segmen; baris lain tidak disentuh.
UPDATE public.orders o
SET start_datetime = s.starts_at
FROM (
  SELECT DISTINCT ON (order_id) order_id, starts_at
  FROM public.order_segments
  ORDER BY order_id, segment_index ASC, starts_at ASC
) s
WHERE s.order_id = o.id
  AND o.start_datetime = s.starts_at + interval '7 hours';

COMMIT;
