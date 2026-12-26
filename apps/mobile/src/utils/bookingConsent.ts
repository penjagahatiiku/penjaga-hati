/**
 * Persetujuan booking mobile (PR-34): sama dengan web, dua centang
 * terpisah wajib sebelum pesanan dikirim, dan field-nya ikut terkirim
 * ke server agar tercatat di timeline. Server menolak bila tidak true.
 */
export interface BookingConsent {
  consentTerms: boolean;
  consentHealthData: boolean;
}

export function bookingConsentMissing(consent: BookingConsent): string[] {
  const missing: string[] = [];
  if (!consent.consentTerms) missing.push('centang persetujuan syarat dan privasi');
  if (!consent.consentHealthData) missing.push('centang persetujuan data kesehatan');
  return missing;
}

export function bookingConsentPayload(consent: BookingConsent): BookingConsent {
  return {
    consentTerms: consent.consentTerms === true,
    consentHealthData: consent.consentHealthData === true,
  };
}
