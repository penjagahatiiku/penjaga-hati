-- PR-17 Fase 4: antrean exhausted dan notifikasi admin.
-- Segmen yang pencarian otomatisnya habis tidak boleh mangkrak diam-diam:
-- satu notifikasi awal per segmen ke admin (in-app push_outbox + WA jalur
-- Fonnte existing), pengingat eskalasi berkala dari settings, umur tunggu
-- dan SLA tampil di antrean admin. Angka awal usulan Muse, keputusan
-- akhir pemilik termasuk nomor WA admin piket.

ALTER TABLE public.order_segments
  ADD COLUMN IF NOT EXISTS dispatch_notified_at timestamptz,
  ADD COLUMN IF NOT EXISTS dispatch_escalation_level integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS dispatch_last_escalated_at timestamptz;

COMMENT ON COLUMN public.order_segments.dispatch_notified_at IS
  'Notifikasi awal exhausted ke admin terkirim (satu per segmen).';
COMMENT ON COLUMN public.order_segments.dispatch_escalation_level IS
  '0 = belum dinotifikasi, 1 = notifikasi awal, >1 = pengingat eskalasi ke-(level-1).';

CREATE INDEX IF NOT EXISTS idx_order_segments_exhausted_queue
  ON public.order_segments (dispatch_exhausted_at)
  WHERE status = 'menunggu_mitra' AND dispatch_exhausted_at IS NOT NULL;

INSERT INTO public.system_settings (setting_key, setting_value, description, category, is_active)
VALUES
  ('dispatch_escalation_interval_minutes', '30',
   'Jeda pengingat eskalasi segmen exhausted ke admin (menit)', 'dispatch', true),
  ('dispatch_exhausted_sla_minutes', '60',
   'SLA admin menugaskan mitra manual sejak segmen exhausted (menit)', 'dispatch', true),
  ('dispatch_admin_wa_numbers', '',
   'Nomor WA admin piket untuk notifikasi exhausted, pisah koma format 62xxx. Kosong = nomor CS existing di config whatsapp', 'dispatch', true)
ON CONFLICT (setting_key) DO NOTHING;

-- Assertion: struktur PR-17 benar-benar terpasang.
DO $$
BEGIN
  IF (SELECT count(*) FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'order_segments'
        AND column_name IN ('dispatch_notified_at','dispatch_escalation_level',
                            'dispatch_last_escalated_at')) <> 3 THEN
    RAISE EXCEPTION 'ASSERT PR-17: kolom eskalasi order_segments tidak lengkap';
  END IF;
  IF (SELECT count(*) FROM public.system_settings
      WHERE setting_key IN ('dispatch_escalation_interval_minutes',
                            'dispatch_exhausted_sla_minutes',
                            'dispatch_admin_wa_numbers')) <> 3 THEN
    RAISE EXCEPTION 'ASSERT PR-17: setting eskalasi tidak lengkap';
  END IF;
END $$;
