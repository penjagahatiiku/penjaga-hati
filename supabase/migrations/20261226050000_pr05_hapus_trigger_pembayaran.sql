-- PR-05 Fase 0: hapus trigger trg_orders_payment_before_mitra dari repo.
--
-- Keputusan rencana finishing (Tugas 0.5): trigger dihapus, bukan dipasang
-- ke produksi. Alasan:
--   * Bukti live 26 Des 2026: trigger TIDAK hidup di produksi, booking
--     berjalan karena itu. Memasangnya sekarang mematahkan booking HEAD
--     yang mengisi mitra_id di awal untuk pilihan manual customer
--     (apps/web/src/features/booking/create.ts).
--   * Aturan "penugasan aktif hanya sesudah pembayaran terverifikasi"
--     ditegakkan di server: assignMitraAction menolak bila belum ada
--     pembayaran verified, dan dispatch Fase 4 berjalan sesudah verifikasi.
--   * Model segmen Fase 1 menugaskan per segmen lewat server action + CAS,
--     bukan trigger baris orders.
-- Migrasi ini idempotent: di produksi trigger memang tidak ada, di staging
-- yang menjalankan rantai migrasi penuh trigger akan terhapus di sini.
DROP TRIGGER IF EXISTS trg_orders_payment_before_mitra ON public.orders;
DROP FUNCTION IF EXISTS public.enforce_payment_before_mitra_assignment();
