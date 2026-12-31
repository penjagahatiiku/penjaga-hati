/**
 * Identitas dan kanal resmi Penjaga Hati untuk mobile — satu sumber,
 * diselaraskan dengan web:
 * - nama legal: apps/web/src/lib/site.ts (LEGAL_NAME)
 * - nomor WhatsApp CS: apps/web/src/config/whatsapp.ts (CS_NUMBERS)
 * - rekening pembayaran: halaman booking web (PaymentConfirmationStep)
 *
 * Bila suatu kanal belum resmi, isi null: UI menyembunyikan tombolnya
 * daripada mengarah ke nomor/rekening placeholder. Idealnya nilai ini
 * kelak dibaca dari server agar web dan mobile tidak bisa drift.
 */
export const LEGAL_NAME = 'PT Penjaga Hati Indonesia';

/** Nomor WhatsApp CS resmi (format internasional tanpa +), atau null. */
export const OFFICIAL_WHATSAPP_NUMBER: string | null = '628112889959';

export function officialWhatsAppUrl(message?: string): string | null {
  if (!OFFICIAL_WHATSAPP_NUMBER) return null;
  const base = `https://wa.me/${OFFICIAL_WHATSAPP_NUMBER}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** Rekening pembayaran resmi, sama dengan yang tampil di booking web. */
export const OFFICIAL_PAYMENT_ACCOUNT: {
  bankName: string;
  accountNumberDisplay: string;
  accountHolder: string;
} | null = {
  bankName: 'Bank Central Asia (BCA)',
  accountNumberDisplay: '8830 1928 44',
  accountHolder: LEGAL_NAME,
};

const WEB_URL = (process.env.EXPO_PUBLIC_WEB_URL || 'https://penjaga-hati.com').replace(/\/+$/, '');

/** Tautan web mitra untuk fitur yang belum ada di aplikasi mobile. */
export const MITRA_WEB_URLS = {
  dashboard: `${WEB_URL}/mitra/dashboard`,
  pesanan: `${WEB_URL}/mitra/pesanan`,
  jadwal: `${WEB_URL}/mitra/jadwal`,
  pendapatan: `${WEB_URL}/mitra/pendapatan`,
  profil: `${WEB_URL}/mitra/profil`,
  riwayat: `${WEB_URL}/mitra/riwayat`,
} as const;

export function mitraWebOrderUrl(orderId: string): string {
  return `${WEB_URL}/mitra/pesanan/${orderId}`;
}
