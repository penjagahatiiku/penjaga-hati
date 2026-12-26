-- PR-13 Fase 3: mitra belum terverifikasi tidak tersedia untuk booking/dispatch.
ALTER TABLE public.mitras ALTER COLUMN is_available SET DEFAULT false;
UPDATE public.mitras SET is_available = false WHERE is_verified IS DISTINCT FROM true AND is_available;
