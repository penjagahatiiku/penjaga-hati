-- Migration: fitur chat in-app antara user (keluarga pasien) dan mitra pada
-- satu pesanan. Menggantikan ketergantungan penuh pada WhatsApp.

CREATE TABLE IF NOT EXISTS public.order_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('user', 'mitra')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_messages_order_id ON public.order_messages(order_id, created_at);

ALTER TABLE public.order_messages ENABLE ROW LEVEL SECURITY;

-- Helper: apakah auth.uid() adalah peserta (user atau mitra) pesanan tsb.
CREATE OR REPLACE FUNCTION public.is_order_participant(p_order_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orders o
    LEFT JOIN public.mitras m ON m.id = o.mitra_id
    WHERE o.id = p_order_id
      AND (o.user_id = auth.uid() OR m.user_id = auth.uid())
  );
$$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='order_messages' AND policyname='Participants read messages') THEN
    CREATE POLICY "Participants read messages" ON public.order_messages
      FOR SELECT TO authenticated
      USING (public.is_order_participant(order_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='order_messages' AND policyname='Participants send messages') THEN
    CREATE POLICY "Participants send messages" ON public.order_messages
      FOR INSERT TO authenticated
      WITH CHECK (sender_id = auth.uid() AND public.is_order_participant(order_id));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename='order_messages' AND policyname='Participants mark read') THEN
    CREATE POLICY "Participants mark read" ON public.order_messages
      FOR UPDATE TO authenticated
      USING (public.is_order_participant(order_id))
      WITH CHECK (public.is_order_participant(order_id));
  END IF;
END $$;

GRANT EXECUTE ON FUNCTION public.is_order_participant(uuid) TO authenticated;

-- Aktifkan realtime untuk chat live.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'order_messages'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_messages;
  END IF;
END $$;
