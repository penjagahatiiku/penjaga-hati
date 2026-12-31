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

/** Batalkan order lewat server web: refund per segmen dihitung server. */
export async function cancelOrderViaServer(orderId: string, reason: string) {
  return mobileAuthFetch(`/api/mobile/orders/${orderId}/cancel`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

/** Kirim ulasan lewat server web: rating mitra dihitung ulang server. */
export async function submitReviewViaServer(
  orderId: string,
  data: { rating: number; comment: string },
) {
  return mobileAuthFetch(`/api/mobile/orders/${orderId}/review`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

/** Terima tawaran lewat server web: segmen dan timeline sama dengan web. */
export async function acceptOfferViaServer(orderId: string) {
  return mobileAuthFetch(`/api/mobile/mitra/orders/${orderId}/accept`, { method: 'POST' });
}

/** Tolak tawaran beralasan lewat server web: tanpa strike untuk tawaran. */
export async function rejectOfferViaServer(orderId: string, reason: string) {
  return mobileAuthFetch(`/api/mobile/mitra/orders/${orderId}/reject`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });
}

/** Langkah tugas aktif mitra lewat server web: transisi dan foto sama dengan web. */
export async function advanceMitraStepViaServer(
  orderId: string,
  status: string,
  photoUrl?: string,
  notes?: string,
) {
  return mobileAuthFetch(`/api/mobile/mitra/orders/${orderId}/step`, {
    method: 'POST',
    body: JSON.stringify({ status, photoUrl, notes }),
  });
}
