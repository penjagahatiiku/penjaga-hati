# Monitoring, Alert, dan Backup Restore Teruji (PR-35)

## Yang sudah ada di repo

- `GET /api/health`: memeriksa database terjangkau dan hitungan antrean
  yang butuh manusia (pembayaran pending lewat SLA 60 menit, segmen
  exhausted menunggu admin, penarikan mitra menunggu). Status `ok`,
  `attention`, atau HTTP 503 `error`. Tanpa data pasien.
- Log error terstruktur satu baris JSON lewat
  `apps/web/src/utils/server/structuredLog.ts`, kunci sensitif dibuang.
- Notifikasi admin untuk antrean exhausted dan eskalasi serah terima
  sudah ada dari PR-17 dan PR-18.

## Langkah pemilik memasang alert

1. Pasang pemantau uptime gratis (mis. UptimeRobot atau Better Stack)
   ke `https://penjaga-hati.com/api/health`, interval 5 menit,
   alert ke WhatsApp atau email admin piket bila HTTP bukan 200.
2. Alert antrean: periksa `status: attention` dari respons health
   minimal dua kali sehari pada jam layanan, atau pasang pemantau
   kata kunci pada isi respons. Pembayaran pending lewat SLA dan
   segmen exhausted tidak boleh menunggu sampai besok.
3. Cron auto-complete: pantau riwayat workflow GitHub Actions-nya;
   dua kegagalan beruntun berarti eskalasi ke admin piket hari itu juga.
4. Error server: baca log platform deploy (Cloudflare atau Vercel)
   dengan filter `"level":"error"`. Sentry hanya bila DSN dipasang
   pemilik dan persetujuan data di kebijakan privasi menyebutnya.
5. Uji alert sungguhan: matikan sementara satu pemantau atau buat
   pembayaran tes di staging lewat SLA, buktikan alert sampai ke
   manusia dan dicatat jamnya. Alert yang belum pernah berbunyi
   dianggap belum ada.

## Backup dan uji restore

Backup terjadwal saja tidak cukup; restore harus terbukti.

1. Aktifkan backup harian Supabase produksi dan catat retensinya.
2. Di staging kosong, restore backup produksi terakhir memakai
   panduan resmi Supabase, atau `pg_dump` dan `pg_restore` dari mesin
   pemilik. Jangan restore ke produksi untuk latihan.
3. Sesudah restore di staging, jalankan assertion RLS PR-34 dan
   hitung baris tabel inti (orders, payments, mitras, order_segments)
   bandingkan dengan catatan saat backup diambil.
4. Login satu peran di staging hasil restore dan buka satu pesanan.
5. Catat bukti: tanggal backup, tanggal restore, durasi, hitungan
   baris, hasil assertion, siapa yang menjalankan. Ulangi tiap bulan
   dan sesudah perubahan skema besar.

## Checklist bukti sebelum soft launching

- [ ] Health endpoint 200 di produksi dan `attention` terbukti saat antrean ada.
- [ ] Alert uptime sampai ke admin piket, diuji sungguhan.
- [ ] Cron gagal dua kali beruntun terlihat manusia.
- [ ] Restore backup ke staging berhasil dan assertion hijau.
- [ ] Nama admin piket dan jam layanan tertulis di SOP.
