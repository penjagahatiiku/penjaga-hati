-- Koreksi RPC kandidat auto-dispatch (#16): pembuat timeline dari jalur
-- web lama menulis mitra_assigned dengan details.mitra_id (tanpa
-- former_mitra_id), dan trigger status tidak menulis detail sama sekali.
-- Mitra yang pernah ditugaskan ke order ini (pernah reject/timeout/SLA
-- lepas) tidak boleh ditawarkan ulang oleh mesin. Pengecualian membaca
-- kedua bentuk detail.

CREATE OR REPLACE FUNCTION public.get_auto_dispatch_candidates(p_order_id uuid)
RETURNS TABLE (
  mitra_id uuid,
  distance_km numeric,
  active_orders integer,
  average_rating numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_order public.orders%ROWTYPE;
  v_hosp_lat numeric;
  v_hosp_lng numeric;
  v_limit integer := 5;
  v_setting text;
  v_local_start timestamptz;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;
  IF v_order.status <> 'waiting_mitra' OR v_order.mitra_id IS NOT NULL
     OR v_order.auto_dispatch_exhausted_at IS NOT NULL THEN
    RETURN;
  END IF;

  SELECT latitude, longitude INTO v_hosp_lat, v_hosp_lng
  FROM public.hospitals WHERE id = v_order.hospital_id;

  SELECT setting_value INTO v_setting
  FROM public.system_settings
  WHERE setting_key = 'mitra_active_orders_limit';
  IF v_setting IS NOT NULL AND v_setting ~ '^\d+$' THEN
    v_limit := GREATEST(1, v_setting::integer);
  END IF;

  v_local_start := v_order.start_datetime AT TIME ZONE 'Asia/Jakarta';

  RETURN QUERY
  SELECT
    m.id,
    CASE
      WHEN v_hosp_lat IS NULL OR v_hosp_lng IS NULL THEN NULL
      ELSE (
        6371 * 2 * asin(sqrt(
          power(sin(radians((m.latitude - v_hosp_lat) / 2)), 2)
          + cos(radians(v_hosp_lat)) * cos(radians(m.latitude))
          * power(sin(radians((m.longitude - v_hosp_lng) / 2)), 2)
        ))
      )::numeric
    END AS distance_km,
    (
      SELECT count(*)::integer FROM public.orders o2
      WHERE o2.mitra_id = m.id
        AND o2.status IN ('accepted', 'in_transit', 'arrived', 'in_progress')
    ) AS active_orders,
    COALESCE(m.average_rating, m.rating, 0)::numeric AS average_rating
  FROM public.mitras m
  WHERE m.is_verified IS TRUE
    AND m.is_available IS TRUE
    AND m.latitude IS NOT NULL
    AND m.longitude IS NOT NULL
    AND m.location_updated_at >= now() - interval '15 minutes'
    AND NOT EXISTS (
      SELECT 1 FROM public.order_timeline t
      WHERE t.order_id = p_order_id
        AND t.event_type IN ('mitra_rejected', 'mitra_assigned')
        AND (
          (t.details ->> 'former_mitra_id')::uuid = m.id
          OR (t.details ->> 'mitra_id')::uuid = m.id
        )
    )
    AND EXISTS (
      SELECT 1 FROM public.mitra_availability_schedule s
      WHERE s.mitra_id = m.id
        AND s.is_available IS TRUE
        AND s.day_of_week = extract(dow FROM v_local_start)::integer
        AND s.start_time <= (v_local_start::time)
        AND s.end_time > (v_local_start::time)
    )
    AND (
      SELECT count(*) FROM public.orders o4
      WHERE o4.mitra_id = m.id
        AND o4.status IN ('accepted', 'in_transit', 'arrived', 'in_progress')
    ) < v_limit
  ORDER BY distance_km ASC NULLS LAST, active_orders ASC, average_rating DESC;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_auto_dispatch_candidates(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_auto_dispatch_candidates(uuid) TO service_role;
