-- Accept order atomik (ADR-0001): kunci baris mitra + order, verifikasi
-- kepemilikan/status, hitung kuota aktif, baru terima. Menutup race dua
-- accept paralel mitra yang sama menembus mitra_active_orders_limit.

CREATE OR REPLACE FUNCTION public.accept_order_transaction(
  p_order_id uuid,
  p_mitra_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_order public.orders%ROWTYPE;
  v_setting text;
  v_limit integer := 5;
  v_active integer := 0;
BEGIN
  -- Serialisasi per mitra: semua accept mitra yang sama antre di baris ini.
  PERFORM 1 FROM public.mitras WHERE id = p_mitra_id FOR UPDATE;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;
  IF v_order.mitra_id IS DISTINCT FROM p_mitra_id THEN
    RAISE EXCEPTION 'NOT_OWNER';
  END IF;
  IF v_order.status <> 'waiting_mitra' THEN
    RAISE EXCEPTION 'INVALID_STATUS:%', v_order.status;
  END IF;

  SELECT setting_value INTO v_setting
  FROM public.system_settings
  WHERE setting_key = 'mitra_active_orders_limit';
  IF v_setting IS NOT NULL AND v_setting ~ '^\d+$' THEN
    v_limit := GREATEST(1, v_setting::integer);
  END IF;

  SELECT count(*) INTO v_active
  FROM public.orders
  WHERE mitra_id = p_mitra_id
    AND status IN ('accepted', 'in_transit', 'arrived', 'in_progress');
  IF v_active >= v_limit THEN
    RAISE EXCEPTION 'QUOTA_EXCEEDED:%', v_limit;
  END IF;

  UPDATE public.orders SET status = 'accepted' WHERE id = p_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.accept_order_transaction(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.accept_order_transaction(uuid, uuid) TO service_role;
