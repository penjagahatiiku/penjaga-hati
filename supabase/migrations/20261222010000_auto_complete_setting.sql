-- Satu sumber untuk batas auto-complete service_done (sebelumnya 5 jam
-- hardcoded di SQL, TS cron, dan UI dashboard admin).
-- Default 5 tetap sama; perubahan nilai lewat system_settings.

INSERT INTO public.system_settings (setting_key, setting_value, description, category, is_active)
VALUES ('auto_complete_after_hours', '5', 'Hours before a service_done order auto-completes', 'system', true)
ON CONFLICT (setting_key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.auto_complete_expired_orders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_setting text;
  v_hours integer := 5;
  v_order RECORD;
  v_count integer := 0;
BEGIN
  SELECT setting_value INTO v_setting
  FROM public.system_settings
  WHERE setting_key = 'auto_complete_after_hours';

  IF v_setting IS NOT NULL AND v_setting ~ '^\d+$' THEN
    v_hours := GREATEST(1, v_setting::integer);
  END IF;

  FOR v_order IN
    SELECT id, mitra_id
    FROM public.orders
    WHERE status = 'service_done'
      AND actual_completion_time <= now() - make_interval(hours => v_hours)
    FOR UPDATE SKIP LOCKED
  LOOP
    BEGIN
      PERFORM public.complete_order_transaction(v_order.id);
    EXCEPTION WHEN OTHERS THEN
      CONTINUE;
    END;

    INSERT INTO public.order_timeline
      (order_id, event_type, status_before, status_after, details, triggered_by)
    VALUES
      (v_order.id, 'completed', 'service_done', 'completed',
       jsonb_build_object('note', 'Auto-completed by system after ' || v_hours || ' hours'),
       'system');

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.auto_complete_expired_orders() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.auto_complete_expired_orders() TO service_role;
