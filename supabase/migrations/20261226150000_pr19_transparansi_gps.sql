-- PR-19 Fase 4.4: transparansi GPS jujur.
-- Akurasi titik terakhir mitra disimpan bersama latitude/longitude/
-- location_updated_at existing. Customer hanya melihat jarak garis lurus,
-- akurasi, dan umur titik (dihitung server), bukan koordinat mentah.
-- Mitra tanpa GPS tetap bisa ditugaskan manual dan tidak masuk kandidat
-- dispatch berbasis jarak (PR-16: distance NULL + allow_unknown false).

ALTER TABLE public.mitras
  ADD COLUMN IF NOT EXISTS location_accuracy_meters numeric
    CHECK (location_accuracy_meters IS NULL OR location_accuracy_meters >= 0);

COMMENT ON COLUMN public.mitras.location_accuracy_meters IS
  'Akurasi GPS (meter) titik terakhir mitra; tampil ke customer/admin sebagai ± meter bersama umur titik.';

-- Assertion: kolom akurasi terpasang dan tidak membuka akses baru.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'mitras'
      AND column_name = 'location_accuracy_meters'
  ) THEN
    RAISE EXCEPTION 'ASSERT PR-19: mitras.location_accuracy_meters tidak terpasang';
  END IF;
  IF has_table_privilege('anon', 'public.mitras', 'SELECT') THEN
    RAISE EXCEPTION 'ASSERT PR-19: tabel mitras masih terbaca anon (PR-01)';
  END IF;
END $$;
