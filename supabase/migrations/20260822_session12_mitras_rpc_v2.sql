-- Migration: perluas get_available_mitras agar mengembalikan data yang dipakai
-- kartu grid pemilihan mitra di aplikasi mobile (pengalaman & bio).
-- Catatan: tabel `mitras`/`users` tidak menyimpan tanggal lahir, sehingga
-- "umur" tidak tersedia. Yang paling informatif untuk keluarga pasien adalah
-- lama pengalaman (tahun) + keahlian, jadi itu yang diekspos.

DROP FUNCTION IF EXISTS public.get_available_mitras();

CREATE OR REPLACE FUNCTION public.get_available_mitras()
RETURNS TABLE (
  id uuid,
  full_name text,
  avatar_url text,
  gender text,
  specializations text[],
  average_rating numeric,
  total_orders_completed int,
  experience int,
  bio text,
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
    -- `mitras.experience` bertipe text (mis. "8", "8 tahun"), jadi digit-nya
    -- diekstrak dulu sebelum di-cast agar tidak error 42804 / invalid input syntax.
    COALESCE(NULLIF(regexp_replace(m.experience::text, '\D', '', 'g'), '')::int, 0) AS experience,
    m.bio,
    m.is_verified
  FROM public.mitras m
  JOIN public.users u ON u.id = m.user_id
  WHERE m.is_verified = true
    AND m.is_available = true
  ORDER BY COALESCE(NULLIF(regexp_replace(m.experience::text, '\D', '', 'g'), '')::int, 0) DESC, u.full_name;
$$;

GRANT EXECUTE ON FUNCTION public.get_available_mitras() TO anon, authenticated;
