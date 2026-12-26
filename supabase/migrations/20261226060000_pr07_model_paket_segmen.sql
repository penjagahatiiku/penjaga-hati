-- PR-07 Fase 1: satu definisi harga paket dan tabel segmen shift.
-- Keputusan pemilik 26 Des 2026: Rp119.000/8 jam adalah harga customer,
-- tangga 65/119/175/340/749 ribu, komisi 15%, 12 jam = 8+4, 24 jam = 8+8+8.
-- Paket lama dinonaktifkan, tidak dihapus, agar order lama tetap menunjuk riwayatnya.
-- Kolom lama base_price/price_per_unit/price_per_hour berhenti dibaca kode;
-- drop menyusul satu rilis aman sesudahnya.

ALTER TABLE public.service_packages
  ADD COLUMN IF NOT EXISTS customer_price numeric(15,2),
  ADD COLUMN IF NOT EXISTS shift_pattern text;

COMMENT ON COLUMN public.service_packages.customer_price IS
  'Harga customer seluruh paket. Satu-satunya kolom harga yang dibaca booking.';
COMMENT ON COLUMN public.service_packages.shift_pattern IS
  'Pola segmen shift, contoh 8, 8+4, 8+8+8, 8x7.';

-- Nonaktifkan semua paket lama dulu, lalu hidupkan tepat lima tangga baru.
UPDATE public.service_packages SET is_active = false WHERE is_active;

INSERT INTO public.service_packages
  (name, description, duration_hours, duration_unit, customer_price, base_price, shift_pattern, tier, is_active)
VALUES
  ('Pendampingan 4 Jam', 'Pendamping pasien 4 jam, satu mitra.', 4, 'hours', 65000, 65000, '4', NULL, true),
  ('Pendampingan 8 Jam', 'Pendamping pasien 8 jam, satu mitra.', 8, 'hours', 119000, 119000, '8', NULL, true),
  ('Pendampingan 12 Jam', 'Pendamping pasien 12 jam, pergantian shift 8 jam dan 4 jam, dua mitra.', 12, 'hours', 175000, 175000, '8+4', NULL, true),
  ('Pendampingan 24 Jam', 'Pendamping pasien 24 jam, tiga shift 8 jam, tiga mitra.', 24, 'hours', 340000, 340000, '8+8+8', NULL, true),
  ('Pendampingan 7 Hari x 8 Jam', 'Pendamping pasien 8 jam per hari selama 7 hari.', 56, 'hours', 749000, 749000, '8x7', NULL, true)
ON CONFLICT DO NOTHING;

-- Satu durasi satu harga untuk paket aktif.
CREATE UNIQUE INDEX IF NOT EXISTS uq_service_packages_active_duration
  ON public.service_packages (duration_hours)
  WHERE is_active;

ALTER TABLE public.service_packages
  DROP CONSTRAINT IF EXISTS chk_service_packages_customer_price;
ALTER TABLE public.service_packages
  ADD CONSTRAINT chk_service_packages_customer_price
  CHECK (NOT is_active OR (customer_price IS NOT NULL AND customer_price > 0 AND shift_pattern IS NOT NULL));

-- Snapshot harga di order: perubahan paket/settings tidak mengubah order lama.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS package_name_snapshot text,
  ADD COLUMN IF NOT EXISTS customer_price_snapshot numeric(15,2),
  ADD COLUMN IF NOT EXISTS commission_amount_snapshot numeric(15,2),
  ADD COLUMN IF NOT EXISTS mitra_earning_total_snapshot numeric(15,2),
  ADD COLUMN IF NOT EXISTS mitra_selection_mode text
    CHECK (mitra_selection_mode IS NULL OR mitra_selection_mode IN ('otomatis', 'manual'));

-- Segmen shift: satuan kerja, uang, refund, dan timeline.
CREATE TABLE IF NOT EXISTS public.order_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  segment_index integer NOT NULL CHECK (segment_index >= 1),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL CHECK (ends_at > starts_at),
  mitra_id uuid REFERENCES public.mitras(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'menunggu_mitra' CHECK (status IN (
    'menunggu_mitra','ditawarkan','diterima','berangkat','tiba',
    'berlangsung','serah_terima','selesai','batal','tidak_datang')),
  assignment_source text CHECK (assignment_source IS NULL OR assignment_source IN ('otomatis','manual_customer','admin')),
  customer_price_share numeric(15,2) NOT NULL CHECK (customer_price_share >= 0),
  mitra_earning numeric(15,2) NOT NULL CHECK (mitra_earning >= 0),
  offered_at timestamptz,
  offer_expires_at timestamptz,
  accepted_at timestamptz,
  rejected_at timestamptz,
  arrived_at timestamptz,
  started_at timestamptz,
  handover_at timestamptz,
  completed_at timestamptz,
  arrival_photo_path text,
  handover_photo_path text,
  handover_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, segment_index)
);

CREATE INDEX IF NOT EXISTS idx_order_segments_order ON public.order_segments(order_id, segment_index);
CREATE INDEX IF NOT EXISTS idx_order_segments_mitra_status ON public.order_segments(mitra_id, status);
CREATE INDEX IF NOT EXISTS idx_order_segments_waiting ON public.order_segments(status, starts_at)
  WHERE status IN ('menunggu_mitra','ditawarkan');

ALTER TABLE public.order_segments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_segments FROM anon, authenticated;
GRANT SELECT ON public.order_segments TO authenticated;

DROP POLICY IF EXISTS order_segments_read_parties ON public.order_segments;
CREATE POLICY order_segments_read_parties ON public.order_segments
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.user_id = auth.uid())
    OR mitra_id IN (SELECT id FROM public.mitras WHERE user_id = auth.uid())
    OR EXISTS (SELECT 1 FROM public.users u WHERE u.id = auth.uid() AND u.role::text IN ('admin','owner'))
  );

-- Ledger per segmen: earning tidak bisa ganda.
ALTER TABLE public.mitra_ledger
  ADD COLUMN IF NOT EXISTS order_segment_id uuid REFERENCES public.order_segments(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_mitra_ledger_segment_earning
  ON public.mitra_ledger (order_segment_id, entry_type)
  WHERE order_segment_id IS NOT NULL AND entry_type = 'earning';

-- Minimum pesanan rupiah dihapus, diganti minimum durasi 4 jam di server.
UPDATE public.system_settings SET setting_value = '0'
WHERE setting_key = 'min_order_amount';
