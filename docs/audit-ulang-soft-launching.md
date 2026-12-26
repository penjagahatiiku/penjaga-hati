# Audit Ulang Live dan Kriteria Go/No-Go Soft Launching (PR-36)

Vonis siap launching hanya dari audit ulang ini, bukan dari daftar PR
yang ter-merge.

## Urutan audit ulang

1. Staging: assertion RLS PR-34 hijau, satu transaksi ujung ke ujung
   per jalur (otomatis, manual, admin ambil alih) dengan timeline
   lengkap dan angka sama di empat peran.
2. Produksi sesudah pembersihan: satu transaksi terkendali berlabel
   jelas, rencana pembersihannya ditulis sebelum mulai.
3. Query bukti Supabase diulang: policy mitra publik hilang, view
   tertutup, RPC terkunci, bucket foto privat, grant pendukung sempit.

## Checklist per peran

- Publik: harga tangga tampil utuh tanpa TBA, tidak ada klaim tanpa
  bukti, syarat, privasi, refund, identitas PT terbaca sebelum daftar,
  footer tidak ada tautan mati, `/preview` tidak ada.
- Customer: daftar dengan persetujuan, booking otomatis dan manual,
  consent dua centang, total tidak berubah dari ringkasan ke bayar,
  timeline jam lengkap, batal dan refund terlihat statusnya, ulasan
  sesudah selesai berhasil.
- Mitra web dan app: status tersedia hanya bila terverifikasi dan
  rekening lengkap, tawaran dengan hitung mundur, langkah tugas foto
  wajib, serah terima shift, hak segmen dan saldo ledger sama, tolak
  tawaran tanpa strike.
- Admin: antrean verifikasi dan exhausted dengan umur, penugasan tidak
  buta, detail mitra termuat, tidak ada menu 404, refund sampai
  processed.
- Owner: omzet hanya pesanan selesai, angka rekonsiliasi dengan admin
  dan mitra, penarikan ditolak mengembalikan saldo, tidak ada merek
  kedua.

## Kriteria GO

- Semua P0 uang dan kepercayaan tertutup dan terbukti di staging.
- Pembersihan produksi selesai, statistik mulai dari nol jujur.
- Password peran terotasi, MFA staf aktif.
- Health dan alert terbukti sampai ke admin piket, restore backup
  terbukti di staging.
- Mitra nyata terverifikasi cukup untuk area dan jam yang dijanjikan,
  SOP sanggup dijalankan tim yang ada.
- Halaman legal dan identitas PT tampil, teks disetujui tim hukum.

## Kriteria NO-GO

- Satu saja: harga bisa salah, refund tidak sampai processed, data
  mitra atau foto pasien terbuka, dispatch diam tanpa admin tahu,
  klaim publik tanpa bukti, backup belum pernah direstore.
- Pengecualian hanya sah bila diterima tertulis pemilik dengan
  risikonya di `docs/keputusan-pemilik-soft-launching.md`.

## Soft launching terbatas

Area dan jam sesuai SOP, jumlah order dibatasi kapasitas mitra nyata,
promosi kecil, evaluasi harian minggu pertama, berhenti menerima
order baru bila antrean exhausted atau verifikasi melewati SLA dua
hari beruntun.
