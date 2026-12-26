import { describe, expect, it } from 'vitest';
import {
  formatHariIniWibMobile,
  formatRupiahMobile,
  formatSisaTawaranMobile,
  formatTanggalJamWibMobile,
  formatUmurTitikMobile,
} from './mitraDisplay';

describe('format tampil mitra mobile (PR-30)', () => {
  const now = new Date('2026-12-26T05:00:00Z'); // 12.00 WIB
  it('rupiah utuh dan tanggal WIB', () => {
    expect(formatRupiahMobile(119000)).toBe('Rp119.000');
    expect(formatHariIniWibMobile(now)).toBe('Sabtu, 26 Desember 2026');
    expect(formatTanggalJamWibMobile('2026-12-26T02:00:00Z')).toBe('Sabtu, 26 Desember 2026, 09.00 WIB');
  });
  it('umur titik GPS dan sisa tawaran', () => {
    expect(formatUmurTitikMobile('2026-12-26T04:48:00Z', now)).toBe('titik terakhir 12 menit lalu');
    expect(formatUmurTitikMobile(null, now)).toBe('belum ada titik GPS tersimpan');
    expect(formatSisaTawaranMobile('2026-12-26T05:12:30Z', now)).toBe('Sisa waktu menerima: 12 menit 30 detik.');
    expect(formatSisaTawaranMobile('2026-12-26T04:00:00Z', now)).toContain('sudah lewat');
  });
});
