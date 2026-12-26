/**
 * Format tampil mitra mobile (PR-30), selaras web Bagian 6.3:
 * tanggal zona WIB, umur titik GPS, sisa waktu tawaran, rupiah utuh.
 * Fungsi murni agar bisa dites tanpa perangkat.
 */
export function formatRupiahMobile(value: number | null | undefined): string {
  return `Rp${Number(value ?? 0).toLocaleString('id-ID')}`;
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
