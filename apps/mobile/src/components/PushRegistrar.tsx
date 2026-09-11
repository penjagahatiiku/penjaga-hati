import { useEffect } from 'react';
import { useAuth } from '../providers/AuthProvider';
import {
  registerForPushNotifications,
  unregisterPushToken,
  usePushForegroundListener,
} from '../utils/push';

/**
 * Komponen non-visual: daftarkan push token saat user login,
 * hapus token saat logout. Dipasang sekali di _layout.tsx.
 */
export default function PushRegistrar() {
  const { session } = useAuth();
  usePushForegroundListener();

  useEffect(() => {
    const userId = session?.user?.id;
    if (userId) {
      registerForPushNotifications(userId);
    }
  }, [session?.user?.id]);

  // Logout AuthProvider sudah memanggil unregisterPushToken();
  // komponen ini tidak perlu cleanup tambahan.
  return null;
}
