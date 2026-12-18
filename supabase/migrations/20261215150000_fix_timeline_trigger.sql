-- Perbaiki trigger timeline: event_type sekarang selalu termasuk status baru.
-- CHECK check_event_type hanya mengizinkan event bermakna aplikasi.
-- Status teknis (waiting_mitra, pending_payment, verifying_payment,
-- accepted, rejected, service_done) tidak ada di daftar, jadi setiap
-- UPDATE orders ke status itu gagal total di DB.
-- Perbaikan: map status -> event_type yang sah. Transisi khusus tetap
-- boleh dicatat manual oleh aplikasi (payment_verified dll) dan trigger
-- mengalah bila baris serupa sudah ada <10 detik (logika lama dipertahankan).

CREATE OR REPLACE FUNCTION public.log_order_status_timeline()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_event text;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  CASE NEW.status::text
    WHEN 'verifying_payment' THEN v_event := 'payment_pending';
    WHEN 'waiting_mitra'     THEN v_event := 'payment_verified';
    WHEN 'accepted'          THEN v_event := 'mitra_accepted';
    WHEN 'accepted_by_mitra' THEN v_event := 'mitra_accepted';
    WHEN 'in_transit'        THEN v_event := 'in_transit';
    WHEN 'arrived'           THEN v_event := 'arrived';
    WHEN 'in_progress'       THEN v_event := 'in_progress';
    WHEN 'service_done'      THEN v_event := 'completed';
    WHEN 'completed'         THEN v_event := 'completed';
    WHEN 'cancelled'         THEN v_event := 'cancelled';
    WHEN 'rejected'          THEN v_event := 'mitra_rejected';
    WHEN 'pending_payment'   THEN v_event := 'payment_pending';
    ELSE v_event := 'in_progress';
  END CASE;

  -- Penulis aplikasi yang sudah mencatat sendiri tidak digandakan.
  IF EXISTS (
    SELECT 1 FROM public.order_timeline t
    WHERE t.order_id = NEW.id
      AND t.status_after = NEW.status::text
      AND t.created_at > now() - interval '10 seconds'
  ) THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.order_timeline (
    order_id, event_type, status_before, status_after, triggered_by, created_by
  ) VALUES (
    NEW.id, v_event, OLD.status::text, NEW.status::text, 'system', NEW.user_id
  );

  RETURN NEW;
END;
$$;
