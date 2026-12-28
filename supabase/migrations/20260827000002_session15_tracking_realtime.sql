-- Session 15: Aktifkan realtime untuk alur tracking pasien.
-- Tab Aktivitas mobile berlangganan perubahan status (order_timeline) dan
-- foto laporan mitra (order_photos) agar UI ter-update tanpa pull-to-refresh.
-- Idempotent: hanya tambah ke publikasi bila belum terdaftar.

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'order_timeline'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_timeline;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'order_photos'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_photos;
  END IF;
END $$;
