# Patch CI Mobile (PR-23, untuk ditempel pemilik)

## Masalah

CI (`.github/workflows/ci.yml`) hanya menjalankan lint, typecheck, test,
dan build web. Mobile tidak di-typecheck dan tidak di-test di CI
(Rencana Finishing, Tugas 5.4), jadi PR yang mematahkan tipe atau logika
mobile bisa lolos hijau.

PR-23 menyiapkan sisi repo: script `test` dan `test:watch` di
`apps/mobile/package.json`, konfigurasi `apps/mobile/vitest.config.ts`,
dan test unit logika murni mobile di `apps/mobile/src/utils/*.test.ts`
(kamus status bersama, format rupiah, skema login, path bukti bayar,
teks penolakan GPS mitra). Runner memakai vitest yang sudah terpasang
di `apps/web`, tidak ada dependensi baru dan `pnpm-lock.yaml` tidak
berubah.

Yang belum berubah adalah workflow-nya sendiri, karena batch ini tidak
mengubah file `.github/workflows`. Patch di bawah siap ditempel pemilik.

## Cara menerapkan (pemilik)

Pilihan 1, dari root repo:

```bash
git apply docs/patches/ci-mobile.patch
git diff .github/workflows/ci.yml
```

Pilihan 2, tempel manual: buka `.github/workflows/ci.yml`, sesudah step
`Test` (web) dan sebelum step `Build web`, sisipkan:

```yaml
      - name: Typecheck mobile
        run: pnpm --filter @penjaga-hati/mobile typecheck

      - name: Test mobile
        run: pnpm --filter @penjaga-hati/mobile test
```

Lalu commit sebagai perubahan pemilik, contoh pesan:
`ci: PR-23 typecheck dan test mobile di CI`.

## Isi patch

File siap pakai: `docs/patches/ci-mobile.patch` (sudah diverifikasi
`git apply --check` terhadap `ci.yml` saat PR-23 dibuat).

```diff
diff --git a/.github/workflows/ci.yml b/.github/workflows/ci.yml
--- a/.github/workflows/ci.yml
+++ b/.github/workflows/ci.yml
@@ -32,5 +32,11 @@ jobs:
       - name: Test
         run: pnpm --filter @penjaga-hati/web test
 
+      - name: Typecheck mobile
+        run: pnpm --filter @penjaga-hati/mobile typecheck
+
+      - name: Test mobile
+        run: pnpm --filter @penjaga-hati/mobile test
+
       - name: Build web
         run: pnpm --filter @penjaga-hati/web build
```

## Test penerimaan

1. PR yang sengaja mematahkan tipe di `apps/mobile/src` gagal di step
   `Typecheck mobile`.
2. PR yang mengubah label kamus status tanpa memperbarui test gagal di
   step `Test mobile`.
3. CI normal tetap hijau; tambahan waktu hanya typecheck dan test unit
   mobile (hitungan detik, bukan build Expo).

## Risiko dan rollback

Risiko rendah: dua step tambahan sesudah test web, tidak mengubah step
lain. Rollback cukup menghapus dua step itu dari `ci.yml`. Script test
mobile bergantung pada vitest di `apps/web`; bila suatu hari web melepas
vitest, mobile perlu devDependency vitest sendiri dan script diganti
menjadi `vitest run`.
