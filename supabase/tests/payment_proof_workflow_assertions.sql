-- Run after 20261114170000_payment_proof_and_approval_workflow.sql on staging.
DO $$
BEGIN
  IF COALESCE((SELECT public FROM storage.buckets WHERE id = 'payment_proofs'), true) THEN
    RAISE EXCEPTION 'payment_proofs bucket remains public';
  END IF;

  IF EXISTS (SELECT 1 FROM public.orders WHERE status = 'pending_payment' AND mitra_id IS NOT NULL) THEN
    RAISE EXCEPTION 'pending_payment order still assigned to mitra';
  END IF;

  IF EXISTS (SELECT 1 FROM public.payments WHERE proof_of_transfer_url LIKE '%/payment_proofs/%') THEN
    RAISE EXCEPTION 'legacy public proof URL remains in payments';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Users upload own payment proof'
  ) THEN
    RAISE EXCEPTION 'owner-scoped upload policy missing';
  END IF;

  -- PR-05: trigger payment-before-mitra sengaja dihapus (keputusan rencana
  -- Tugas 0.5); gerbang penugasan ditegakkan server action, bukan trigger.
  IF EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'trg_orders_payment_before_mitra' AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'payment-before-mitra trigger must be removed by PR-05';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'create_booking_with_payment'
  ) THEN
    RAISE EXCEPTION 'atomic booking RPC missing';
  END IF;
END;
$$;
