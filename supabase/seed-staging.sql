-- Seed STAGING Penjaga Hati — data fiktif berlabel TEST-STAGING.
-- JANGAN PERNAH dijalankan ke produksi. Jalankan manual oleh pemilik
-- hanya sesudah memastikan project Supabase yang terhubung adalah staging
-- (cek project ref di dashboard, bukan produksi).
-- Idempotent: baris dengan nama/kunci sama tidak digandakan.
-- Akun login staging dibuat pemilik lewat dashboard Auth staging;
-- seed ini tidak membuat user dan tidak memuat password.

INSERT INTO public.hospitals (name, city, address)
SELECT 'RS TEST-STAGING Kudus', 'Kudus', 'Alamat fiktif untuk pengujian staging'
WHERE NOT EXISTS (SELECT 1 FROM public.hospitals WHERE name = 'RS TEST-STAGING Kudus');

INSERT INTO public.service_packages
  (name, duration_hours, duration_unit, base_price, price_per_hour, is_active, description)
SELECT 'Paket TEST-STAGING 8 Jam', 8, 'hours', 119000, 14875, true,
       'Paket fiktif staging, harga patokan customer Rp119.000 per 8 jam'
WHERE NOT EXISTS (
  SELECT 1 FROM public.service_packages WHERE name = 'Paket TEST-STAGING 8 Jam'
);

INSERT INTO public.system_settings (setting_key, setting_value, description, category, is_active)
VALUES
  ('commission_percentage', '15', 'TEST-STAGING komisi platform persen', 'commission', true),
  ('min_withdrawal_amount', '100000', 'TEST-STAGING minimum penarikan mitra', 'billing', true)
ON CONFLICT (setting_key) DO NOTHING;
