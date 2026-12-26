# Keamanan Akun dan MFA: Langkah Pemilik (PR-26)

Bagian repo sudah dikerjakan di PR-26: lupa kata sandi dan atur ulang
lewat Supabase, tampil sandi, konfirmasi kata sandi register,
kebijakan kata sandi minimum 10 karakter huruf dan angka, rate limit
login lokal di perangkat ditambah batas server yang sudah ada,
suspend mencabut sesi, halaman MFA TOTP, dan gerbang MFA area staf.

Yang tersisa hanya bisa dikerjakan pemilik di Supabase Dashboard dan
akun masing-masing peran. Kerjakan satu peran bergantian dengan sesi
cadangan terbuka, supaya tidak terkunci dari akun sendiri.

## 1. Aktifkan MFA TOTP di Supabase Dashboard

API MFA sudah tersedia di supabase-js versi terpasang, tetapi faktor
TOTP harus diizinkan di project.

1. Supabase Dashboard, project produksi, Authentication.
2. Buka pengaturan Multi-Factor Authentication, aktifkan faktor
   **TOTP (authenticator app)**. Nama menu bisa berbeda antarversi
   dashboard, cari "MFA" atau "Multi-Factor".
3. Jangan aktifkan faktor Phone kecuali siap biaya SMS dan nomor
   pengirim. Jalur repo hanya memakai TOTP.
4. Uji dulu di staging bila ada, atau dengan satu akun admin uji.

Sesudah aktif, tiap admin dan owner:

1. Masuk seperti biasa. Login peran staf sekarang melewati
   `/auth/mfa`.
2. Pilih **Aktifkan MFA**, pindai kode QR dengan aplikasi
   autentikator, masukkan kode 6 angka.
3. Simpan kunci manual yang tampil di tempat aman terpisah dari HP,
   untuk keadaan HP hilang.
4. Keluar, masuk lagi, dan pastikan kode diminta sebelum dashboard
   staf terbuka. Area `/admin` dan `/owner` menolak sesi staf yang
   sudah mendaftar MFA tetapi belum memasukkan kode.

Urutan aman: owner terakhir, sesudah satu admin terbukti bisa masuk
dengan MFA. Selama MFA belum diaktifkan di dashboard, halaman MFA
menjelaskan keadaan itu dan staf tetap bisa lanjut ke dashboard,
jadi tidak ada yang terkunci oleh kode ini.

Bila autentikator hilang: pemilik menghapus faktor MFA pengguna itu
dari Supabase Dashboard (Authentication, Users, pilih pengguna,
faktor MFA), lalu pengguna mendaftar ulang. Jangan membagikan kode
atau kunci manual lewat chat.

## 2. Samakan kebijakan kata sandi di dashboard

Kebijakan repo: minimal 10 karakter, mengandung huruf dan angka,
ditegakkan di register dan atur ulang kata sandi.

1. Supabase Dashboard, Authentication, Policies atau Password
   settings.
2. Minimum password length: **10**.
3. Password requirements: pilih yang mensyaratkan huruf dan angka
   bila tersedia.
4. Aktifkan perlindungan kata sandi bocor (leaked password
   protection) bila plan mendukung.

Kata sandi lama yang lebih lemah tetap bisa masuk sampai diganti.
Karena password peran pernah terkirim lewat chat dan lemah, rotasi
wajib: admin dulu, lalu owner, lalu mitra, satu per satu lewat
halaman lupa kata sandi, dan jangan kirim kata sandi baru lewat chat.

## 3. Redirect URL untuk tautan atur ulang

1. Supabase Dashboard, Authentication, URL Configuration.
2. Site URL: `https://penjaga-hati.com`.
3. Redirect URLs tambahkan:
   - `https://penjaga-hati.com/auth/atur-ulang-password`
   - `https://penjaga-hati.com/auth/callback`
   - URL preview atau staging yang dipakai, satu per satu, jangan
     pola wildcard longgar.
4. Uji: minta tautan dari `/auth/lupa-password` dengan email akun
   uji, buka tautannya, ganti kata sandi, masuk dengan kata sandi
   baru, dan pastikan kata sandi lama ditolak.
5. Periksa templat email reset password di Authentication, Email
   Templates: bahasa Indonesia, menyebut PT Penjaga Hati Indonesia,
   dan tidak menjanjikan jam dukungan yang belum diputuskan.

Pesan halaman lupa kata sandi sengaja sama ada atau tidak ada akun,
supaya tidak bisa dipakai memeriksa email terdaftar. Jangan mengubah
pesan itu menjadi "email tidak ditemukan".

## 4. Suspend mencabut sesi

Perilaku sekarang: suspend pengguna, mitra, atau admin dari halaman
admin dan owner mengubah status nonaktif, menyinkronkan status ke
app_metadata, dan memasang ban Supabase Auth. Request berikutnya
pengguna itu ditolak middleware dan cookie sesinya dihapus, refresh
token dan login baru ditolak ban. Mengaktifkan kembali mencabut ban
dan memulihkan status.

Uji di staging: masuk sebagai pengguna uji, suspend dari akun admin
di browser lain, muat ulang halaman pengguna uji, dan pastikan
terlempar ke halaman masuk dengan pesan akun dinonaktifkan.

## 5. Rate limit login

Dua lapisan berjalan bersamaan:

- Server: batas percobaan gagal per email yang sudah ada di login
  action.
- Lokal: form masuk di perangkat yang sama dikunci 15 menit sesudah
  5 kegagalan dalam 15 menit, disimpan di browser perangkat itu.

Lapisan lokal bisa dihapus pengguna dengan membersihkan data
browser, jadi ia pelambat tebakan dari satu perangkat, bukan
pengganti batas server. Captcha login dan register belum dipasang;
keputusan penyedia captcha dan kuncinya ada di pemilik bila serangan
bot terbukti datang.

## Test penerimaan

1. Lupa kata sandi mengirim tautan, kata sandi baru berlaku, kata
   sandi lama ditolak, tautan kedaluwarsa menawarkan tautan baru.
2. Register menolak kata sandi di bawah kebijakan dan konfirmasi
   yang tidak sama. Tombol tampil sandi bekerja di login dan register.
3. Lima kegagalan login berurutan mengunci form di perangkat itu.
4. Akun tersuspend kehilangan akses tanpa menunggu login ulang.
5. Admin dan owner yang sudah mendaftar MFA tidak bisa membuka area
   staf sebelum memasukkan kode autentikator.
