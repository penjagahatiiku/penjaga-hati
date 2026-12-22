import { describe, expect, it } from 'vitest'
import { parseGoogleMapsCoords } from './googleMaps'

describe('parseGoogleMapsCoords', () => {
  it('parses @lat,lng share link', () => {
    expect(parseGoogleMapsCoords('https://www.google.com/maps/@-6.2,106.8,17z')).toEqual({
      latitude: -6.2,
      longitude: 106.8,
    })
  })

  it('parses ?q=lat,lng link', () => {
    expect(parseGoogleMapsCoords('https://www.google.com/maps?q=-6.2,106.8')).toEqual({
      latitude: -6.2,
      longitude: 106.8,
    })
  })

  it('parses plain lat,lng text', () => {
    expect(parseGoogleMapsCoords('-6.2, 106.8')).toEqual({
      latitude: -6.2,
      longitude: 106.8,
    })
  })

  it('rejects out-of-range latitude', () => {
    expect(parseGoogleMapsCoords('https://www.google.com/maps/@-91,106.8')).toBeNull()
  })

  it('rejects text without coordinates', () => {
    expect(parseGoogleMapsCoords('RS Cipto Mangunkusumo')).toBeNull()
    expect(parseGoogleMapsCoords('')).toBeNull()
  })

  it('does not parse short link (needs server resolve)', () => {
    expect(parseGoogleMapsCoords('https://maps.app.goo.gl/abc123XYZ')).toBeNull()
  })
})
