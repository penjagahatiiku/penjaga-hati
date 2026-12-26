-- PR-11 Fase 2: tolak penarikan + refund saldo satu transaksi atomik.
-- Status rejected dan baris ledger refund tidak bisa berpisah; idempotent.

CREATE UNIQUE INDEX IF NOT EXISTS uq_mitra_ledger_withdrawal_refund
  ON public.mitra_ledger (withdrawal_id)
  WHERE withdrawal_id IS NOT NULL AND entry_type = 'refund';

CREATE OR REPLACE FUNCTION public.reject_withdrawal_transaction(
  p_withdrawal_id uuid, p_actor_id uuid, p_reason text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_w public.mitra_withdrawals%ROWTYPE; v_balance numeric;
BEGIN
  SELECT * INTO v_w FROM public.mitra_withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Penarikan tidak ditemukan'; END IF;
  IF v_w.status = 'rejected' THEN
    SELECT COALESCE(SUM(amount),0) INTO v_balance FROM public.mitra_ledger WHERE mitra_id = v_w.mitra_id;
    RETURN jsonb_build_object('success', true, 'already_rejected', true, 'balance', v_balance);
  END IF;
  IF v_w.status <> 'pending' THEN RAISE EXCEPTION 'Penarikan sudah diproses'; END IF;
  UPDATE public.mitra_withdrawals SET status='rejected', rejection_reason=p_reason,
    approved_by=p_actor_id, approved_at=now(), updated_at=now() WHERE id=p_withdrawal_id;
  SELECT COALESCE(SUM(amount),0) + v_w.amount INTO v_balance
    FROM public.mitra_ledger WHERE mitra_id = v_w.mitra_id;
  INSERT INTO public.mitra_ledger (mitra_id, withdrawal_id, entry_type, amount, balance_after, note)
  VALUES (v_w.mitra_id, v_w.id, 'refund', v_w.amount, v_balance, 'Refund penarikan ditolak')
  ON CONFLICT DO NOTHING;
  UPDATE public.mitras SET balance = v_balance WHERE id = v_w.mitra_id;
  RETURN jsonb_build_object('success', true, 'already_rejected', false, 'balance', v_balance);
END; $$;
REVOKE ALL ON FUNCTION public.reject_withdrawal_transaction(uuid,uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reject_withdrawal_transaction(uuid,uuid,text) TO service_role;
