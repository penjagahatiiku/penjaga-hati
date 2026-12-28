-- Session 19: Aktivitas live — setiap perubahan status pesanan tercatat &
-- tersebar realtime ke aplikasi mobile.
--
-- Masalah: action status mitra (accepted/in_transit/arrived/in_progress/
-- service_done) tidak menulis order_timeline, sehingga layar tracking pasien
-- hanya berubah saat INSERT timeline/foto. Solusi: trigger DB menulis baris
-- timeline otomatis untuk SEMUA perubahan status (dari jalur mana pun),
-- lalu UI berlangganan UPDATE orders + INSERT order_timeline.
--
-- Idempoten: jika penulis aplikasi sudah mencatat event yang sama dalam 10
-- detik terakhir (confirmCompletion, cancelOrder, admin), trigger melewatkan.

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'orders'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.log_order_status_timeline()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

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
    NEW.id, NEW.status::text, OLD.status::text, NEW.status::text, 'system', NEW.user_id
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_orders_status_timeline ON public.orders;
CREATE TRIGGER trg_orders_status_timeline
  BEFORE UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.log_order_status_timeline();
