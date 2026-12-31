import { describe, expect, it } from 'vitest';
import {
  formatHariIniWibMobile,
  formatRupiahMobile,
  formatSisaTawaranMobile,
  formatTanggalJamWibMobile,
  rincianHakSegmen,
  formatUmurTitikMobile,
} from './mitraDisplay';

describe('format tampil mitra mobile (PR-30)', () => {
  const now = new Date('2026-12-26T05:00:00Z'); // 12.00 WIB
  it('rupiah utuh dan tanggal WIB', () => {
    expect(formatRupiahMobile(119000)).toBe('Rp119.000');
    expect(formatHariIniWibMobile(now)).toBe('Sabtu, 26 Desember 2026');
    expect(formatTanggalJamWibMobile('2026-12-26T02:00:00Z')).toBe('Sabtu, 26 Desember 2026, 09.00 WIB');
  });
  it('kosong bukan Rp0, nol tercatat tetap Rp0', () => {
    expect(formatRupiahMobile(null)).toBe('belum tercatat');
    expect(formatRupiahMobile(undefined)).toBe('belum tercatat');
    expect(formatRupiahMobile(0)).toBe('Rp0');
  });
  it('rincian hak 85/15 dari snapshot segmen', () => {
    expect(rincianHakSegmen(119000, 101150)).toEqual({
      hargaSegmen: 119000, hakMitra: 101150, bagianPlatform: 17850,
      persenMitra: 85, persenPlatform: 15,
    });
    expect(rincianHakSegmen(null, 101150)).toBeNull();
    expect(rincianHakSegmen(119000, null)).toBeNull();
    expect(rincianHakSegmen(119000, 0)).toBeNull();
    expect(rincianHakSegmen(0, 0)).toBeNull();
  });
  it('umur titik GPS dan sisa tawaran', () => {
    expect(formatUmurTitikMobile('2026-12-26T04:48:00Z', now)).toBe('titik terakhir 12 menit lalu');
    expect(formatUmurTitikMobile(null, now)).toBe('belum ada titik GPS tersimpan');
    expect(formatSisaTawaranMobile('2026-12-26T05:12:30Z', now)).toBe('Sisa waktu menerima: 12 menit 30 detik.');
    expect(formatSisaTawaranMobile('2026-12-26T04:00:00Z', now)).toContain('sudah lewat');
  });
});
