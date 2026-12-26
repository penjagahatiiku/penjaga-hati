# Staging Terpisah Penjaga Hati

Ditulis 26 Desember 2026 (PR-06 Fase 0). Tujuan: transaksi tes tidak lagi
menyentuh produksi. Project staging dibuat **pemilik**; dokumen ini panduan
langkahnya. Tidak ada secret asli di repo dan tidak ada yang perlu dikirim
lewat chat.

## 1. Pemilik membuat project Supabase staging

1. Di dashboard Supabase, buat project baru bernama jelas, misalnya
   `penjaga-hati-staging`, region sama dengan produksi, tier gratis cukup.
2. Catat project ref staging dan pastikan berbeda dari produksi. Setiap
   perintah CLI berikutnya wajib menyebut ref ini; berhenti bila ragu.
3. Di repo lokal: `supabase link --project-ref <ref-staging>`, lalu
   `supabase db push` untuk menjalankan rantai migrasi. Catat file migrasi
   lama yang gagal di staging kosong; itu bahan perbaikan rantai dan
   baseline (`docs/migrasi-baseline.md`), bukan alasan mengubah produksi
   manual.
4. Seed fiktif: jalankan `supabase/seed-staging.sql` di SQL editor staging
   sesudah migrasi hijau. Semua baris berlabel `TEST-STAGING`. Seed lama
   `supabase/seed-legacy-test-data.sql` adalah arsip, jangan dipakai.
5. Buat akun tes per peran (customer, mitra, admin, owner) lewat dashboard
   Auth **staging** dengan email fiktif dan password khusus staging yang
   tidak dipakai di mana pun. Jangan memakai password produksi.

## 2. Env preview

Deployment preview web menunjuk staging, produksi tetap menunjuk produksi.
Nama variabel mengikuti `apps/web/.env.example` dan
`apps/mobile/.env.example`; nilai staging diisi pemilik di secret manager
platform deploy, bukan di repo:

| Variabel | Preview/staging | Catatan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL project staging | Bukan URL produksi |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key staging | Publik menurut desain |
| `SUPABASE_SERVICE_ROLE_KEY` | service role staging | Rahasia, hanya server |
| `NEXT_PUBLIC_APP_URL` | URL preview | Untuk callback dan tautan |
| `CRON_SECRET` | nilai acak khusus staging | Cron staging tidak menembak produksi |
| `FONNTE_TOKEN` | kosong | WA staging mati, tidak mengirim ke nomor nyata |
| `MIDTRANS_*` | kosong/sandbox | Pembayaran staging tidak memakai uang nyata |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | staging | Build mobile tes saja |
| `EXPO_PUBLIC_WEB_URL` | URL preview | Bukan penjaga-hati.com |

Aturan keras: tidak ada secret produksi di staging, tidak ada secret
staging di produksi, dan nama project tampil jelas di dashboard sebelum
menjalankan SQL apa pun.

## 3. Checklist assertion Fase 0 di staging

Sesudah migrasi PR-01 sampai PR-05 terpasang di staging, jalankan berurutan
di SQL editor staging. Semua harus berakhir `OK`; satu saja gagal berarti
berhenti, catat pesannya, jangan lanjut ke produksi.

- [ ] `supabase/tests/pr01_policy_publik_mitra_assertions.sql`
- [ ] `supabase/tests/pr02_kunci_view_rpc_assertions.sql`
- [ ] `supabase/tests/pr03_bucket_order_photos_assertions.sql`
- [ ] `supabase/tests/pr04_reviews_grant_pendukung_assertions.sql`
- [ ] `supabase/tests/pr05_baseline_trigger_assertions.sql`

Lalu uji manual per peran di preview: direktori mitra tampil, booking
customer sampai unggah bukti, admin verifikasi dan tugaskan, mitra unggah
foto tahap, customer melihat foto dan timeline, ulasan tampil dan ulasan
hidden tidak terbaca publik. Statistik produksi tidak berubah selama tes.

## 4. Urutan deploy ke produksi sesudah staging hijau

Kode dulu, baru migrasi, lalu assertion yang sama di produksi oleh pemilik
(PR-03 paling sensitif urutannya). Rollback tidak mengembalikan policy,
view, RPC, atau bucket publik; layar yang patah diperbaiki jalurnya.
