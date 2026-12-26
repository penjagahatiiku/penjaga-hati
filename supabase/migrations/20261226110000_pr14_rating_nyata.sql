-- PR-14 Fase 3: rating direktori hanya dari ulasan nyata, tanpa default 5.0.
DROP FUNCTION IF EXISTS public.get_available_mitras();
CREATE FUNCTION public.get_available_mitras()
RETURNS TABLE (id uuid, full_name text, avatar_url text, gender text,
  specializations text[], average_rating numeric, total_orders_completed int,
  experience int, bio text, is_verified boolean)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT m.id, u.full_name, u.avatar_url, m.gender, m.specializations,
    (SELECT ROUND(AVG(r.rating),2) FROM public.reviews r
      WHERE r.mitra_id = m.id AND r.reviewer_role = 'user' AND r.status <> 'hidden'),
    COALESCE(m.total_orders_completed,0),
    COALESCE(NULLIF(regexp_replace(m.experience::text,'\D','','g'),'')::int,0),
    m.bio, m.is_verified
  FROM public.mitras m JOIN public.users u ON u.id = m.user_id
  WHERE m.is_verified = true AND m.is_available = true
  ORDER BY u.full_name;
$$;
REVOKE ALL ON FUNCTION public.get_available_mitras() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_available_mitras() TO anon, authenticated;
-- Rating tersimpan tanpa ulasan dikosongkan agar tidak tampil sebagai bukti.
UPDATE public.mitras m SET average_rating = NULL
WHERE NOT EXISTS (SELECT 1 FROM public.reviews r WHERE r.mitra_id = m.id
  AND r.reviewer_role='user' AND r.status <> 'hidden');
