-- Assertion PR-04 gagal di staging 28 Des 2026: policy SELECT lama
-- "Users and mitras can view their own reviews" masih terpasang untuk
-- role public. Cakupannya sudah digantikan policy authenticated
-- "Reviews visible to parties and staff" dari PR04.
DROP POLICY IF EXISTS "Users and mitras can view their own reviews" ON public.reviews;
