-- Assertion migrasi 20261231020000: constraint check_event_type mengenal
-- refund_processed (+ consent_recorded, dispatch_retry,
-- whatsapp_booking_notification) dan tidak ada baris refund lama yang
-- masih berlabel cancelled.
DO $$
DECLARE v_def text; v_sisa integer;
BEGIN
  SELECT pg_get_constraintdef(oid) INTO v_def
  FROM pg_constraint
  WHERE conrelid = 'public.order_timeline'::regclass
    AND conname = 'check_event_type';
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'check_event_type tidak ada';
  END IF;
  IF v_def NOT LIKE '%refund_processed%'
     OR v_def NOT LIKE '%consent_recorded%'
     OR v_def NOT LIKE '%dispatch_retry%'
     OR v_def NOT LIKE '%whatsapp_booking_notification%'
     OR v_def NOT LIKE '%handover_escalated%'
     OR v_def NOT LIKE '%mitra_offer_expired%' THEN
    RAISE EXCEPTION 'check_event_type belum lengkap: %', v_def;
  END IF;
  SELECT count(*) INTO v_sisa FROM public.order_timeline
  WHERE event_type = 'cancelled' AND status_after = 'refund_processed';
  IF v_sisa > 0 THEN
    RAISE EXCEPTION 'masih ada % baris refund berlabel cancelled', v_sisa;
  END IF;
  RAISE NOTICE 'OK label timeline refund terkirim';
END $$;
