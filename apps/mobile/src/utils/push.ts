/**
 * Util push notification mobile.
 *
 * Alur:
 *   1. Minta izin OS.
 *   2. Ambil Expo Push Token (perangkat fisik / dev build; Emulator Android
 *      tanpa Play Services akan gagal -> dilewati dengan aman).
 *   3. Simpan token ke public.push_tokens (RLS: baris milik sendiri).
 *   4. Pasang listener notifikasi foreground (tampilkan alert ringan).
 *
 * Dipanggil dari push.tsx (komponen React di dalam provider auth).
 */

import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    // Properti wajib pada SDK 53+, default false jika tidak diset.
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

function toExpoPushErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

export async function registerForPushNotifications(userId: string): Promise<void> {
  try {
    // 1. Izin OS
    const existing = await Notifications.getPermissionsAsync();
    let granted = existing.granted || existing.status === 'granted';

    if (!granted) {
      const req = await Notifications.requestPermissionsAsync();
      granted = req.granted || req.status === 'granted';
    }
    if (!granted) {
      console.log('[push] izin notifikasi ditolak pengguna');
      return;
    }

    // 2. Android: butuh channel sejak SDK 33
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Update Pesanan',
        importance: Notifications.AndroidImportance.HIGH,
        lightColor: '#10B981',
      });
    }

    // 3. Project ID (EAS) wajib untuk expo push token
    const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '21f1963f-1222-4e51-a53b-9a8c26c62cb9';

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    const expoToken = tokenResponse.data;
    if (!expoToken?.startsWith('ExponentPushToken')) {
      console.warn('[push] token tidak valid / emulator tanpa Play Services — dilewati');
      return;
    }

    // 4. Simpan ke push_tokens (upsert berdasarkan token agar idempoten)
    const { error } = await supabase.from('push_tokens').upsert(
      {
        user_id: userId,
        token: expoToken,
        platform: Platform.OS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'token' },
    );
    if (error) {
      console.warn('[push] gagal simpan token:', error.message);
    } else {
      console.log('[push] token terdaftar untuk user', userId.slice(0, 8));
    }
  } catch (err) {
    // Tidak boleh crash aplikasi bila push gagal (dev build lama, emulator, dll.)
    console.warn('[push] register gagal:', toExpoPushErrorMessage(err));
  }
}

/** Hapus token saat logout agar tidak ada notifikasi terkirim ke perangkat mati. */
export async function unregisterPushToken(): Promise<void> {
  try {
    const tokenResponse = await Notifications.getExpoPushTokenAsync({
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '21f1963f-1222-4e51-a53b-9a8c26c62cb9',
    });
    const expoToken = tokenResponse.data;
    if (!expoToken) return;
    await supabase.from('push_tokens').delete().eq('token', expoToken);
  } catch {
    // best-effort
  }
}

/** Listener notifikasi saat app di foreground. */
export function usePushForegroundListener() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationReceivedListener((notification) => {
      console.log('[push] notifikasi foreground:', notification.request.content.title);
    });
    return () => sub.remove();
  }, []);
}
