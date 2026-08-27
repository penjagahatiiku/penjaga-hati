-- Migration: Public RPC to list available mitras for booking (mobile & web)
-- Reason: The `users` table RLS blocks anon/authenticated clients from reading
-- other users' rows, so the mobile app's `mitras -> users!inner(...)` join returns 0.
-- This SECURITY DEFINER function safely exposes ONLY public, non-sensitive
-- mitra fields (name, avatar, gender, rating, specializations) joined with users.

CREATE OR REPLACE FUNCTION public.get_available_mitras()
RETURNS TABLE (
  id uuid,
  full_name text,
  avatar_url text,
  gender text,
  specializations text[],
  average_rating numeric,
  total_orders_completed int,
  is_verified boolean
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    m.id,
    u.full_name,
    u.avatar_url,
    m.gender,
    m.specializations,
    COALESCE(m.average_rating, m.rating, 5.0) AS average_rating,
    COALESCE(m.total_orders_completed, 0) AS total_orders_completed,
    m.is_verified
  FROM public.mitras m
  JOIN public.users u ON u.id = m.user_id
  WHERE m.is_verified = true
    AND m.is_available = true
  ORDER BY COALESCE(m.average_rating, m.rating, 5.0) DESC;
$$;

-- Allow the anon & authenticated roles to call this function.
GRANT EXECUTE ON FUNCTION public.get_available_mitras() TO anon, authenticated;
