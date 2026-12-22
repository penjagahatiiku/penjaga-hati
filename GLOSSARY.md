# Penjaga Hati

Platform pendampingan pasien: **User** memesan **Mitra** untuk mendampingi pasien di rumah sakit, pembayaran manual diverifikasi admin, saldo mitra dikredit hanya saat pesanan benar-benar selesai.

## Language

**Order**:
Satu permintaan pendampingan pasien dari **User** untuk **Mitra** di satu rumah sakit dan satu rentang waktu.
_Avoid_: booking, transaksi

**Mitra**:
Pendamping terverifikasi yang menerima **Order**.
_Avoid_: driver, caregiver

**User**:
Keluarga pasien yang memesan **Order** dan membayarnya.
_Avoid_: customer, pembeli

**Payment Verification**:
Keputusan admin bahwa pembayaran manual sebuah **Order** cocok dengan mutasi bank.
_Avoid_: approval pembayaran

**Service Done**:
Titik saat **Mitra** menyatakan pendampingan fisik selesai; **Completed** masih menunggu konfirmasi.
_Avoid_: completed

**Completed**:
Status akhir **Order** yang hanya ditulis RPC `complete_order_transaction`.
_Avoid_: selesai manual

**Commission Snapshot**:
`commission_rate` yang dibekukan per **Order** saat booking dari setting platform.
_Avoid_: komisi berjalan

**Strike**:
Catatan **Mitra** atas pelanggaran: tolak lewat SLA, batal <24 jam sebelum jadwal, atau no-show.
_Avoid_: penalti poin

**Dispute**:
Laporan masalah atas **Order** yang dibuka **User** atau **Mitra** dan diputus admin.
_Avoid_: komplain
