import { describe, expect, it } from 'vitest'
import {
  locationAgeMinutes,
  isLocationStale,
  formatLocationAge,
  formatAccuracy,
  describeMitraLocation,
  segmentStatusLabel,
  segmentJourney,
} from './locationTransparency'
import { isDistanceAllowed, DEFAULT_DISPATCH_SETTINGS } from '../server/dispatch'

const now = new Date('2026-12-27T02:00:00Z')

describe('umur dan label basi titik GPS', () => {
  it('umur menit dari waktu titik terakhir', () => {
    expect(locationAgeMinutes('2026-12-27T01:50:00Z', now)).toBe(10)
    expect(locationAgeMinutes(null, now)).toBeNull()
    expect(locationAgeMinutes('bukan-tanggal', now)).toBeNull()
  })
  it('basi hanya bila >15 menit', () => {
    expect(isLocationStale(15)).toBe(false)
    expect(isLocationStale(16)).toBe(true)
    expect(isLocationStale(null)).toBe(false)
  })
  it('format umur apa adanya', () => {
    expect(formatLocationAge(0)).toBe('baru saja')
    expect(formatLocationAge(12)).toBe('12 menit lalu')
    expect(formatLocationAge(75)).toBe('1 jam 15 menit lalu')
    expect(formatLocationAge(null)).toBeNull()
  })
  it('format akurasi', () => {
    expect(formatAccuracy(24.6)).toBe('akurasi GPS ±25 m')
    expect(formatAccuracy(null)).toBeNull()
    expect(formatAccuracy(-1)).toBeNull()
  })
})

describe('deskripsi lokasi mitra jujur', () => {
  it('jarak garis lurus berlabel bukan ETA, akurasi dan umur tampil', () => {
    const d = describeMitraLocation({
      distanceKm: 2.34,
      accuracyMeters: 18,
      locationUpdatedAt: '2026-12-27T01:55:00Z',
      now,
      hospitalName: 'RS Contoh',
    })
    expect(d.headline).toContain('jarak garis lurus 2.3 km')
    expect(d.headline).toContain('bukan perkiraan waktu tiba')
    expect(d.detail).toContain('diperbarui 5 menit lalu')
    expect(d.detail).toContain('akurasi GPS ±18 m')
    expect(d.stale).toBe(false)
    // Tidak ada koordinat mentah di teks mana pun.
    expect(`${d.headline} ${d.detail} ${d.radiusFlag}`).not.toMatch(/-?\d+\.\d{4,}/)
  })
  it('titik >15 menit dilabeli basi', () => {
    const d = describeMitraLocation({
      distanceKm: 1,
      accuracyMeters: null,
      locationUpdatedAt: '2026-12-27T01:30:00Z',
      now,
    })
    expect(d.stale).toBe(true)
    expect(d.detail).toContain('basi')
  })
  it('radius 300 m dilabeli bukan bukti tiba', () => {
    const inside = describeMitraLocation({
      distanceKm: 0.2,
      accuracyMeters: 30,
      locationUpdatedAt: '2026-12-27T01:59:00Z',
      now,
    })
    expect(inside.radiusFlag).toContain('Dalam radius 300 m')
    expect(inside.radiusFlag).toContain('bukan bukti tiba')
    const outside = describeMitraLocation({
      distanceKm: 0.31,
      accuracyMeters: 30,
      locationUpdatedAt: '2026-12-27T01:59:00Z',
      now,
    })
    expect(outside.radiusFlag).toContain('Di luar radius 300 m')
  })
  it('tanpa GPS: jelas, tetap bisa ditugaskan manual', () => {
    const d = describeMitraLocation({
      distanceKm: null,
      accuracyMeters: null,
      locationUpdatedAt: null,
      now,
    })
    expect(d.hasLocation).toBe(false)
    expect(d.headline).toContain('belum membagikan titik GPS')
    expect(d.detail).toContain('ditugaskan manual')
  })
  it('mitra tanpa jarak diketahui tidak masuk kandidat jarak (kebijakan default)', () => {
    expect(isDistanceAllowed(null, DEFAULT_DISPATCH_SETTINGS)).toBe(false)
  })
})

describe('status perjalanan segmen dari timeline', () => {
  it('label ditawarkan berbeda dari diterima', () => {
    expect(segmentStatusLabel('ditawarkan')).toBe('Ditawarkan ke Mitra')
    expect(segmentStatusLabel('diterima')).toBe('Mitra Menerima')
    expect(segmentStatusLabel('berangkat')).toBe('Mitra dalam Perjalanan')
  })
  it('peristiwa terakhir per segmen, urutan segmen dipertahankan', () => {
    const journey = segmentJourney(
      [
        { id: 's2', segment_index: 2, status: 'ditawarkan' },
        { id: 's1', segment_index: 1, status: 'berlangsung' },
      ],
      [
        { event_type: 'mitra_assigned', created_at: '2026-12-27T00:00:00Z', details: { segment_id: 's1' } },
        { event_type: 'mitra_accepted', created_at: '2026-12-27T00:05:00Z', details: { segment_id: 's1' } },
        { event_type: 'mitra_rejected', created_at: '2026-12-27T00:10:00Z', details: { segment_id: 's2' } },
        { event_type: 'mitra_assigned', created_at: '2026-12-27T00:12:00Z', details: { segment_id: 's2' } },
        { event_type: 'created', created_at: '2026-12-26T23:00:00Z', details: null },
      ],
    )
    expect(journey.map((j) => j.segmentIndex)).toEqual([1, 2])
    expect(journey[0].label).toBe('Sedang Mendampingi')
    expect(journey[0].lastEvent).toBe('Mitra menerima tawaran')
    expect(journey[1].label).toBe('Ditawarkan ke Mitra')
    expect(journey[1].lastEvent).toBe('Ditawarkan ke mitra')
  })
})
