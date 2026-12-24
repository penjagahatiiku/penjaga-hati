# Redesign V2 — folder terpisah, belum dipakai produksi

Folder ini adalah arena redesign. Aplikasi produksi di `apps/web` dan `apps/mobile` TIDAK mengimpor apa pun dari folder ini sampai redesign disetujui dan dipindahkan secara eksplisit per layar.

Struktur:
- `shared/` — token, fondasi fokus/gerak, komponen kecil bersama (target setelah pindah disalin menjadi komponen produksi).
- `web/pelanggan/` — Beranda, Direktori, Booking, Tracking (web responsif).
- `web/mitra/` — Dashboard Hari Ini, Daftar Pesanan, Detail Tugas, Pendapatan, Profil.
- `web/admin/` — Dashboard antrean, Pesanan, Verifikasi, Mitra & RS, Paket, Sengketa, Laporan.
- `web/owner/` — Keuangan, Pesanan, Mitra, Pengguna, Admins.
- `mobile/pelanggan/` — layar HP pelanggan saja.
- `mobile/mitra/` — layar HP mitra saja. Admin/Owner tidak ada di mobile.

 status: `MitraOnlineCard.tsx` di folder ini adalah salinan hasil kerja yang sempat diterapkan ke produksi lalu dikembalikan (revert). Jangan impor dari sini ke produksi sebelum review.

Aturan pindah ke produksi (per layar, atas persetujuan user):
1. Salin komponen ke lokasi produksi yang sesuai, sesuaikan import.
2. Typecheck + lint + test + build hijau.
3. Deploy terpisah. Jangan pindah sekaligus semua layar.
