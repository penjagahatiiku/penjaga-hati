-- PR-12 Fase 2: refund pembatalan punya jalan selesai sampai processed.
ALTER TABLE public.order_cancellations
  ADD COLUMN IF NOT EXISTS refund_proof_path text,
  ADD COLUMN IF NOT EXISTS refund_processed_by uuid REFERENCES public.users(id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_mitra_ledger_segment_clawback
  ON public.mitra_ledger (order_segment_id)
  WHERE order_segment_id IS NOT NULL AND entry_type = 'adjustment';
CREATE OR REPLACE FUNCTION public.process_refund_transaction(
  p_order_id uuid, p_actor_id uuid, p_proof_path text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_c public.order_cancellations%ROWTYPE; r record; v_balance numeric; v_claw numeric := 0;
BEGIN
  IF p_proof_path IS NULL OR length(trim(p_proof_path)) = 0 THEN
    RAISE EXCEPTION 'Bukti transfer refund wajib diisi'; END IF;
  SELECT * INTO v_c FROM public.order_cancellations WHERE order_id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Data refund tidak ditemukan'; END IF;
  IF v_c.refund_status = 'processed' THEN
    RETURN jsonb_build_object('success',true,'already_processed',true,'refund_amount',v_c.refund_amount); END IF;
  -- Clawback earning segmen yang belum selesai dan belum cair lewat penarikan:
  -- baris adjustment negatif, idempotent lewat unique index.
  FOR r IN
    SELECT l.mitra_id, l.order_segment_id, l.amount FROM public.mitra_ledger l
    JOIN public.order_segments s ON s.id = l.order_segment_id
    WHERE s.order_id = p_order_id AND s.status <> 'selesai' AND l.entry_type = 'earning'
  LOOP
    SELECT COALESCE(SUM(amount),0) - r.amount INTO v_balance FROM public.mitra_ledger WHERE mitra_id = r.mitra_id;
    INSERT INTO public.mitra_ledger (mitra_id, order_id, order_segment_id, entry_type, amount, balance_after, note)
    VALUES (r.mitra_id, p_order_id, r.order_segment_id, 'adjustment', -r.amount, v_balance,
            'Clawback earning segmen belum selesai (refund pembatalan)')
    ON CONFLICT DO NOTHING;
    IF FOUND THEN v_claw := v_claw + r.amount;
      UPDATE public.mitras SET balance = v_balance WHERE id = r.mitra_id; END IF;
  END LOOP;
  UPDATE public.order_segments SET status='batal', updated_at=now()
    WHERE order_id = p_order_id AND status <> 'selesai';
  UPDATE public.order_cancellations SET refund_status='processed', refund_processed_at=now(),
    refund_processed_by=p_actor_id, refund_proof_path=p_proof_path WHERE id = v_c.id;
  INSERT INTO public.order_timeline (order_id, event_type, status_before, status_after, details, triggered_by, created_by)
  VALUES (p_order_id,'cancelled','refund_pending','refund_processed',
    jsonb_build_object('refund_amount',v_c.refund_amount,'proof_path',p_proof_path,'clawback',v_claw),
    'admin', p_actor_id);
  RETURN jsonb_build_object('success',true,'already_processed',false,'refund_amount',v_c.refund_amount,'clawback',v_claw);
END; $$;
REVOKE ALL ON FUNCTION public.process_refund_transaction(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_refund_transaction(uuid,uuid,text) TO service_role;
