-- Status `verifying_payment` ditulis saat bukti transfer terunggah (booking).
-- Trigger current_step harus memetakannya ke 'pending_payment' karena CHECK
-- orders_current_step_check tidak mengenal nilai itu (live diverifikasi
-- 2026-12-22). Tanpa mapping ini, tulis status akan melanggar CHECK.

CREATE OR REPLACE FUNCTION public.sync_order_current_step()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.current_step := CASE NEW.status::text
    WHEN 'in_transit' THEN 'transit'
    WHEN 'service_done' THEN 'in_progress'
    WHEN 'verifying_payment' THEN 'pending_payment'
    ELSE NEW.status::text
  END;
  RETURN NEW;
END;
$function$;
