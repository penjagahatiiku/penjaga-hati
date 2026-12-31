import { describe, expect, it } from 'vitest'
import { formatJamWib, formatRupiah, formatTanggalJamWib, formatTanggalWib, parseTimestampDb } from './format'

describe('format tampil bersama (PR-27)', () => {
  it('rupiah utuh tanpa singkatan', () => {
    expect(formatRupiah(119000)).toBe('Rp119.000')
    expect(formatRupiah(749000)).toBe('Rp749.000')
    expect(formatRupiah(null)).toBe('Rp0')
  })

  it('tanggal jam Asia/Jakarta format Indonesia', () => {
    // 02.00 UTC = 09.00 WIB, Sabtu 26 Desember 2026.
    expect(formatTanggalJamWib('2026-12-26T02:00:00Z')).toBe('Sabtu, 26 Desember 2026, 09.00 WIB')
    expect(formatTanggalWib('2026-12-26T02:00:00Z')).toBe('Sabtu, 26 Desember 2026')
    expect(formatJamWib('2026-12-26T02:00:00Z')).toBe('09.00 WIB')
  })

  it('timestamp DB naive dibaca UTC, bukan zona pembaca', () => {
    // order_timeline.created_at TIMESTAMP: 08.09 UTC = 15.09 WIB.
    expect(formatTanggalJamWib('2026-12-31T08:09:00')).toContain('15.09 WIB')
    expect(formatJamWib('2026-12-31 08:09:00')).toBe('15.09 WIB')
    expect(parseTimestampDb('2026-12-31T08:09:00').toISOString()).toBe('2026-12-31T08:09:00.000Z')
    // Yang sudah ber-offset tidak digeser lagi.
    expect(formatJamWib('2026-12-31T09:00:00+07:00')).toBe('09.00 WIB')
  })

  it('nilai kosong atau rusak tidak tampil mentah', () => {
    expect(formatTanggalJamWib(null)).toBe('-')
    expect(formatTanggalJamWib('bukan-tanggal')).toBe('-')
  })
})

import { formatHariIniWib, formatSisaWaktu, formatUmurMenunggu, formatUmurWaktu, samarkanRekening } from './format'

describe('format umur, sisa waktu, rekening tersamar (PR-30)', () => {
  const now = new Date('2026-12-26T05:00:00Z') // 12.00 WIB
  it('umur waktu manusiawi', () => {
    expect(formatUmurWaktu('2026-12-26T04:59:30Z', now)).toBe('baru saja')
    expect(formatUmurWaktu('2026-12-26T04:48:00Z', now)).toBe('12 menit lalu')
    expect(formatUmurWaktu('2026-12-26T02:00:00Z', now)).toBe('3 jam lalu')
    expect(formatUmurWaktu(null, now)).toBe('belum tercatat')
  })
  it('umur menunggu antrean', () => {
    expect(formatUmurMenunggu('2026-12-26T03:55:00Z', now)).toBe('menunggu 1 jam 5 menit')
    expect(formatUmurMenunggu('2026-12-24T05:00:00Z', now)).toBe('menunggu 2 hari')
  })
  it('sisa waktu tawaran dan kedaluwarsa', () => {
    expect(formatSisaWaktu('2026-12-26T05:12:30Z', now)).toBe('sisa 12 menit 30 detik')
    expect(formatSisaWaktu('2026-12-26T04:00:00Z', now)).toBe('batas waktu sudah lewat')
  })
  it('rekening tersamar dan hari ini WIB', () => {
    expect(samarkanRekening('BCA', '1234567890')).toBe('BCA ****7890')
    expect(samarkanRekening(null, null)).toBe('Rekening belum terisi')
    expect(formatHariIniWib(now)).toBe('Sabtu, 26 Desember 2026')
  })
})
