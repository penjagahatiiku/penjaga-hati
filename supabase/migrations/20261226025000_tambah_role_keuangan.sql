-- Peran keuangan dipakai kode aplikasi dan policy PR03, tetapi belum ada di enum user_role.
ALTER TYPE public.user_role ADD VALUE IF NOT EXISTS 'keuangan';
