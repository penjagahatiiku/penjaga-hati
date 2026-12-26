-- Pembersihan data fiktif tes produksi (PR-36). DIJALANKAN PEMILIK.
-- Semua pelanggan lama adalah fiktif untuk tes (keputusan pemilik
-- 26 Des 2026). Skrip ini TIDAK menghapus apa pun sampai pemilik
-- mengubah penanda di Bagian 2 secara sadar.
--
-- Urutan aman: backup dulu, Bagian 1 pratinjau hitungan, periksa
-- angkanya masuk akal, baru Bagian 2 dalam satu transaksi, lalu
-- Bagian 3 verifikasi sesudah. Bila ada angka yang tidak dikenal,
-- berhenti dan tanya, jangan lanjut.

-- ============================================================
-- BAGIAN 1: PRATINJAU (hanya membaca)
-- ============================================================
select 'orders' as tabel, count(*) as baris from orders
union all select 'payments', count(*) from payments
union all select 'order_segments', count(*) from order_segments
union all select 'order_timeline', count(*) from order_timeline
union all select 'order_photos', count(*) from order_photos
union all select 'reviews', count(*) from reviews
union all select 'mitra_ledger', count(*) from mitra_ledger
union all select 'mitra_withdrawals', count(*) from mitra_withdrawals
union all select 'order_cancellations', count(*) from order_cancellations
union all select 'push_outbox', count(*) from push_outbox;

-- Pesanan berlabel tes yang dikenal dari audit 26 Des:
select id, order_number, status, total_amount, created_at
from orders
where order_number = 'PGH-20264247A067'
   or patient_name ilike '%TEST-AUDIT%'
   or order_notes ilike '%TEST-AUDIT%';

-- ============================================================
-- BAGIAN 2: PENGHAPUSAN (terkunci)
-- Ubah 'JANGAN_HAPUS' menjadi 'HAPUS_DATA_TES' hanya sesudah backup
-- dan pratinjau diperiksa. Transaksi dibatalkan otomatis bila penanda
-- tidak cocok.
-- ============================================================
begin;

do $$
declare penanda text := 'JANGAN_HAPUS';
begin
  if penanda <> 'HAPUS_DATA_TES' then
    raise exception 'Penanda belum diubah pemilik. Tidak ada yang dihapus.';
  end if;
end $$;

-- Anak dulu, induk kemudian. Hanya data transaksi fiktif; akun staf,
-- rumah sakit nyata, dan paket layanan tidak disentuh skrip ini.
delete from order_photos;
delete from order_timeline;
delete from reviews;
delete from order_cancellations;
delete from mitra_ledger;
delete from mitra_withdrawals;
delete from payments;
delete from order_segments;
delete from push_outbox;
delete from orders;

-- Saldo mitra kembali nol karena ledger fiktif sudah kosong.
update mitras set balance = 0;

commit;

-- ============================================================
-- BAGIAN 3: VERIFIKASI SESUDAH (hanya membaca)
-- Semua hitungan transaksi harus 0, statistik publik mulai dari nol
-- yang jujur, omzet owner Rp0 sampai pesanan sungguhan pertama.
-- ============================================================
select 'orders' as tabel, count(*) as baris from orders
union all select 'payments', count(*) from payments
union all select 'order_segments', count(*) from order_segments
union all select 'reviews', count(*) from reviews
union all select 'mitra_ledger', count(*) from mitra_ledger;
