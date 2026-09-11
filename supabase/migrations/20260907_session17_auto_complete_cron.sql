-- Migration: auto-complete order via pg_cron (F2).
--
-- Sebelumnya checkAndAutoCompleteOrders() hanya jalan saat halaman admin dibuka.
-- Fungsi ini memindahkan logika yang sama ke database dan menjadwalkannya
-- tiap 15 menit lewat pg_cron, tidak bergantung pada orang login.
--
-- Logika identik dengan versi TS:
--   service_done + actual_completion_time <= now()-5h
--   -> complete_order_transaction (status + saldo mitra, sudah FOR UPDATE)
--   -> increment total_orders_completed
--   -> catat order_timeline

CREATE EXTENSION IF NOT EXISTS pg_cron;

CREATE OR REPLACE FUNCTION public.auto_complete_expired_orders()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order   RECORD;
  v_count   integer := 0;
BEGIN
  FOR v_order IN
    SELECT id, mitra_id
    FROM public.orders
    WHERE status = 'service_done'
      AND actual_completion_time <= now() - interval '5 hours'
    FOR UPDATE SKIP LOCKED
  LOOP
    -- Reuse RPC yang sama dengan jalur manual (atomic + cek pembayaran verified).
    BEGIN
      PERFORM public.complete_order_transaction(v_order.id);
    EXCEPTION WHEN OTHERS THEN
      -- Order ini dilewati (mis. pembayaran belum verified), cron lanjut terus.
      CONTINUE;
    END;

    IF v_order.mitra_id IS NOT NULL THEN
      UPDATE public.mitras
      SET total_orders_completed = COALESCE(total_orders_completed, 0) + 1
      WHERE id = v_order.mitra_id;
    END IF;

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
$$;

REVOKE ALL ON FUNCTION public.auto_complete_expired_orders() FROM PUBLIC, anon, authenticated;

-- Jadwal: tiap 15 menit. pg_cron job idempoten lewat IF NOT EXISTS pattern.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'pjh-auto-complete-orders'
  ) THEN
    PERFORM cron.schedule(
      'pjh-auto-complete-orders',
      '*/15 * * * *',
      $job$SELECT public.auto_complete_expired_orders();$job$
    );
  END IF;
END
$$;
