/**
 * Jarak haversine sederhana (km) untuk transparansi posisi mitra (#17).
 * Fungsi murni tanpa IO. Mengembalikan null bila koordinat tidak lengkap.
 */
export type GeoPoint = { latitude: number | null | undefined; longitude: number | null | undefined }

export function distanceKmBetween(a: GeoPoint, b: GeoPoint): number | null {
  if (a.latitude == null || a.longitude == null || b.latitude == null || b.longitude == null) {
    return null
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b.latitude - a.latitude)
  const dLng = toRad(b.longitude - a.longitude)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(h))
}

/** Format jarak untuk tampilan: <1 km sebagai meter, selebihnya 1 desimal km. */
export function formatDistanceKm(km: number | null): string | null {
  if (km == null || !Number.isFinite(km)) return null
  if (km < 1) return `${Math.round(km * 1000)} m`
  return `${km.toFixed(1)} km`
}

/**
 * Flag bukti tiba: mitra dianggap "di titik RS" bila titik GPS terakhirnya
 * berada dalam radius dari koordinat RS. Ambang 300 m menoleransi akurasi
 * GPS HP di dalam gedung. Bukan pemblokir — hanya penanda untuk admin.
 */
export const ARRIVAL_RADIUS_KM = 0.3

export function isAtHospital(mitra: GeoPoint, hospital: GeoPoint): boolean | null {
  const d = distanceKmBetween(mitra, hospital)
  if (d == null) return null
  return d <= ARRIVAL_RADIUS_KM
}
