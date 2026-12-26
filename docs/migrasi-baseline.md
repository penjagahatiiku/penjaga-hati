# Baseline Migrasi dan Drift Repo–Produksi

Ditulis 26 Desember 2026 (PR-05 Fase 0). Dokumen ini mencatat drift apa
adanya. Ia **tidak** mengklaim migrasi lama sudah jalan; penandaan baseline
hanya boleh dilakukan pemilik sesudah bukti inventarisasi, langkahnya di
bagian terakhir.

## Fakta bukti live 26 Desember 2026

Query read-only pemilik ke produksi menunjukkan:

- `supabase_migrations.schema_migrations` hanya berisi **5 versi tercatat**:
  `20261219000000`, `20261218230000`, `20261218220000`, `20261123101407`,
  `20261123095127`. Dua versi terakhir bahkan tidak punya file padanan di
  repo dengan nama itu.
- Fitur yang migrasinya bertanggal 22 Desember 2026 (auto-dispatch, kolom
  exhausted, strike mitra) **sudah hidup di produksi** walaupun tidak
  tercatat. Artinya migrasi diterapkan manual di luar pencatatan.
- Trigger `trg_orders_payment_before_mitra` dari migrasi
  `20261114170000_payment_proof_and_approval_workflow.sql` **tidak hidup**
  di produksi. PR-05 menghapusnya dari repo (keputusan rencana Tugas 0.5);
  gerbang "penugasan sesudah pembayaran terverifikasi" ditegakkan server
  action penugasan dan dispatch, bukan trigger.
- RLS aktif 27/27 tabel, harden grants terpasang, bucket `payment_proofs`
  dan `mitra_documents` privat. Jadi sebagian isi migrasi lama memang
  hidup, hanya catatannya yang bolong.

## Inventaris file migrasi repo

50 file di `supabase/migrations/` per PR-05, dari `001_add_missing_tables`
sampai `20261226050000_pr05_hapus_trigger_pembayaran`. Nama lama tidak
berformat timestamp Supabase (`001_`, `20260815_session5_`, dan sejenisnya);
Supabase CLI mengurutkan berdasarkan awalan versi, jadi file lama itu tidak
akan pernah tercatat rapi apa adanya. Jangan mengganti nama file lama
sembarangan: urutan dan isi rantai harus dibuktikan dulu di staging kosong
(PR-06), karena sebagian migrasi lama saling menimpa policy dan seed data
tes (`002_seed_test_data.sql`) tidak boleh ikut ke produksi.

## Aturan mulai sekarang

1. Migrasi baru selalu file bertimestamp `YYYYMMDDHHMMSS_nama.sql`,
   idempotent sebisa mungkin, satu masalah per file.
2. Migrasi dijalankan lewat Supabase CLI (`supabase db push`) ke staging
   dulu, assertion SQL hijau, baru produksi. Dilarang mengubah database
   manual tanpa file; itu akar drift ini.
3. PR-01 sampai PR-05 adalah migrasi baru biasa: jalankan dan tercatat
   normal, **jangan** ditandai baseline kecuali sudah benar-benar
   dijalankan pemilik dan assertion-nya hijau.

## Cara pemilik menandai baseline (sesudah staging PR-06 hidup)

Baseline hanya untuk migrasi lama yang **terbukti hidup** di produksi dari
inventarisasi skema (tabel, kolom, policy, fungsi, trigger dibandingkan
satu-satu), bukan berdasarkan tanggal file.

1. Di staging kosong, jalankan seluruh rantai migrasi repo. Catat file yang
   gagal; itu daftar perbaikan rantai, bukan untuk ditandai.
2. Bandingkan skema staging hasil rantai dengan skema produksi
   (query inventarisasi read-only: `pg_policies`, `pg_proc`, `pg_trigger`,
   `information_schema.columns`, `storage.buckets`).
3. Untuk tiap versi lama yang isinya terbukti sama-sama hidup di produksi,
   tandai tercatat tanpa menjalankan ulang:

   ```sh
   supabase migration repair --status applied <versi>
   ```

   Jalankan satu versi sekali, catat di dokumen ini versi mana, buktinya
   apa, tanggal, dan siapa yang menandai.
4. Versi yang isinya belum hidup atau berbeda: jangan ditandai. Buat
   migrasi penyesuaian baru bertimestamp yang membawa produksi ke keadaan
   repo, uji di staging, baru jalankan.
5. Selesai bila `supabase migration list` menunjukkan daftar lokal dan
   tercatat sama, dan query bukti Fase 0 hijau.

Sampai langkah itu selesai, status jujurnya: **riwayat migrasi belum rapi,
drift terdokumentasi, migrasi baru tetap tercatat normal.**
