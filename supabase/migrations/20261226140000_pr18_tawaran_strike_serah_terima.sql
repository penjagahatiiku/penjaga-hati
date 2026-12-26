-- PR-18 Fase 4.3: tawaran, penolakan, strike adil, WA tawaran, serah terima.
-- Status segmen existing dipertahankan: 'ditawarkan' != 'diterima'.
-- Kedaluwarsa memakai setting existing order_acceptance_timeout_minutes.
-- Strike HANYA no-show / batal sepihak sesudah menerima: menolak tawaran
-- dan tawaran kedaluwarsa tidak pernah strike (sla_timeout dicabut).

-- Daftar mitra yang menolak / membiarkan tawaran segmen ini kedaluwarsa:
-- tidak ditawari lagi segmen yang sama oleh dispatch otomatis.
-- Serah terima: check-in pengganti + checklist minimal tercatat di segmen
-- pengganti; eskalasi admin sekali per segmen berjalan.
ALTER TABLE public.order_segments
  ADD COLUMN IF NOT EXISTS offer_excluded_mitra_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS handover_check_in_at timestamptz,
  ADD COLUMN IF NOT EXISTS handover_checklist jsonb,
  ADD COLUMN IF NOT EXISTS handover_escalated_at timestamptz;

COMMENT ON COLUMN public.order_segments.offer_excluded_mitra_ids IS
  'Mitra yang menolak tawaran segmen ini atau membiarkannya kedaluwarsa. RPC kandidat dispatch wajib melewati mereka.';
COMMENT ON COLUMN public.order_segments.handover_check_in_at IS
  'Check-in mitra pengganti segmen ini sebelum mitra segmen sebelumnya check-out (tumpang tindih target 15 menit).';

CREATE INDEX IF NOT EXISTS idx_order_segments_offer_expiry
  ON public.order_segments (offer_expires_at)
  WHERE status = 'ditawarkan';

-- Timeline: kedaluwarsa tawaran dan serah terima adalah peristiwa sendiri.
ALTER TABLE public.order_timeline
  DROP CONSTRAINT IF EXISTS check_event_type,
  DROP CONSTRAINT IF EXISTS order_timeline_event_type_check;
ALTER TABLE public.order_timeline
  ADD CONSTRAINT check_event_type CHECK (
    event_type IN (
      'created', 'payment_pending', 'payment_verified', 'payment_rejected',
      'mitra_assigned', 'mitra_accepted', 'mitra_rejected', 'mitra_offer_expired',
      'in_transit', 'arrived', 'in_progress', 'completed', 'cancelled', 'reviewed',
      'rescheduled', 'admin_status_change', 'owner_status_change',
      'dispatch_exhausted', 'dispatch_escalated',
      'handover_checkin', 'handover_escalated'
    )
  );

-- record_mitra_strike: 'sla_timeout' bukan alasan strike lagi. Baris lama
-- beralasan sla_timeout dibiarkan sebagai sejarah (check tabel tidak diubah);
-- fungsi menolak mencatat yang baru.
CREATE OR REPLACE FUNCTION public.record_mitra_strike(
  p_mitra_id uuid,
  p_order_id uuid,
  p_reason text
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_active_count integer;
  v_existing integer;
BEGIN
  IF p_mitra_id IS NULL OR p_reason NOT IN ('late_cancel', 'no_show') THEN
    RAISE EXCEPTION 'record_mitra_strike: alasan tidak valid (strike hanya late_cancel sesudah menerima / no_show)';
  END IF;

  IF p_order_id IS NOT NULL THEN
    SELECT count(*) INTO v_existing
    FROM public.mitra_strikes
    WHERE mitra_id = p_mitra_id AND order_id = p_order_id AND reason = p_reason;
    IF v_existing > 0 THEN
      RETURN 0;
    END IF;
  END IF;

  INSERT INTO public.mitra_strikes (mitra_id, order_id, reason)
  VALUES (p_mitra_id, p_order_id, p_reason);

  SELECT count(*) INTO v_active_count
  FROM public.mitra_strikes
  WHERE mitra_id = p_mitra_id
    AND waived_at IS NULL
    AND occurred_at >= now() - interval '12 weeks';

  IF v_active_count >= 3 THEN
    UPDATE public.mitras SET is_available = false WHERE id = p_mitra_id;
  END IF;

  RETURN v_active_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_mitra_strike(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_mitra_strike(uuid, uuid, text) TO service_role;

-- Kedaluwarsa tawaran per segmen (menggantikan pelepasan per order lama):
-- segmen 'ditawarkan' lewat batas -> kembali 'menunggu_mitra' tanpa mitra,
-- mitra lama masuk daftar terkecuali, state dispatch direset agar cron yang
-- sama langsung menawarkan kandidat berikutnya. TANPA strike.
-- Jalur legacy order waiting_mitra bermitra tanpa segmen ditawarkan tetap
-- dilepas (tanpa strike) agar tidak ada assignment menggantung.
CREATE OR REPLACE FUNCTION public.release_expired_assignments()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_setting text;
  v_timeout_min integer := 30;
  v_segment RECORD;
  v_order RECORD;
  v_count integer := 0;
BEGIN
  SELECT setting_value INTO v_setting
  FROM public.system_settings
  WHERE setting_key = 'order_acceptance_timeout_minutes';

  IF v_setting IS NOT NULL AND v_setting ~ '^\d+$' THEN
    v_timeout_min := GREATEST(1, v_setting::integer);
  END IF;

  FOR v_segment IN
    SELECT s.id, s.order_id, s.segment_index, s.mitra_id, o.status AS order_status
    FROM public.order_segments s
    JOIN public.orders o ON o.id = s.order_id
    WHERE s.status = 'ditawarkan'
      AND s.mitra_id IS NOT NULL
      AND COALESCE(s.offer_expires_at,
                   s.offered_at + make_interval(mins => v_timeout_min)) <= now()
      AND o.status NOT IN ('cancelled', 'completed', 'rejected')
    FOR UPDATE OF s SKIP LOCKED
  LOOP
    UPDATE public.order_segments
    SET status = 'menunggu_mitra',
        mitra_id = NULL,
        assignment_source = NULL,
        offered_at = NULL,
        offer_expires_at = NULL,
        rejected_at = now(),
        offer_excluded_mitra_ids =
          CASE WHEN v_segment.mitra_id = ANY (offer_excluded_mitra_ids)
               THEN offer_excluded_mitra_ids
               ELSE array_append(offer_excluded_mitra_ids, v_segment.mitra_id) END,
        dispatch_exhausted_at = NULL,
        dispatch_next_retry_at = NULL,
        dispatch_last_reason = NULL,
        dispatch_notified_at = NULL,
        dispatch_escalation_level = 0,
        dispatch_last_escalated_at = NULL,
        updated_at = now()
    WHERE id = v_segment.id AND status = 'ditawarkan';

    -- Kolom legacy orders.mitra_id hanya dibersihkan bila menunjuk mitra
    -- yang baru dilepas dan tidak ada segmen lain miliknya di order ini.
    UPDATE public.orders o
    SET mitra_id = NULL
    WHERE o.id = v_segment.order_id
      AND o.mitra_id = v_segment.mitra_id
      AND o.status = 'waiting_mitra'
      AND NOT EXISTS (
        SELECT 1 FROM public.order_segments s2
        WHERE s2.order_id = o.id AND s2.mitra_id = v_segment.mitra_id
          AND s2.status IN ('ditawarkan','diterima','berangkat','tiba','berlangsung','serah_terima')
      );

    INSERT INTO public.order_timeline
      (order_id, event_type, status_before, status_after, details, triggered_by)
    VALUES
      (v_segment.order_id, 'mitra_offer_expired', v_segment.order_status, v_segment.order_status,
       jsonb_build_object(
         'segment_id', v_segment.id,
         'segment_index', v_segment.segment_index,
         'former_mitra_id', v_segment.mitra_id,
         'timeout_minutes', v_timeout_min,
         'note', 'Tawaran kedaluwarsa tanpa respons; segmen kembali menunggu dan ditawarkan ke kandidat berikutnya. Tanpa strike.'
       ),
       'system');

    v_count := v_count + 1;
  END LOOP;

  -- Legacy: order waiting_mitra bermitra, tanpa segmen ditawarkan, assignment
  -- lama lewat batas. Dilepas tanpa strike (belum pernah diterima).
  FOR v_order IN
    SELECT o.id, o.mitra_id
    FROM public.orders o
    WHERE o.status = 'waiting_mitra'
      AND o.mitra_id IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.order_segments s
        WHERE s.order_id = o.id AND s.status = 'ditawarkan'
      )
      AND COALESCE(
        (SELECT MAX(t.created_at) FROM public.order_timeline t
          WHERE t.order_id = o.id AND t.event_type = 'mitra_assigned'),
        o.created_at
      ) <= now() - make_interval(mins => v_timeout_min)
    FOR UPDATE OF o SKIP LOCKED
  LOOP
    UPDATE public.orders
    SET mitra_id = NULL
    WHERE id = v_order.id AND status = 'waiting_mitra';

    INSERT INTO public.order_timeline
      (order_id, event_type, status_before, status_after, details, triggered_by)
    VALUES
      (v_order.id, 'mitra_offer_expired', 'waiting_mitra', 'waiting_mitra',
       jsonb_build_object(
         'former_mitra_id', v_order.mitra_id,
         'timeout_minutes', v_timeout_min,
         'note', 'Tawaran kedaluwarsa tanpa respons; mitra dilepas otomatis. Tanpa strike.'
       ),
       'system');

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.release_expired_assignments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_assignments() TO service_role;

-- RPC kandidat dispatch PR-16, kini menghormati offer_excluded_mitra_ids:
CREATE OR REPLACE FUNCTION public.get_segment_dispatch_candidates(p_segment_id uuid)
RETURNS TABLE (
  mitra_id uuid,
  distance_km numeric,
  active_segments integer,
  average_rating numeric,
  total_reviews integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_segment public.order_segments%ROWTYPE;
  v_order public.orders%ROWTYPE;
  v_hosp_lat numeric;
  v_hosp_lng numeric;
  v_quota integer := 2;
  v_max_km numeric := 15;
  v_gps_age integer := 15;
  v_allow_unknown boolean := false;
  v_setting text;
BEGIN
  SELECT * INTO v_segment FROM public.order_segments WHERE id = p_segment_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SEGMENT_NOT_FOUND';
  END IF;
  -- Segmen yang sudah ditawari/diterima tidak pernah ditimpa dispatch.
  IF v_segment.status <> 'menunggu_mitra' OR v_segment.mitra_id IS NOT NULL
     OR v_segment.dispatch_exhausted_at IS NOT NULL THEN
    RETURN;
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = v_segment.order_id;
  IF NOT FOUND OR v_order.status IN ('cancelled', 'completed', 'rejected',
                                     'pending_payment', 'verifying_payment') THEN
    RETURN;
  END IF;
  -- Tidak ada penugasan sebelum pembayaran terverifikasi.
  IF NOT EXISTS (
    SELECT 1 FROM public.payments p
    WHERE p.order_id = v_order.id AND p.status = 'verified'
  ) THEN
    RETURN;
  END IF;

  SELECT latitude, longitude INTO v_hosp_lat, v_hosp_lng
  FROM public.hospitals WHERE id = v_order.hospital_id;

  SELECT setting_value INTO v_setting FROM public.system_settings
  WHERE setting_key = 'dispatch_active_segment_quota';
  IF v_setting ~ '^\d+$' THEN v_quota := GREATEST(1, v_setting::integer); END IF;

  SELECT setting_value INTO v_setting FROM public.system_settings
  WHERE setting_key = 'dispatch_max_distance_km';
  IF v_setting ~ '^\d+(\.\d+)?$' THEN v_max_km := GREATEST(0, v_setting::numeric); END IF;

  SELECT setting_value INTO v_setting FROM public.system_settings
  WHERE setting_key = 'dispatch_gps_max_age_minutes';
  IF v_setting ~ '^\d+$' THEN v_gps_age := GREATEST(1, v_setting::integer); END IF;

  SELECT setting_value INTO v_setting FROM public.system_settings
  WHERE setting_key = 'dispatch_allow_unknown_distance';
  v_allow_unknown := (v_setting = 'true');

  RETURN QUERY
  WITH seg AS (
    SELECT
      (v_segment.starts_at AT TIME ZONE 'Asia/Jakarta') AS local_start,
      (v_segment.ends_at AT TIME ZONE 'Asia/Jakarta') AS local_end
  ),
  -- Potongan segmen per hari kalender Jakarta: [portion_start_min, portion_end_min)
  -- menit dari tengah malam; akhir tepat tengah malam = 1440.
  portions AS (
    SELECT
      extract(dow FROM d)::integer AS dow,
      GREATEST(0, floor(extract(epoch FROM (seg.local_start - d)) / 60))::integer AS start_min,
      LEAST(1440, ceil(extract(epoch FROM (seg.local_end - d)) / 60))::integer AS end_min
    FROM seg,
         generate_series(date_trunc('day', seg.local_start),
                         date_trunc('day', seg.local_end - interval '1 second'),
                         interval '1 day') AS d
  ),
  candidates AS (
    SELECT
      m.id AS mitra_id,
      CASE
        WHEN v_hosp_lat IS NULL OR v_hosp_lng IS NULL
          OR m.latitude IS NULL OR m.longitude IS NULL
          OR m.location_updated_at IS NULL
          OR m.location_updated_at < now() - make_interval(mins => v_gps_age)
        THEN NULL
        ELSE (
          6371 * 2 * asin(sqrt(
            power(sin(radians((m.latitude - v_hosp_lat) / 2)), 2)
            + cos(radians(v_hosp_lat)) * cos(radians(m.latitude))
            * power(sin(radians((m.longitude - v_hosp_lng) / 2)), 2)
          ))
        )::numeric
      END AS distance_km,
      (
        SELECT count(*)::integer FROM public.order_segments s2
        WHERE s2.mitra_id = m.id
          AND s2.status IN ('ditawarkan','diterima','berangkat','tiba','berlangsung','serah_terima')
          AND s2.ends_at >= now()
      ) AS active_segments,
      (
        SELECT ROUND(AVG(r.rating), 2) FROM public.reviews r
        WHERE r.mitra_id = m.id AND r.reviewer_role = 'user' AND r.status <> 'hidden'
      ) AS average_rating,
      (
        SELECT count(*)::integer FROM public.reviews r
        WHERE r.mitra_id = m.id AND r.reviewer_role = 'user' AND r.status <> 'hidden'
      ) AS total_reviews
    FROM public.mitras m
    WHERE NOT (m.id = ANY (COALESCE(v_segment.offer_excluded_mitra_ids, '{}'::uuid[])))
      AND m.is_verified IS TRUE
      AND m.is_available IS TRUE
      -- Jadwal mencakup seluruh durasi segmen, bukan hanya jam mulai.
      -- Toleransi 1 menit di ujung agar jadwal s.d. 23:59 mencakup segmen
      -- yang berakhir tepat tengah malam.
      AND NOT EXISTS (
        SELECT 1 FROM portions p
        WHERE NOT EXISTS (
          SELECT 1 FROM public.mitra_availability_schedule s
          WHERE s.mitra_id = m.id
            AND s.is_available IS TRUE
            AND s.day_of_week = p.dow
            AND (extract(hour FROM s.start_time) * 60 + extract(minute FROM s.start_time)) <= p.start_min
            AND (extract(hour FROM s.end_time) * 60 + extract(minute FROM s.end_time)) >= p.end_min - 1
        )
      )
      -- Bentrok segmen lain (ujung bersentuhan tidak bentrok).
      AND NOT EXISTS (
        SELECT 1 FROM public.order_segments s3
        WHERE s3.mitra_id = m.id
          AND s3.id <> p_segment_id
          AND s3.status IN ('ditawarkan','diterima','berangkat','tiba','berlangsung','serah_terima')
          AND s3.starts_at < v_segment.ends_at
          AND v_segment.starts_at < s3.ends_at
      )
      -- Mitra yang pernah ditawari segmen ini lalu menolak/dilepas tidak
      -- ditawari ulang oleh mesin (penolakan dicatat PR-18; bentuk detail
      -- lama per order juga dihormati).
      AND NOT EXISTS (
        SELECT 1 FROM public.order_timeline t
        WHERE t.order_id = v_segment.order_id
          AND t.event_type IN ('mitra_rejected', 'mitra_assigned')
          AND (
            ((t.details ->> 'segment_id') = p_segment_id::text
              AND ((t.details ->> 'former_mitra_id') = m.id::text
                   OR (t.details ->> 'mitra_id') = m.id::text
                   AND t.event_type = 'mitra_rejected'))
            OR ((t.details ->> 'segment_id') IS NULL
              AND t.event_type = 'mitra_rejected'
              AND ((t.details ->> 'former_mitra_id') = m.id::text
                   OR (t.details ->> 'mitra_id') = m.id::text))
          )
      )
  )
  SELECT c.mitra_id, c.distance_km, c.active_segments, c.average_rating, c.total_reviews
  FROM candidates c
  WHERE c.active_segments < v_quota
    AND (
      (c.distance_km IS NOT NULL AND c.distance_km <= v_max_km)
      OR (c.distance_km IS NULL AND v_allow_unknown)
    )
  ORDER BY c.distance_km ASC NULLS LAST,
           c.active_segments ASC,
           c.average_rating DESC NULLS LAST,
           c.total_reviews DESC;
END;
$function$;
REVOKE ALL ON FUNCTION public.get_segment_dispatch_candidates(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_segment_dispatch_candidates(uuid) TO service_role;

-- Assertion: struktur PR-18 benar-benar terpasang.
DO $$
BEGIN
  IF (SELECT count(*) FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'order_segments'
        AND column_name IN ('offer_excluded_mitra_ids','handover_check_in_at',
                            'handover_checklist','handover_escalated_at')) <> 4 THEN
    RAISE EXCEPTION 'ASSERT PR-18: kolom tawaran/serah terima order_segments tidak lengkap';
  END IF;
  IF pg_get_functiondef('public.release_expired_assignments()'::regprocedure)
       LIKE '%record_mitra_strike%' THEN
    RAISE EXCEPTION 'ASSERT PR-18: kedaluwarsa tawaran masih mencatat strike';
  END IF;
  IF pg_get_functiondef('public.get_segment_dispatch_candidates(uuid)'::regprocedure)
       NOT LIKE '%offer_excluded_mitra_ids%' THEN
    RAISE EXCEPTION 'ASSERT PR-18: RPC kandidat tidak menghormati daftar penolak segmen';
  END IF;
  IF has_function_privilege('anon', 'public.release_expired_assignments()', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.release_expired_assignments()', 'EXECUTE') THEN
    RAISE EXCEPTION 'ASSERT PR-18: release_expired_assignments bocor ke anon/authenticated';
  END IF;
END $$;
