-- Arah penilaian: 'user' menilai mitra (lama), 'mitra' menilai user (baru).
-- user_id = penulis ulasan; mitra_id = mitra terkait pesanan.
ALTER TABLE public.reviews
  ADD COLUMN IF NOT EXISTS reviewer_role VARCHAR(10) NOT NULL DEFAULT 'user'
  CHECK (reviewer_role IN ('user', 'mitra'));
