BEGIN;

-- 1. Simpan preferensi mitra tanpa mengarahkan pesanan ke mitra.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS preferred_mitra_id uuid REFERENCES public.mitras(id);

UPDATE public.orders
SET preferred_mitra_id = COALESCE(preferred_mitra_id, mitra_id),
    mitra_id = NULL
WHERE status = 'pending_payment' AND mitra_id IS NOT NULL;

-- 2. Normalisasi URL publik lama jadi object path. File tetap ada; hanya referensi DB yang dirapikan.
UPDATE public.payments
SET proof_of_transfer_url = NULLIF(split_part(split_part(proof_of_transfer_url, '/payment_proofs/', 2), '?', 1), '')
WHERE proof_of_transfer_url LIKE '%/payment_proofs/%';

-- 3. payment_proofs private. Akses lewat signed URL / server route, bukan public URL.
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment_proofs', 'payment_proofs', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS "Users upload payment proof" ON storage.objects;
DROP POLICY IF EXISTS "Public read payment proof" ON storage.objects;
DROP POLICY IF EXISTS "Users upload own payment proof" ON storage.objects;
DROP POLICY IF EXISTS "Users read own payment proof" ON storage.objects;
DROP POLICY IF EXISTS "Users delete own payment proof" ON storage.objects;

CREATE POLICY "Users upload own payment proof" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment_proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users read own payment proof" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'payment_proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Users delete own payment proof" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'payment_proofs'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

GRANT INSERT, SELECT, DELETE ON storage.objects TO authenticated;

-- 4. mitra_id hanya boleh ada setelah payment verified/completed.
CREATE OR REPLACE FUNCTION public.enforce_payment_before_mitra_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_payment_verified boolean;
BEGIN
  IF NEW.mitra_id IS NULL OR NEW.status IN ('cancelled', 'rejected') THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'pending_payment' THEN
    RAISE EXCEPTION 'Mitra belum boleh ditetapkan sebelum pembayaran diverifikasi';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.payments p
    WHERE p.order_id = NEW.id
      AND p.status IN ('verified', 'completed')
  ) INTO v_payment_verified;

  IF NOT v_payment_verified THEN
    RAISE EXCEPTION 'Mitra hanya dapat ditetapkan setelah pembayaran diverifikasi';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_payment_before_mitra ON public.orders;
CREATE TRIGGER trg_orders_payment_before_mitra
  BEFORE INSERT OR UPDATE OF mitra_id, status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_payment_before_mitra_assignment();

-- 5. Buat order + payment atomik. Harga dihitung dari DB, status selalu pending_payment.
CREATE OR REPLACE FUNCTION public.create_booking_with_payment(
  p_order jsonb,
  p_payment_proof_path text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_package_id uuid;
  v_amount numeric;
  v_order_id uuid;
BEGIN
  IF p_order IS NULL OR COALESCE(p_order->>'order_number', '') = '' THEN
    RAISE EXCEPTION 'Nomor pesanan wajib diisi';
  END IF;

  IF p_payment_proof_path IS NULL
     OR p_payment_proof_path !~ '^[0-9a-fA-F-]+/[A-Za-z0-9._-]+$'
     OR position('..' in p_payment_proof_path) > 0 THEN
    RAISE EXCEPTION 'Path bukti transfer tidak valid';
  END IF;

  IF auth.uid() IS NOT NULL
     AND split_part(p_payment_proof_path, '/', 1) <> auth.uid()::text THEN
    RAISE EXCEPTION 'Path bukti transfer bukan milik pengguna';
  END IF;

  v_package_id := NULLIF(p_order->>'package_id', '')::uuid;

  SELECT COALESCE(base_price, price_per_unit)
  INTO v_amount
  FROM public.service_packages
  WHERE id = v_package_id;

  IF v_amount IS NULL OR v_amount <= 0 THEN
    RAISE EXCEPTION 'Paket layanan tidak valid';
  END IF;

  INSERT INTO public.orders (
    order_number,
    user_id,
    preferred_mitra_id,
    hospital_id,
    package_id,
    patient_name,
    patient_age,
    patient_condition,
    status,
    total_amount,
    mitra_earnings,
    start_datetime,
    order_notes
  )
  VALUES (
    p_order->>'order_number',
    NULLIF(p_order->>'user_id', '')::uuid,
    NULLIF(p_order->>'preferred_mitra_id', '')::uuid,
    NULLIF(p_order->>'hospital_id', '')::uuid,
    v_package_id,
    p_order->>'patient_name',
    NULLIF(p_order->>'patient_age', '')::int,
    NULLIF(p_order->>'patient_condition', ''),
    'pending_payment',
    v_amount,
    v_amount * 0.85,
    NULLIF(p_order->>'start_datetime', '')::timestamptz,
    NULLIF(p_order->>'order_notes', '')
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.payments (order_id, amount, proof_of_transfer_url, status)
  VALUES (v_order_id, v_amount, p_payment_proof_path, 'pending');

  RETURN v_order_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_booking_with_payment(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_booking_with_payment(jsonb, text) TO authenticated, service_role;

COMMIT;
