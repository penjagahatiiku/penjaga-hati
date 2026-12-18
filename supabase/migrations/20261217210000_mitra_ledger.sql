-- Settlement ledger mitra: jejak setiap perubahan saldo (earning/withdrawal/refund).
CREATE TABLE IF NOT EXISTS public.mitra_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mitra_id uuid NOT NULL REFERENCES public.mitras(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  withdrawal_id uuid REFERENCES public.mitra_withdrawals(id) ON DELETE SET NULL,
  entry_type text NOT NULL CHECK (entry_type IN ('earning', 'withdrawal', 'refund', 'adjustment')),
  amount numeric(15,2) NOT NULL,
  balance_after numeric(15,2) NOT NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mitra_ledger_mitra_created
  ON public.mitra_ledger (mitra_id, created_at DESC);

ALTER TABLE public.mitra_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS mitra_ledger_read_own ON public.mitra_ledger;
CREATE POLICY mitra_ledger_read_own ON public.mitra_ledger
  FOR SELECT TO authenticated
  USING (
    mitra_id IN (SELECT id FROM public.mitras WHERE user_id = auth.uid())
  );

DROP POLICY IF EXISTS mitra_ledger_read_staff ON public.mitra_ledger;
CREATE POLICY mitra_ledger_read_staff ON public.mitra_ledger
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = auth.uid() AND u.role::text IN ('admin', 'owner')
    )
  );

REVOKE ALL ON public.mitra_ledger FROM anon, authenticated;
GRANT SELECT ON public.mitra_ledger TO authenticated;

COMMENT ON TABLE public.mitra_ledger IS 'Jejak saldo mitra. Tulis hanya lewat RPC SECURITY DEFINER (service_role bypass RLS).';

-- Backfill earning dari pesanan completed (saldo berjalan dihitung per mitra urut waktu).
INSERT INTO public.mitra_ledger (mitra_id, order_id, entry_type, amount, balance_after, note, created_at)
SELECT
  o.mitra_id,
  o.id,
  'earning',
  COALESCE(o.mitra_earnings, 0),
  COALESCE(SUM(COALESCE(o.mitra_earnings, 0)) OVER (
    PARTITION BY o.mitra_id ORDER BY o.created_at, o.id
    ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
  ), 0),
  'Backfill earning pesanan selesai',
  COALESCE(o.actual_completion_time, o.created_at)
FROM public.orders o
WHERE o.status = 'completed' AND o.mitra_id IS NOT NULL
ON CONFLICT DO NOTHING;
