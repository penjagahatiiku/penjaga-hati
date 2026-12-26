# Keputusan Pemilik yang Masih Terbuka (PR-36)

Satu dokumen untuk semua keputusan yang menunggu pemilik sebelum soft
launching. Isi tanggal dan keputusan di tiap baris; yang kosong berarti
belum diputuskan dan gerbangnya belum lolos.

## Wajib sebelum menerima uang pelanggan

- [ ] Rotasi password admin, owner, mitra yang terekspos di chat, dan MFA staf.
- [ ] Deploy kode lalu migrasi PR-01 sampai PR-06 berurutan, assertion staging hijau.
- [ ] Staging Supabase dibuat, env preview terpisah, tidak ada secret produksi di staging.
- [ ] Pembersihan data fiktif produksi dengan skrip PR-36 sesudah backup.
- [ ] Metode pembayaran launching: transfer manual atau payment gateway, rekening atas nama PT.
- [ ] Aturan batal dan refund final, termasuk batas waktu dan biaya gateway siapa menanggung.
- [ ] SLA verifikasi pembayaran dan penugasan, nama admin piket, jam layanan.
- [ ] Area layanan dan daftar rumah sakit nyata, mitra terverifikasi siap tugas.
- [ ] Teks syarat, privasi, refund disetujui tim hukum, identitas PT tampil publik.
- [ ] Alert health sampai ke admin piket dan restore backup terbukti.

## Keputusan produk yang bisa menyusul

- [ ] Tangga harga final di luar patokan Rp119.000 per 8 jam.
- [ ] Faktor malam, hari libur, permintaan mendadak, biaya layanan aplikasi.
- [ ] Tier mitra difungsikan atau tetap disembunyikan.
- [ ] Batas jarak dispatch dan kuota segmen per mitra.
- [ ] Arah visual final redesign dan foto mitra nyata berizin.
- [ ] Email domain dan kontak resmi, HTTPS paksa dan HSTS di platform.
- [ ] Secret EXPO_TOKEN untuk build mobile dan izin workflows GitHub.

## Pengecualian go/no-go yang diterima tertulis

Tulis di sini bila ada kriteria go yang belum terpenuhi tetapi pemilik
tetap memutuskan jalan, lengkap dengan risiko dan tanggal tinjau ulang.
Tanpa tulisan ini, kriteria yang belum terpenuhi berarti no-go.

- (belum ada)
