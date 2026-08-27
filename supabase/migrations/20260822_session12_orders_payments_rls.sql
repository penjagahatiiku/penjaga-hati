-- Migration: RLS agar user (authenticated) bisa membuat pesanannya sendiri dari
-- aplikasi mobile. Web memakai service_role sehingga tabel orders & payments
-- belum pernah punya policy INSERT/SELECT untuk role authenticated.
-- Memperbaiki error: "new row violates row-level security policy for table orders".

-- ============================================
-- Tabel: public.orders
-- ============================================
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='orders' AND policyname='Users insert own orders') THEN
    CREATE POLICY "Users insert own orders" ON public.orders
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='orders' AND policyname='Users view own orders') THEN
    CREATE POLICY "Users view own orders" ON public.orders
      FOR SELECT TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='orders' AND policyname='Users update own orders') THEN
    CREATE POLICY "Users update own orders" ON public.orders
      FOR UPDATE TO authenticated
      USING (auth.uid() = user_id)
      WITH CHECK (auth.uid() = user_id);
  END IF;
END $$;

-- ============================================
-- Tabel: public.payments (join ke orders via order_id)
-- ============================================
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='payments' AND policyname='Users insert own payments') THEN
    CREATE POLICY "Users insert own payments" ON public.payments
      FOR INSERT TO authenticated
      WITH CHECK (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = payments.order_id AND o.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='payments' AND policyname='Users view own payments') THEN
    CREATE POLICY "Users view own payments" ON public.payments
      FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = payments.order_id AND o.user_id = auth.uid()
        )
      );
  END IF;
END $$;

-- ============================================
-- Storage: bucket 'payment_proofs' agar user bisa upload bukti transfer
-- ============================================
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='objects' AND policyname='Users upload payment proof') THEN
    CREATE POLICY "Users upload payment proof" ON storage.objects
      FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'payment_proofs');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='objects' AND policyname='Public read payment proof') THEN
    CREATE POLICY "Public read payment proof" ON storage.objects
      FOR SELECT USING (bucket_id = 'payment_proofs');
  END IF;
END $$;
