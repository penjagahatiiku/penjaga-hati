# Test Kritis dan Assertion RLS di Staging (PR-34)

Tujuan: membuktikan siap, bukan merasa siap. Semua assertion dijalankan
di staging, tidak pernah pertama kali di produksi.

## Yang sudah otomatis di repo

- Rumus harga dan tangga paket: `apps/web/src/utils/server/pricing.test.ts`,
  `apps/web/src/lib/packages.test.ts`.
- Refund per segmen dan processed: `refund.test.ts`.
- Ledger dan rekonsiliasi: `finance.test.ts`.
- Transisi status, segmen, konflik jadwal: `orderActions.test.ts`,
  `segmentConflict.test.ts`, `statusDictionary.test.ts`.
- Dispatch, tawaran, eskalasi, serah terima: `dispatch.test.ts`,
  `offer.test.ts`, `escalation.test.ts`.
- Parity web-mobile: kamus status bersama diuji di web dan mobile,
  consent booking mobile dan langkah tugas mitra mobile diuji di
  `apps/mobile/src/utils/bookingConsent.test.ts` dan `mitraStep.test.ts`.

Jalankan: `pnpm --filter @penjaga-hati/web test`,
`pnpm --filter @penjaga-hati/mobile test`, typecheck keduanya, build web
dengan env dummy khusus CI.

## Assertion RLS di staging

Berkas di `supabase/tests/`: pr01 sampai pr12 dan pentest remediation.
Urutan jalan mengikuti nomor PR. Setiap berkas harus berhenti dengan
error bila ada yang bocor; tidak ada hasil setengah hijau.

Cara menjalankan dari mesin pemilik, sesudah staging ter-link dan
migrasi staging terpasang:

```sh
export STAGING_DB_URL='postgresql://...'   # dari dashboard Supabase staging, jangan commit
for f in supabase/tests/pr*.sql supabase/tests/pentest*.sql; do
  echo "== $f"
  psql "$STAGING_DB_URL" -v ON_ERROR_STOP=1 -f "$f" || exit 1
done
```

Atau tempel satu-satu di SQL Editor staging dan catat hasilnya.
Simpan bukti: tanggal, commit, nama berkas, lulus atau gagal, di
checklist audit ulang PR-36.

## Patch workflow

Integrasi Muse tidak punya izin workflows, jadi patch CI untuk
menjalankan assertion di staging disiapkan terpisah di
`docs/patches/workflow-rls-staging.patch` untuk diterapkan pemilik.
Patch itu butuh secret staging di GitHub Actions dan tidak boleh
menunjuk database produksi.
