/**
 * Format tampil mitra mobile (PR-30), selaras web Bagian 6.3:
 * tanggal zona WIB, umur titik GPS, sisa waktu tawaran, rupiah utuh.
 * Fungsi murni agar bisa dites tanpa perangkat.
 */
/**
 * Rupiah utuh. Nilai kosong (null/undefined/bukan angka) tampil
 * "belum tercatat", bukan Rp0 — Rp0 hanya untuk nol yang memang
 * tercatat di data.
 */
export function formatRupiahMobile(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(Number(value))) return 'belum tercatat';
  return `Rp${Number(value).toLocaleString('id-ID')}`;
}

export interface HakSegmenRincian {
  /** Bagian harga paket untuk segmen ini (snapshot saat booking). */
  hargaSegmen: number;
  /** Hak mitra segmen ini (snapshot, 85% dari harga segmen). */
  hakMitra: number;
  /** Bagian platform (15% dari harga segmen). */
  bagianPlatform: number;
  persenMitra: number;
  persenPlatform: number;
}

/**
 * Rincian hak segmen dari snapshot server: harga segmen
 * (customer_price_share) dan hak mitra (mitra_earning). Persen
 * diturunkan dari snapshot itu sendiri, bukan konstanta UI, agar
 * tetap benar bila komisi berubah. Null bila snapshot belum ada
 * atau tidak masuk akal — UI menampilkan "belum tercatat" dan
 * menonaktifkan Terima, bukan mengarang angka.
 */
export function rincianHakSegmen(
  customerPriceShare: number | null | undefined,
  mitraEarning: number | null | undefined,
): HakSegmenRincian | null {
  const harga = Number(customerPriceShare);
  const hak = Number(mitraEarning);
  if (!Number.isFinite(harga) || !Number.isFinite(hak)) return null;
  if (harga <= 0 || hak <= 0 || hak > harga) return null;
  const persenMitra = Math.round((hak / harga) * 100);
  return {
    hargaSegmen: harga,
    hakMitra: hak,
    bagianPlatform: harga - hak,
    persenMitra,
    persenPlatform: 100 - persenMitra,
  };
}

const DATE_WIB = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const DATE_TIME_WIB = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatHariIniWibMobile(now: Date = new Date()): string {
  return DATE_WIB.format(now);
}

export function formatTanggalJamWibMobile(iso: string | null | undefined): string {
  if (!iso) return '-';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '-';
  return `${DATE_TIME_WIB.format(date).replace(' pukul ', ', ')} WIB`;
}

export function formatUmurTitikMobile(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return 'belum ada titik GPS tersimpan';
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'belum ada titik GPS tersimpan';
  const menit = Math.floor((now.getTime() - then) / 60000);
  if (menit < 1) return 'titik terakhir baru saja';
  if (menit < 60) return `titik terakhir ${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `titik terakhir ${jam} jam lalu`;
  return `titik terakhir ${Math.floor(jam / 24)} hari lalu`;
}

export function formatSisaTawaranMobile(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return 'Batas waktu menerima belum tercatat.';
  const target = new Date(iso).getTime();
  if (Number.isNaN(target)) return 'Batas waktu menerima belum tercatat.';
  const diffMs = target - now.getTime();
  if (diffMs <= 0) return 'Batas waktu menerima sudah lewat. Tawaran ini akan dialihkan sistem.';
  const totalDetik = Math.floor(diffMs / 1000);
  const menit = Math.floor(totalDetik / 60);
  const detik = totalDetik % 60;
  if (menit >= 60) return `Sisa waktu menerima: ${Math.floor(menit / 60)} jam ${menit % 60} menit.`;
  if (menit > 0) return `Sisa waktu menerima: ${menit} menit ${detik} detik.`;
  return `Sisa waktu menerima: ${detik} detik.`;
}
