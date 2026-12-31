import { describe, expect, it } from 'vitest'
import {
  ACTIVE_ORDER_STATUSES,
  ACTIVE_SEGMENT_STATUSES,
  CANCELLABLE_ORDER_STATUSES,
  isActiveOrderStatus,
  isActiveSegmentStatus,
  isCancellableOrderStatus,
  normalizeOrderStatus,
  normalizeSegmentStatus,
  orderStatusLabel,
  paymentStatusLabel,
  refundStatusLabel,
  segmentStatusLabel,
  deriveSegmentDisplayStatus,
  segmentTimelineState,
  withdrawalStatusLabel,
} from '@penjaga-hati/utils'

describe('derivasi label segmen tampil', () => {
  const now = new Date('2026-12-31T08:00:00Z') // 15.00 WIB
  it('pesanan selesai menimpa status segmen tertinggal', () => {
    expect(deriveSegmentDisplayStatus({ segmentStatus: 'diterima', orderStatus: 'completed', now })).toBe('selesai')
    expect(deriveSegmentDisplayStatus({ segmentStatus: 'berlangsung', orderStatus: 'service_done', now })).toBe('selesai')
    expect(deriveSegmentDisplayStatus({ segmentStatus: 'diterima', orderStatus: 'cancelled', now })).toBe('batal')
    expect(deriveSegmentDisplayStatus({ segmentStatus: 'tidak_datang', orderStatus: 'completed', now })).toBe('tidak_datang')
  })
  it('segmen masa depan yang sudah diterima adalah berikutnya, bukan berjalan', () => {
    const future = deriveSegmentDisplayStatus({
      segmentStatus: 'diterima', orderStatus: 'accepted', startsAt: '2027-01-01T02:00:00Z', now,
    })
    expect(future).toBe('berikutnya')
    expect(segmentStatusLabel(future)).toBe('Shift Berikutnya')
    expect(segmentTimelineState(future)).toBe('berikutnya')
    expect(segmentTimelineState('berlangsung')).toBe('berjalan')
    expect(segmentTimelineState('selesai')).toBe('selesai')
    expect(segmentTimelineState('batal')).toBe('gagal')
  })
  it('mitra manual sebelum pembayaran terverifikasi belum menerima', () => {
    for (const orderStatus of ['pending_payment', 'verifying_payment']) {
      const shown = deriveSegmentDisplayStatus({
        segmentStatus: 'diterima', orderStatus, startsAt: '2027-01-07T02:00:00Z', now,
      })
      expect(shown).toBe('menunggu_pembayaran')
      expect(segmentStatusLabel(shown)).toBe('Menunggu Verifikasi Pembayaran')
    }
    expect(deriveSegmentDisplayStatus({
      segmentStatus: 'ditawarkan', orderStatus: 'waiting_mitra', startsAt: '2027-01-07T02:00:00Z', now,
    })).toBe('ditawarkan')
  })
  it('segmen yang sudah mulai tetap apa adanya', () => {
    expect(deriveSegmentDisplayStatus({
      segmentStatus: 'berlangsung', orderStatus: 'in_progress', startsAt: '2026-12-31T02:00:00Z', now,
    })).toBe('berlangsung')
    expect(deriveSegmentDisplayStatus({ segmentStatus: 'menunggu_mitra', orderStatus: 'waiting_mitra', now })).toBe('menunggu_mitra')
  })
})

describe('kamus status order (Bagian 5.4)', () => {
  it('label kanonis sama persis dengan rencana', () => {
    expect(orderStatusLabel('pending_payment')).toBe('Menunggu Pembayaran')
    expect(orderStatusLabel('verifying_payment')).toBe('Pembayaran Sedang Diverifikasi')
    expect(orderStatusLabel('waiting_mitra')).toBe('Mencari Mitra')
    expect(orderStatusLabel('in_progress')).toBe('Pendampingan Berjalan')
    expect(orderStatusLabel('service_done')).toBe('Menunggu Konfirmasi Selesai')
    expect(orderStatusLabel('completed')).toBe('Selesai')
    expect(orderStatusLabel('cancelled')).toBe('Dibatalkan')
    expect(orderStatusLabel('disputed')).toBe('Dalam Sengketa')
  })

  it('data lama tetap terbaca dan dipetakan, transit tidak ditulis lagi', () => {
    expect(orderStatusLabel('transit')).toBe('Mitra dalam Perjalanan')
    expect(normalizeOrderStatus('transit')).toBe('in_transit')
    expect(normalizeOrderStatus('accepted_by_mitra')).toBe('accepted')
    expect([...ACTIVE_ORDER_STATUSES]).not.toContain('transit')
  })

  it('status tak dikenal tidak tampil mentah', () => {
    expect(orderStatusLabel('xyz_baru')).toBe('Status Pesanan')
    expect(orderStatusLabel(null)).toBe('Status Pesanan')
    expect(segmentStatusLabel('xyz_baru')).toBe('Status Shift')
  })
})

describe('daftar status aktif satu definisi', () => {
  it('aktif memuat verifikasi pembayaran, tanpa status akhir', () => {
    expect(isActiveOrderStatus('verifying_payment')).toBe(true)
    expect(isActiveOrderStatus('disputed')).toBe(true)
    expect(isActiveOrderStatus('completed')).toBe(false)
    expect(isActiveOrderStatus('cancelled')).toBe(false)
    expect(isActiveOrderStatus('rejected')).toBe(false)
    expect(isActiveOrderStatus('transit')).toBe(true)
  })

  it('yang boleh dibatalkan hanya sebelum layanan berjalan', () => {
    expect([...CANCELLABLE_ORDER_STATUSES]).toEqual(['pending_payment', 'waiting_mitra', 'accepted'])
    expect(isCancellableOrderStatus('in_progress')).toBe(false)
    expect(isCancellableOrderStatus('verifying_payment')).toBe(false)
  })
})

describe('kamus status segmen', () => {
  it('nilai Indonesia yang ditulis server berlabel Bagian 5.4', () => {
    expect(segmentStatusLabel('menunggu_mitra')).toBe('Belum Ada Mitra')
    expect(segmentStatusLabel('ditawarkan')).toBe('Ditawarkan ke Mitra')
    expect(segmentStatusLabel('diterima')).toBe('Mitra Menerima')
    expect(segmentStatusLabel('berangkat')).toBe('Mitra dalam Perjalanan')
    expect(segmentStatusLabel('tiba')).toBe('Mitra Tiba di Rumah Sakit')
    expect(segmentStatusLabel('berlangsung')).toBe('Sedang Mendampingi')
    expect(segmentStatusLabel('serah_terima')).toBe('Serah Terima Shift')
    expect(segmentStatusLabel('selesai')).toBe('Shift Selesai')
    expect(segmentStatusLabel('tidak_datang')).toBe('Mitra Tidak Datang')
    expect(segmentStatusLabel('batal')).toBe('Shift Dibatalkan')
  })

  it('istilah Inggris Bagian 5.4 dan transit lama dipetakan ke kanonis', () => {
    expect(normalizeSegmentStatus('unassigned')).toBe('menunggu_mitra')
    expect(normalizeSegmentStatus('offered')).toBe('ditawarkan')
    expect(normalizeSegmentStatus('in_transit')).toBe('berangkat')
    expect(normalizeSegmentStatus('transit')).toBe('berangkat')
    expect(normalizeSegmentStatus('no_show')).toBe('tidak_datang')
    expect(segmentStatusLabel('handover')).toBe('Serah Terima Shift')
    expect([...ACTIVE_SEGMENT_STATUSES]).not.toContain('transit')
    expect(isActiveSegmentStatus('berlangsung')).toBe(true)
    expect(isActiveSegmentStatus('selesai')).toBe(false)
  })
})

describe('kamus status uang', () => {
  it('pembayaran, refund, penarikan sesuai Bagian 5.4', () => {
    expect(paymentStatusLabel('pending')).toBe('Menunggu Verifikasi')
    expect(paymentStatusLabel('verified')).toBe('Pembayaran Terverifikasi')
    expect(paymentStatusLabel('rejected')).toBe('Bukti Pembayaran Ditolak')
    expect(refundStatusLabel('pending')).toBe('Refund Sedang Diproses')
    expect(refundStatusLabel('processed')).toBe('Refund Terkirim')
    expect(withdrawalStatusLabel('pending')).toBe('Penarikan Menunggu Persetujuan')
    expect(withdrawalStatusLabel('approved')).toBe('Penarikan Disetujui')
    expect(withdrawalStatusLabel('paid')).toBe('Penarikan Terkirim')
    // Nilai yang ditulis owner saat payout terkirim (audit UI 31 Des D-Tinggi).
    expect(withdrawalStatusLabel('completed')).toBe('Penarikan Terkirim')
    expect(withdrawalStatusLabel('rejected')).toBe('Penarikan Ditolak, Saldo Kembali')
  })
})

describe('nada warna badge status (PR-27, Bagian 5.2)', () => {
  it('menunggu warning, berjalan brand, selesai success, batal danger', async () => {
    const { orderStatusTone, segmentStatusTone, moneyStatusTone } = await import('@penjaga-hati/utils')
    expect(orderStatusTone('pending_payment')).toBe('warning')
    expect(orderStatusTone('waiting_mitra')).toBe('warning')
    expect(orderStatusTone('in_progress')).toBe('brand')
    expect(orderStatusTone('completed')).toBe('success')
    expect(orderStatusTone('cancelled')).toBe('danger')
    expect(orderStatusTone('transit')).toBe('brand')
    expect(orderStatusTone('xyz_baru')).toBe('neutral')
    expect(segmentStatusTone('menunggu_mitra')).toBe('warning')
    expect(segmentStatusTone('berlangsung')).toBe('brand')
    expect(segmentStatusTone('selesai')).toBe('success')
    expect(segmentStatusTone('tidak_datang')).toBe('danger')
    expect(moneyStatusTone('pending')).toBe('warning')
    expect(moneyStatusTone('verified')).toBe('success')
    expect(moneyStatusTone('rejected')).toBe('danger')
    expect(moneyStatusTone('processed')).toBe('success')
  })
})
