-- ============================================================
-- Rumus final Fase A+B (2026-12-19)
-- Keputusan user: booking pilih mitra langsung; komisi flat dari
-- setting dibaca saat booking (snapshot); kredit saldo saat selesai;
-- refund 100% belum jalan, prorata bila sedang jalan.
--
-- Isi:
--  1. orders.commission_rate (snapshot) + backfill dari mitra_earnings
--  2. Trigger sinkron current_step <- status (kosakata current_step lama)
--  3. RPC release_expired_assignments(): SLA accept timeout (setting)
--     + pg_cron tiap 5 menit; mitra dilepas, order -> waiting_mitra
--  4. Perbaiki auto_complete_expired_orders(): increment dobel dibuang
--     (RPC complete_order_transaction sudah increment atomik)
-- Rollback: ALTER TABLE orders DROP COLUMN commission_rate; (data Fase A
-- setelah itu tetap valid: mitra_earnings tersimpan per order.)
-- ============================================================

-- 1. Snapshot komisi per order ----------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS commission_rate numeric(5,2);

-- Backfill: order lama mitra_earnings = total * 0.85 -> rate 15.
UPDATE public.orders o
SET commission_rate = 15
WHERE o.commission_rate IS NULL
  AND o.mitra_earnings IS NOT NULL
  AND o.total_amount IS NOT NULL
  AND o.total_amount > 0;

COMMENT ON COLUMN public.orders.commission_rate IS
  'Snapshot commission_percentage saat booking dibuat (persen). Sumber laporan owner + mitra_earnings order baru.';

-- 2. current_step sinkron dari status ---------------------------
CREATE OR REPLACE FUNCTION public.sync_order_current_step()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  -- Kosakata current_step (CHECK lama): pending_payment, waiting_mitra,
  -- accepted, transit, arrived, in_progress, completed, cancelled.
  -- status service_done dipetakan ke in_progress (layanan selesai dikerjakan,
  -- menunggu konfirmasi) agar tidak melanggar CHECK.
  NEW.current_step := CASE NEW.status::text
    WHEN 'in_transit' THEN 'transit'
    WHEN 'service_done' THEN 'in_progress'
    ELSE NEW.status::text
  END;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_sync_order_current_step ON public.orders;
CREATE TRIGGER trg_sync_order_current_step
BEFORE INSERT OR UPDATE OF status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.sync_order_current_step();

-- Samakan baris lama sekali jalan (trigger menangani baris baru).
UPDATE public.orders o
SET current_step = CASE o.status::text
  WHEN 'in_transit' THEN 'transit'
  WHEN 'service_done' THEN 'in_progress'
  ELSE o.status::text
END
WHERE o.current_step IS DISTINCT FROM CASE o.status::text
  WHEN 'in_transit' THEN 'transit'
  WHEN 'service_done' THEN 'in_progress'
  ELSE o.status::text
END;

-- 3. SLA penerimaan: lepas assignment kedaluwarsa -----------------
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

  -- Hanya order waiting_mitra: mitra ditugaskan (mitra_id NOT NULL) tapi
  -- belum accept melewati timeout sejak penugasan terakhir (timeline
  -- mitra_assigned terbaru; fallback created_at order bila belum ada).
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

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.release_expired_assignments() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.release_expired_assignments() TO service_role;

-- pg_cron TIDAK terpasang di DB live (2026-12-19): jadwal hanya dibuat
-- bila tabel cron.job ada. Fungsi tetap dibuat; pemicu SLA fallback ke
-- checkAndAutoCompleteOrders (jalur TS) bila cron tidak tersedia.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'pjh-release-expired-assignments') THEN
      PERFORM cron.schedule(
        'pjh-release-expired-assignments',
        '*/5 * * * *',
        $job$SELECT public.release_expired_assignments();$job$
      );
    END IF;
  END IF;
END
$$;

-- 4. Auto-complete: increment dobel dibuang -----------------------
CREATE OR REPLACE FUNCTION public.auto_complete_expired_orders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  v_order RECORD;
  v_count integer := 0;
BEGIN
  FOR v_order IN
    SELECT id, mitra_id
    FROM public.orders
    WHERE status = 'service_done'
      AND actual_completion_time <= now() - interval '5 hours'
    FOR UPDATE SKIP LOCKED
  LOOP
    -- complete_order_transaction: status + saldo + total_orders_completed atomik.
    -- JANGAN increment lagi di sini (itu sumber dobel sejak hardening 20261218220000).
    BEGIN
      PERFORM public.complete_order_transaction(v_order.id);
    EXCEPTION WHEN OTHERS THEN
      CONTINUE;
    END;

    INSERT INTO public.order_timeline
      (order_id, event_type, status_before, status_after, details, triggered_by)
    VALUES
      (v_order.id, 'completed', 'service_done', 'completed',
       jsonb_build_object('note', 'Auto-completed by system after 5 hours'),
       'system');

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$function$;
