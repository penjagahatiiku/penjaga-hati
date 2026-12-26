# Langkah Pemilik: HTTPS, Redirect www, HSTS, dan Email Domain (PR-25)

Dokumen ini langkah yang hanya bisa dikerjakan pemilik di Cloudflare
dan penyedia email. Bagian repo sudah dikerjakan di PR-25: Open Graph
dan Twitter metadata, JSON-LD Organization, sitemap halaman publik,
robots, dan `/.well-known/security.txt`.

Domain: `penjaga-hati.com`. Urutan di bawah disengaja: HTTPS dulu,
redirect sesudahnya, HSTS paling akhir dan bertahap. HSTS yang salah
bisa mengunci subdomain, jadi jangan melompat ke tahap akhir.

## 1. HTTPS paksa (Always Use HTTPS)

Bukti audit: HTTP masih menjawab 200 tanpa redirect, jadi tautan lama
dan ketikan manual bisa membuka situs tanpa enkripsi.

1. Cloudflare Dashboard, pilih zona `penjaga-hati.com`.
2. SSL/TLS, Edge Certificates, aktifkan **Always Use HTTPS**.
3. SSL/TLS, Overview, pastikan mode enkripsi **Full (strict)** bila
   origin punya sertifikat valid. Bila situs jadi error 526, turunkan
   sementara ke Full dan perbaiki sertifikat origin dulu.
4. Uji dari terminal atau browser mode privat:
   - `http://penjaga-hati.com` harus redirect 301 atau 302 ke
     `https://penjaga-hati.com`.
   - `https://penjaga-hati.com` harus membuka beranda normal.

Rollback: matikan Always Use HTTPS. Tidak ada perubahan repo.

## 2. Redirect www ke apex

Bukti audit: `www.penjaga-hati.com` adalah duplikat situs, memecah
indeks mesin pencari dan tautan yang dibagikan.

1. Cloudflare Dashboard, Rules, Redirect Rules, buat rule baru.
2. Nama: `www ke apex`.
3. Kondisi: Hostname equals `www.penjaga-hati.com`.
4. Aksi: Dynamic redirect, status **301**, URL tujuan
   `concat("https://penjaga-hati.com", http.request.uri.path)`,
   pertahankan query string (preserve query string: on).
5. Pastikan record DNS `www` ada dan proxied (awan oranye), misalnya
   CNAME ke `penjaga-hati.com`. Tanpa record proxied, rule tidak jalan.
6. Uji: `https://www.penjaga-hati.com/faq` harus berakhir di
   `https://penjaga-hati.com/faq` dengan satu redirect.

Rollback: nonaktifkan rule. Canonical di repo sudah menunjuk apex,
jadi tidak ada yang perlu diubah di kode.

## 3. HSTS bertahap

HSTS memaksa browser selalu memakai HTTPS untuk domain ini selama
`max-age` detik. Sekali browser menerima HSTS panjang, HTTP dan
sertifikat rusak tidak bisa diabaikan pengguna. Karena itu naikkan
bertahap dan berhenti bila ada subdomain yang belum HTTPS.

Prasyarat sebelum tahap 1:

- Langkah 1 dan 2 di atas sudah jalan dan teruji.
- Daftar semua subdomain yang dipakai (misalnya `www`, dan subdomain
  lain bila ada) dan pastikan semuanya menjawab HTTPS valid.
- Tidak ada layanan HTTP saja di subdomain mana pun.

Tahap 1, uji seminggu. Cloudflare SSL/TLS, Edge Certificates, HTTP
Strict Transport Security (HSTS), Enable:

- Max Age Header: **1 month** dulu bila pilihan 1 minggu tidak ada,
  atau atur manual `max-age=604800` lewat Transform Rule bila ingin
  lebih pendek.
- Include Subdomains: **off** dulu.
- Preload: **off**. Jangan aktifkan preload pada tahap ini.
- No-Sniff Header: on.

Uji: respons `https://penjaga-hati.com` memuat header
`Strict-Transport-Security`. Situs, login, dan booking tetap normal
selama seminggu.

Tahap 2, sesudah seminggu tanpa masalah dan semua subdomain HTTPS:

- Max Age Header: **6 months** atau **12 months**
  (`max-age=31536000`).
- Include Subdomains: **on**, hanya bila prasyarat subdomain terpenuhi.
- Preload: tetap **off** sampai pemilik memutuskan sadar. Preload
  memasukkan domain ke daftar bawaan browser dan pencabutannya lama,
  jadi keputusan terpisah sesudah HSTS stabil berbulan-bulan.

Rollback: matikan HSTS di Cloudflare. Browser yang sudah menerima
header tetap memaksa HTTPS sampai max-age habis, itulah alasan tahap
awal dibuat pendek.

Catatan repo: header keamanan lain (nosniff, frame, referrer,
permissions, CSP) sudah diatur di `apps/web/next.config.ts`. HSTS
sengaja tidak ditambah di repo supaya pemilik mengendalikan tahapnya
dari Cloudflare. Bila suatu hari HSTS dipindah ke repo, hapus dari
Cloudflare supaya tidak dobel.

## 4. Email domain: SPF, DKIM, DMARC

Bukti audit: belum ada MX, SPF, dan DMARC, kontak masih Gmail.
Target alamat: `cs@penjaga-hati.com`, `privasi@penjaga-hati.com`,
dan `keamanan@penjaga-hati.com`. Nama final menunggu keputusan
pemilik; langkah di bawah sama untuk nama apa pun.

1. Pilih penyedia email domain (misalnya Google Workspace, Zoho Mail,
   atau Cloudflare Email Routing untuk terima saja). Email Routing
   saja tidak cukup untuk mengirim dengan DKIM atas nama domain,
   jadi untuk CS yang membalas pelanggan pilih penyedia kotak surat.
2. Tambahkan record MX sesuai petunjuk penyedia di DNS Cloudflare.
   Hapus MX lama yang bertentangan.
3. SPF: satu record TXT di apex, gabungan semua pengirim sah, contoh
   bentuknya (ganti dengan nilai penyedia):
   `v=spf1 include:_spf.google.com ~all`
   Hanya boleh ada satu record SPF. Mulai dengan `~all` (softfail),
   naikkan ke `-all` sesudah seminggu tanpa email sah yang gagal.
4. DKIM: aktifkan di panel penyedia, tambahkan record TXT atau CNAME
   selector yang diberikan penyedia, lalu verifikasi di panel sampai
   statusnya aktif. Tiap penyedia pengirim punya selector sendiri.
5. DMARC: record TXT di `_dmarc.penjaga-hati.com`, mulai dari mode
   pantau:
   `v=DMARC1; p=none; rua=mailto:keamanan@penjaga-hati.com; adkim=s; aspf=s`
   Sesudah 2 sampai 4 minggu laporan bersih, naikkan bertahap
   `p=quarantine; pct=25`, lalu `pct=100`, terakhir `p=reject`.
   Jangan langsung `p=reject` sebelum SPF dan DKIM terbukti selaras,
   email sah bisa ikut tertolak.
6. Uji kirim dan terima:
   - Kirim dari `cs@` ke Gmail dan Yahoo pribadi, balas dari sana.
   - Periksa header pesan masuk: SPF pass, DKIM pass, DMARC pass.
   - Pastikan tidak masuk spam pada uji dasar.
7. Sesudah email domain jalan:
   - Perbarui kontak di footer dan halaman legal dari Gmail ke email
     domain, dan isi alamat email resmi yang sekarang masih
     "Menunggu keputusan pemilik" di `apps/web/src/lib/legal.ts`.
   - Ganti `Contact` di `apps/web/src/app/.well-known/security.txt/route.ts`
     ke `mailto:keamanan@penjaga-hati.com` dan perbarui `Expires`.
   - Putuskan jam layanan, lalu isi di halaman legal dan FAQ.

Rollback: DMARC turunkan kembali ke `p=none`, SPF kembali ke `~all`.
Jangan menghapus MX saat kotak surat sudah dipakai menerima email
pelanggan.

## Test penerimaan gabungan

1. `http://penjaga-hati.com` dan `https://www.penjaga-hati.com`
   berakhir di `https://penjaga-hati.com` dengan redirect.
2. Header `Strict-Transport-Security` ada pada respons HTTPS apex.
3. Tautan beranda dibagikan ke WhatsApp menampilkan judul, deskripsi,
   dan gambar logo yang benar.
4. `https://penjaga-hati.com/sitemap.xml` hanya memuat beranda,
   tentang, FAQ, syarat, privasi, refund.
5. `https://penjaga-hati.com/.well-known/security.txt` terbaca teks
   polos dengan kontak yang aktif.
6. Email domain terkirim dan diterima, SPF DKIM DMARC pass.
