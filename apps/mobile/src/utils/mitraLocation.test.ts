import { describe, expect, it, vi } from 'vitest'

// mitraLocation mengimpor expo-location dan klien supabase; keduanya
// dimock supaya test hanya menguji teks penjelasan ke mitra.
vi.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: vi.fn(),
  getCurrentPositionAsync: vi.fn(),
  PermissionStatus: { GRANTED: 'granted' },
  Accuracy: { Balanced: 3 },
}))
vi.mock('./supabase', () => ({ supabase: { from: vi.fn() } }))

import { mitraLocationDenyText } from './mitraLocation'

describe('mitraLocationDenyText', () => {
  it('izin ditolak: mitra tetap Aktif manual, dijelaskan akibatnya', () => {
    const teks = mitraLocationDenyText('denied')
    expect(teks).toContain('Izin lokasi ditolak')
    expect(teks).toContain('Aktif')
    expect(teks).toContain('auto-dispatch')
  })

  it('profil tidak ada diarahkan ke admin', () => {
    expect(mitraLocationDenyText('no_profile')).toContain('Hubungi admin')
  })

  it('gagal simpan dan GPS tidak tersedia memberi langkah coba lagi', () => {
    expect(mitraLocationDenyText('save_failed')).toContain('coba tombol GPS lagi')
    expect(mitraLocationDenyText('unavailable')).toContain('coba tombol GPS lagi')
  })
})
