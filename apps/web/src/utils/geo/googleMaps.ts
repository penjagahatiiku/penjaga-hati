/**
 * Ambil koordinat (lat,lng) dari link Share Google Maps yang ditempel admin.
 *
 * Bentuk yang didukung:
 * - https://www.google.com/maps/@-6.200000,106.800000,17z
 * - https://www.google.com/maps?q=-6.200000,106.800000
 * - https://maps.google.com/?q=-6.200000,106.800000
 * - teks "lat,lng" polos
 * Short link (maps.app.goo.gl / goo.gl/maps) TIDAK di-parse di sini; ia
 * diresolve server-side dulu (lihat resolveGoogleMapsLink di server helper)
 * lalu hasilnya diparse dengan fungsi ini.
 *
 * Mengembalikan null bila tidak ada koordinat valid (range lat -90..90,
 * lng -180..180). Fungsi murni tanpa IO agar bisa ditest langsung.
 */
export function parseGoogleMapsCoords(input: string): { latitude: number; longitude: number } | null {
  const text = input.trim()
  if (!text) return null

  const match =
    text.match(/@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/) ??
    text.match(/[?&](?:q|query|destination)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/) ??
    text.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/)

  if (!match) return null
  const latitude = Number(match[1])
  const longitude = Number(match[2])
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) return null
  return { latitude, longitude }
}
