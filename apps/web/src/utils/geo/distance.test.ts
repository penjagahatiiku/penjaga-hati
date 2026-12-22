import { describe, expect, it } from 'vitest'
import { distanceKmBetween, formatDistanceKm, isAtHospital } from './distance'

describe('distanceKmBetween', () => {
  it('same point is zero', () => {
    const p = { latitude: -6.2, longitude: 106.8 }
    expect(distanceKmBetween(p, p)).toBeCloseTo(0, 6)
  })

  it('one degree latitude is about 111 km', () => {
    expect(distanceKmBetween({ latitude: -6, longitude: 106 }, { latitude: -7, longitude: 106 })).toBeCloseTo(111.19, 1)
  })

  it('null when coordinates missing', () => {
    expect(distanceKmBetween({ latitude: null, longitude: 106 }, { latitude: -6, longitude: 106 })).toBeNull()
    expect(distanceKmBetween({ latitude: -6, longitude: 106 }, { latitude: -6, longitude: null })).toBeNull()
  })
})

describe('formatDistanceKm', () => {
  it('formats meters below 1 km', () => {
    expect(formatDistanceKm(0.25)).toBe('250 m')
  })

  it('formats km with one decimal', () => {
    expect(formatDistanceKm(2.34)).toBe('2.3 km')
  })

  it('null stays null', () => {
    expect(formatDistanceKm(null)).toBeNull()
  })
})

describe('isAtHospital', () => {
  it('true inside 300 m radius', () => {
    // ~100 m north
    expect(isAtHospital({ latitude: -6.1991, longitude: 106.8 }, { latitude: -6.2, longitude: 106.8 })).toBe(true)
  })

  it('false far away', () => {
    expect(isAtHospital({ latitude: -6.3, longitude: 106.8 }, { latitude: -6.2, longitude: 106.8 })).toBe(false)
  })

  it('null without coordinates', () => {
    expect(isAtHospital({ latitude: null, longitude: null }, { latitude: -6.2, longitude: 106.8 })).toBeNull()
  })
})
