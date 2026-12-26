-- PR-09 Fase 1: earning dikreditkan per segmen selesai, idempotent.
-- Saldo mitra = jumlah baris mitra_ledger. RPC hanya service_role.

CREATE OR REPLACE FUNCTION public.credit_segment_earning(p_segment_id uuid)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_segment public.order_segments%ROWTYPE;
  v_balance numeric;
BEGIN
  SELECT * INTO v_segment FROM public.order_segments WHERE id = p_segment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Segmen tidak ditemukan'; END IF;
  IF v_segment.status <> 'selesai' THEN RAISE EXCEPTION 'Segmen belum selesai'; END IF;
  IF v_segment.mitra_id IS NULL THEN RAISE EXCEPTION 'Segmen tanpa mitra'; END IF;

  -- Idempotent: unique index (order_segment_id, entry_type) earning.
  IF EXISTS (
    SELECT 1 FROM public.mitra_ledger
    WHERE order_segment_id = p_segment_id AND entry_type = 'earning'
  ) THEN
    SELECT COALESCE(SUM(amount), 0) INTO v_balance
    FROM public.mitra_ledger WHERE mitra_id = v_segment.mitra_id;
    RETURN v_balance;
  END IF;

  SELECT COALESCE(SUM(amount), 0) + v_segment.mitra_earning INTO v_balance
  FROM public.mitra_ledger WHERE mitra_id = v_segment.mitra_id;

  INSERT INTO public.mitra_ledger
    (mitra_id, order_id, order_segment_id, entry_type, amount, balance_after, note)
  VALUES
    (v_segment.mitra_id, v_segment.order_id, v_segment.id, 'earning',
     v_segment.mitra_earning, v_balance,
     'Earning segmen ' || v_segment.segment_index || ' selesai')
  ON CONFLICT DO NOTHING;

  UPDATE public.mitras SET balance = v_balance WHERE id = v_segment.mitra_id;
  RETURN v_balance;
END;
$$;

REVOKE ALL ON FUNCTION public.credit_segment_earning(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_segment_earning(uuid) TO service_role;

-- Satu fungsi baca saldo dari ledger.
CREATE OR REPLACE FUNCTION public.mitra_ledger_balance(p_mitra_id uuid)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(amount), 0) FROM public.mitra_ledger WHERE mitra_id = p_mitra_id;
$$;
REVOKE ALL ON FUNCTION public.mitra_ledger_balance(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mitra_ledger_balance(uuid) TO service_role;
