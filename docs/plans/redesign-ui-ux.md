# Plan: Redesign UI/UX Penjaga Hati (Figma-first)

Tujuan: redesign halaman web (pelanggan, mitra, admin) + selaraskan mitra mobile. Bukan sekadar tema: penempatan tombol, alur fitur, kelengkapan fungsi per role, aksesibilitas.

Batas keras (tidak berubah):
- Alur uang tetap manual sampai DOKU diterima user. Tidak ada checkout gateway di desain.
- Rumus ADR-0001 tetap: booking pilih mitra langsung ATAU auto-dispatch, SLA timeout existing, saldo kredit di completed.
- Fitur existing tidak hilang; yang kurang ditambah sebagai komponen/celah yang ditandai, bukan dikarang sebagai sudah ada.
- Otomatisasi mitra Fase A saja (keputusan user 24 Des 2026): satu tombol pintar per langkah + GPS foreground sebagai pemicu penonjolan tombol + pengingat terjadwal. BUKAN 0 klik penuh: foto tiba/progres dan selesai tetap aksi mitra (bukti). Background GPS/geofence Fase B ditunda.

Langkah dan bukti:
1. Fondasi desain Figma: variabel token (brand navy/evergreen/alpine dari globals.css, skala spasi, radius), text styles. Bukti: screenshot halaman fondasi.
2. Layar pelanggan: direktori mitra (kartu trust: foto, badge verifikasi+sertifikasi, spesialisasi, rating kontekstual) -> booking wizard + ringkasan kebijakan -> tracking. Bukti: screenshot tiap layar.
3. Layar mitra: dashboard "Hari Ini" (toggle Aktif besar + GPS status di atas) -> kartu tawaran (countdown bar + bayaran bersih + jarak) -> detail tugas (satu aksi primer berurutan + navigasi RS) -> pendapatan. Bukti: screenshot.
4. Layar admin: dashboard antrean-aksi di atas -> tabel pesanan -> detail (posisi mitra + SLA sejajar penetapan). Bukti: screenshot.
5. Implementasi per layar setelah desain disetujui user: port ke komponen existing, token CSS disamakan dengan variabel Figma. Bukti per layar: typecheck + build + screenshot visual web.

Kriteria selesai desain: semua layar prioritas ada di file Figma, kontras lolos (teks 4.5:1), target sentuh >=44px, tidak ada gradasi ungu/default slop (gerbang antislop: headline solid, ikon SVG tunggal, tanpa bukti karangan), pengguna menyetujui sebelum kode disentuh.
