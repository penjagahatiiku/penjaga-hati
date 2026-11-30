-- Payment verification runtime columns and safe settings shape
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS verified_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_payments_verified_at ON public.payments(verified_at);
