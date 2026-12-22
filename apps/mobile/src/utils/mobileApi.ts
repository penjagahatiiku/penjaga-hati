import { supabase } from './supabase';

// Base URL web produksi. Override lewat EXPO_PUBLIC_WEB_URL untuk staging/lokal.
const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL || 'https://penjaga-hati.com').replace(/\/+$/, '');

async function mobileAuthFetch(path: string, init?: RequestInit) {
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) {
    return { success: false as const, error: 'Silakan login kembali.' };
  }

  const res = await fetch(`${WEB_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    return { success: false as const, error: data?.error || `Permintaan gagal (HTTP ${res.status}).` };
  }
  return { success: true as const, data };
}

/** Selesaikan order lewat server web agar RPC keuangan memprosesnya. */
export async function completeOrderViaServer(orderId: string) {
  return mobileAuthFetch(`/api/mobile/orders/${orderId}/complete`, { method: 'POST' });
}

/** Buat order lewat server web agar rumus uang sama persis dengan web. */
export async function createOrderViaServer(input: Record<string, unknown>) {
  return mobileAuthFetch('/api/mobile/orders', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
