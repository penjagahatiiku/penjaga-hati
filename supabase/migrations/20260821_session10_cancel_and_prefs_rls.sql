-- Migration: policy agar user bisa membatalkan pesanannya sendiri dari mobile.
-- Web memakai service_role (admin client), jadi tabel ini belum punya policy
-- untuk role `authenticated`. Tanpa ini, tombol "Batalkan Pesanan" di APK
-- akan gagal dengan error RLS.

ALTER TABLE public.order_cancellations ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  -- User boleh mencatat pembatalan untuk pesanan miliknya sendiri.
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='order_cancellations' AND policyname='Users insert own cancellation') THEN
    CREATE POLICY "Users insert own cancellation" ON public.order_cancellations
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_id AND o.user_id = auth.uid()
        )
      );
  END IF;

  -- User boleh melihat detail pembatalan pesanannya (alasan + status refund).
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='order_cancellations' AND policyname='Users view own cancellation') THEN
    CREATE POLICY "Users view own cancellation" ON public.order_cancellations
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_id AND o.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- Preferensi notifikasi: user kelola sendiri (dipakai menu Notifikasi di APK).
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='user_preferences' AND policyname='Users manage own preferences') THEN
    CREATE POLICY "Users manage own preferences" ON public.user_preferences
      FOR ALL TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- user_preferences.user_id harus unik agar upsert(onConflict: 'user_id') bekerja.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'user_preferences_user_id_key'
  ) THEN
    ALTER TABLE public.user_preferences
      ADD CONSTRAINT user_preferences_user_id_key UNIQUE (user_id);
  END IF;
END $$;
