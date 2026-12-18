-- Sengketa pesanan: laporan masalah dari user/mitra, ditindaklanjuti admin.
CREATE TABLE IF NOT EXISTS public.order_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  raised_by UUID NOT NULL,
  raised_by_role VARCHAR(20) NOT NULL CHECK (raised_by_role IN ('user','mitra')),
  reason VARCHAR(100) NOT NULL,
  description TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','rejected')),
  resolution TEXT,
  resolved_by UUID,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_order_disputes_status ON public.order_disputes(status);
CREATE INDEX IF NOT EXISTS idx_order_disputes_order_id ON public.order_disputes(order_id);

ALTER TABLE public.order_disputes ENABLE ROW LEVEL SECURITY;
-- Akses hanya lewat server action (service_role bypass RLS).
