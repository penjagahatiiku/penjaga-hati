-- PR-16 Fase 4: auto-dispatch per segmen shift dengan coba ulang.
-- Keputusan pemilik 26 Des 2026: mitra otomatis berdasarkan aktif,
-- terverifikasi, jarak ke RS, jadwal segmen, beban, rating nyata;
-- manual tetap; otomatis gagal -> admin memilih; timeline transparan.
-- Menggantikan dispatch per order utuh (get_auto_dispatch_candidates lama
-- berhenti dipanggil cron; fungsi lama dibiarkan satu rilis untuk rollback).

-- State dispatch per segmen: percobaan, jadwal coba ulang, exhausted.
ALTER TABLE public.order_segments
  ADD COLUMN IF NOT EXISTS dispatch_attempts integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS dispatch_next_retry_at timestamptz,
  ADD COLUMN IF NOT EXISTS dispatch_exhausted_at timestamptz,
  ADD COLUMN IF NOT EXISTS dispatch_last_reason text;

COMMENT ON COLUMN public.order_segments.dispatch_exhausted_at IS
  'Terisi hanya sesudah jendela coba ulang habis tanpa kandidat. Segmen masuk antrean admin (PR-17).';
COMMENT ON COLUMN public.order_segments.dispatch_last_reason IS
  'Alasan percobaan terakhir gagal: tidak_ada_kandidat / rs_tanpa_koordinat.';

CREATE INDEX IF NOT EXISTS idx_order_segments_dispatch_due
  ON public.order_segments (dispatch_next_retry_at, starts_at)
  WHERE status = 'menunggu_mitra' AND dispatch_exhausted_at IS NULL;

-- Kebijakan dispatch di system_settings agar pemilik mengubah tanpa deploy.
-- Angka awal usulan Muse, keputusan akhir pemilik (lihat laporan PR-16).
INSERT INTO public.system_settings (setting_key, setting_value, description, category, is_active)
VALUES
  ('dispatch_max_distance_km', '15',
   'Jarak maksimum mitra ke rumah sakit untuk dispatch otomatis (km)', 'dispatch', true),
  ('dispatch_active_segment_quota', '2',
   'Kuota segmen aktif bersamaan per mitra untuk dispatch otomatis', 'dispatch', true),
  ('dispatch_retry_interval_minutes', '5',
   'Jeda coba ulang dispatch per segmen (menit)', 'dispatch', true),
  ('dispatch_retry_until_minutes_before_start', '15',
   'Dispatch mencoba ulang sampai sekian menit sebelum segmen mulai, sesudah itu exhausted', 'dispatch', true),
  ('dispatch_allow_unknown_distance', 'false',
   'true = kandidat tanpa jarak diketahui (RS tanpa koordinat / GPS basi) boleh ditawari; false = perlu admin', 'dispatch', true),
  ('dispatch_gps_max_age_minutes', '15',
   'Umur maksimum titik GPS mitra agar jarak dispatch dipercaya (menit)', 'dispatch', true)
ON CONFLICT (setting_key) DO NOTHING;

-- Timeline: exhausted dan eskalasi adalah peristiwa sendiri, bukan disamarkan.
ALTER TABLE public.order_timeline
  DROP CONSTRAINT IF EXISTS check_event_type,
  DROP CONSTRAINT IF EXISTS order_timeline_event_type_check;
ALTER TABLE public.order_timeline
  ADD CONSTRAINT check_event_type CHECK (
    event_type IN (
      'created', 'payment_pending', 'payment_verified', 'payment_rejected',
      'mitra_assigned', 'mitra_accepted', 'mitra_rejected',
      'in_transit', 'arrived', 'in_progress', 'completed', 'cancelled', 'reviewed',
      'rescheduled', 'admin_status_change', 'owner_status_change',
      'dispatch_exhausted', 'dispatch_escalated'
    )
  );

-- Kandidat dispatch untuk SATU segmen.
-- Gerbang: segmen menunggu_mitra tanpa mitra dan belum exhausted, order
-- tidak terminal, pembayaran terverifikasi, mitra terverifikasi + aktif,
-- jadwal mencakup SELURUH durasi segmen (per hari Jakarta yang disentuh,
-- termasuk segmen melewati tengah malam), tidak bentrok segmen lain,
-- beban segmen aktif di bawah kuota, jarak dalam batas maksimum.
-- Jarak tidak diketahui (RS tanpa koordinat, mitra tanpa GPS segar) TIDAK
-- dikarang: distance_km NULL dan kandidat hanya lolos bila
-- dispatch_allow_unknown_distance = 'true'.
-- Urutan: jarak terdekat, beban tersedikit, rating nyata tertinggi
-- (rata-rata ulasan user terpublikasi; tanpa ulasan = NULL, urutan akhir).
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
    WHERE m.is_verified IS TRUE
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

-- Assertion: struktur PR-16 benar-benar terpasang.
DO $$
BEGIN
  IF (SELECT count(*) FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'order_segments'
        AND column_name IN ('dispatch_attempts','dispatch_next_retry_at',
                            'dispatch_exhausted_at','dispatch_last_reason')) <> 4 THEN
    RAISE EXCEPTION 'ASSERT PR-16: kolom dispatch order_segments tidak lengkap';
  END IF;
  IF (SELECT count(*) FROM public.system_settings
      WHERE setting_key IN ('dispatch_max_distance_km','dispatch_active_segment_quota',
                            'dispatch_retry_interval_minutes',
                            'dispatch_retry_until_minutes_before_start',
                            'dispatch_allow_unknown_distance',
                            'dispatch_gps_max_age_minutes')) <> 6 THEN
    RAISE EXCEPTION 'ASSERT PR-16: setting dispatch tidak lengkap';
  END IF;
  IF has_function_privilege('anon', 'public.get_segment_dispatch_candidates(uuid)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.get_segment_dispatch_candidates(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'ASSERT PR-16: RPC kandidat segmen bocor ke anon/authenticated';
  END IF;
END $$;
