/**
 * GPS foreground mitra mobile (auto-dispatch #18, foreground-only).
 *
 * Ambil titik sekali saat aplikasi terbuka, simpan ke baris mitras milik
 * user yang login. Tanpa background tracking: posting titik hanya saat
 * layar mitra terbuka / interval singkat selama layar itu tampil.
 * Izin ditolak bukan kegagalan keras: pemanggil menentukan teks untuk
 * pengguna; mitra tetap boleh Aktif manual di server (parity web #15).
 */
import * as Location from 'expo-location';
import { supabase } from './supabase';

export type CaptureLocationResult =
  | { ok: true }
  | { ok: false; reason: 'denied' | 'unavailable' | 'save_failed' | 'no_profile' };

export async function captureAndSaveMitraLocation(userId: string): Promise<CaptureLocationResult> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== Location.PermissionStatus.GRANTED) {
      return { ok: false, reason: 'denied' };
    }
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const { data, error } = await supabase
      .from('mitras')
      .update({
        latitude: pos.coords.latitude,
        longitude: pos.coords.longitude,
        // Akurasi GPS titik ini (PR-19), null bila perangkat tidak melapor.
        location_accuracy_meters:
          pos.coords.accuracy != null && Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy >= 0
            ? Math.min(pos.coords.accuracy, 10000)
            : null,
        location_updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .select('id');
    if (error) return { ok: false, reason: 'save_failed' };
    if (!data?.length) return { ok: false, reason: 'no_profile' };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'unavailable' };
  }
}

export function mitraLocationDenyText(reason: 'denied' | 'unavailable' | 'save_failed' | 'no_profile'): string {
  switch (reason) {
    case 'denied':
      return 'Izin lokasi ditolak. Anda tetap Aktif untuk pilihan manual, tetapi tidak masuk auto-dispatch. Aktifkan izin lokasi di pengaturan HP untuk menerima tawaran otomatis.';
    case 'no_profile':
      return 'Profil mitra tidak ditemukan untuk akun ini. Hubungi admin.';
    case 'save_failed':
      return 'Gagal menyimpan titik lokasi. Anda tetap Aktif manual; coba tombol GPS lagi.';
    default:
      return 'GPS tidak tersedia saat ini. Anda tetap Aktif manual; coba tombol GPS lagi.';
  }
}
