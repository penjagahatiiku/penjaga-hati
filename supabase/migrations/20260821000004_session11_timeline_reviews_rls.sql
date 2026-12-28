-- Migration: izinkan user membaca timeline pesanannya sendiri.
--
-- Konteks: `order_timeline` sudah ENABLE ROW LEVEL SECURITY di 001_add_missing_tables.sql
-- tetapi tidak pernah dibuatkan policy SELECT. Web tidak terpengaruh karena memakai
-- service_role (admin client), namun aplikasi mobile memakai token user sehingga
-- semua query timeline mengembalikan 0 baris.
--
-- Dampak tanpa migration ini:
--   * Feed notifikasi in-app (lonceng) selalu kosong.
--   * Waktu pada langkah "Pembayaran Diverifikasi" / "Berlangsung" / "Selesai"
--     di halaman Aktivitas tidak pernah muncul.

ALTER TABLE public.order_timeline ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'order_timeline' AND policyname = 'Users view own order timeline'
  ) THEN
    CREATE POLICY "Users view own order timeline" ON public.order_timeline
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_id AND o.user_id = auth.uid()
        )
      );
  END IF;

  -- User perlu menulis timeline saat konfirmasi selesai / batal / kirim ulasan.
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'order_timeline' AND policyname = 'Users insert own order timeline'
  ) THEN
    CREATE POLICY "Users insert own order timeline" ON public.order_timeline
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_id AND o.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- Ulasan: user boleh melihat semua ulasan (untuk testimoni & rating mitra di
-- beranda/direktori) dan menulis ulasan untuk pesanannya sendiri.
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'reviews' AND policyname = 'Anyone can read reviews'
  ) THEN
    CREATE POLICY "Anyone can read reviews" ON public.reviews
      FOR SELECT TO anon, authenticated
      USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'reviews' AND policyname = 'Users write own review'
  ) THEN
    CREATE POLICY "Users write own review" ON public.reviews
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;
