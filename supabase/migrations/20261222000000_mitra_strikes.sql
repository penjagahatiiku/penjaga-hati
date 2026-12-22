-- Strike mitra (ADR-0001, keputusan B4 grill 2026-12-22).
-- 1 pelanggaran = 1 strike. 3 strike aktif dalam 12 minggu (belum waiver)
-- => mitra.is_available = false (suspend dari penugasan baru; akun tetap bisa
-- login). Admin mengaktifkan kembali secara sadar. Waiver untuk bukti
-- medis/kematian keluarga menghapus strike dari hitungan.

CREATE TABLE IF NOT EXISTS public.mitra_strikes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mitra_id UUID NOT NULL REFERENCES public.mitras(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  reason VARCHAR(20) NOT NULL CHECK (reason IN ('sla_timeout', 'late_cancel', 'no_show')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  waived_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  waived_at TIMESTAMPTZ,
  waiver_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mitra_strikes_mitra_active
  ON public.mitra_strikes(mitra_id, occurred_at DESC)
  WHERE waived_at IS NULL;

ALTER TABLE public.mitra_strikes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.mitra_strikes FROM anon, authenticated;

-- Catat strike + suspend bila mencapai 3 aktif dalam 12 minggu.
-- Idempotent per (order, reason): panggilan ulang untuk order yang sama
-- dengan alasan sama tidak menggandakan strike.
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
  IF p_mitra_id IS NULL OR p_reason NOT IN ('sla_timeout', 'late_cancel', 'no_show') THEN
    RAISE EXCEPTION 'record_mitra_strike: argumen tidak valid';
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

-- SLA: lepas assignment kedaluwarsa + catat strike 'sla_timeout'.
CREATE OR REPLACE FUNCTION public.release_expired_assignments()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_setting text;
  v_timeout_min integer := 30;
  v_order RECORD;
  v_count integer := 0;
BEGIN
  SELECT setting_value INTO v_setting
  FROM public.system_settings
  WHERE setting_key = 'order_acceptance_timeout_minutes';

  IF v_setting IS NOT NULL AND v_setting ~ '^\d+$' THEN
    v_timeout_min := GREATEST(1, v_setting::integer);
  END IF;

  FOR v_order IN
    SELECT o.id, o.mitra_id, o.order_number
    FROM public.orders o
    WHERE o.status = 'waiting_mitra'
      AND o.mitra_id IS NOT NULL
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
      (v_order.id, 'mitra_rejected', 'waiting_mitra', 'waiting_mitra',
       jsonb_build_object(
         'note', 'SLA penerimaan kedaluwarsa (' || v_timeout_min || ' menit); mitra dilepas otomatis.',
         'former_mitra_id', v_order.mitra_id
       ),
       'system');

    PERFORM public.record_mitra_strike(v_order.mitra_id, v_order.id, 'sla_timeout');

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.release_expired_assignments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_assignments() TO service_role;
