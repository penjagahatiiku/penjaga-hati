# ADR-0001 — Rumus sistem: manual-only payment, pilih mitra langsung, kredit di Completed

Tanggal: 2026-12-22. Status: diterima (grill user, sesi 2c74f8e6). Detail rumus: artifact sesi `rumus-final.md`.

## Konteks

Penjaga Hati berjalan dengan dua jalur pembayaran (manual bukti transfer + Midtrans), penugasan mitra pilih langsung tanpa fallback sistematis, dan paritas web/mobile yang belum sama untuk uang. Sistem setara yang terbukti dari web (Homage, Papa, Care.com, CareLinx, LoveCare) tidak memakai escrow milestone; yang terbukti adalah gate payout di Completed (Homage) dan laporan harian (LoveCare), strike mitra (Homage), serta kompensasi batal <24 jam sebesar jam pertama (Homage).

## Keputusan

1. **Pembayaran manual saja.** Bukti transfer diverifikasi admin terhadap mutasi bank. Midtrans dimatikan (tombol dan rute) sampai terhubung resmi ke bank. Keputusan bisnis user, mengoverride rekomendasi teknis sebelumnya.
2. **Booking memilih mitra langsung.** Bila mitra menolak atau SLA accept (setting, default 30 menit) lewat, order masuk antrean admin terlihat untuk ditugaskan ulang. Auto-dispatch dan open pool ditunda ke spec Fase C.
3. **Komisi snapshot.** `commission_rate` dibekukan per order saat booking; `mitra_earnings` dihitung sekali dan tidak berubah.
4. **Kredit saldo sekali di Completed** lewat RPC `complete_order_transaction` (service role). Tidak ada escrow milestone di sesi ini.
5. **Strike mitra.** Tolak lewat SLA, batal <24 jam sebelum jadwal, dan no-show = 1 strike. Tiga strike dalam 12 minggu = suspend, admin yang mengaktifkan kembali. Bukti medis/kematian keluarga (≤48 jam) membatalkan strike lewat waiver admin.
6. **Refund.** Persen setting dari jumlah terverifikasi; batal <24 jam sebelum jadwal dikurangi kompensasi jam pertama; sedang jalan memakai prorata jam tersisa. Eksekusi tetap manual lewat bank.
7. **Dispute diputus admin** dari aplikasi dengan catatan; putusan tercatat di audit log.

## Konsekuensi

- Verifikasi manual tetap bottleneck operasional dan risiko struk palsu ditanggung proses pencocokan mutasi, bukan gateway.
- Mobile wajib memakai jalur server ber-service-role untuk booking snapshot dan completion; RPC keuangan tidak dibuka ke `authenticated`.
- SLA hanya bermakna bila cron produksi jalan per menit (Cloudflare Cron Trigger). Tanpa pemicu terjadwal, SLA tidak ditegakkan.
- Level mitra, escrow, dan auto-dispatch adalah pekerjaan spec terpisah (Fase C), bukan bagian ADR ini.
