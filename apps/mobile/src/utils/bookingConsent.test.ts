import { describe, expect, it } from 'vitest';
import { bookingConsentMissing, bookingConsentPayload } from './bookingConsent';

describe('persetujuan booking mobile sama dengan web', () => {
  it('dua centang wajib, yang kurang disebut satu-satu', () => {
    expect(bookingConsentMissing({ consentTerms: false, consentHealthData: false })).toHaveLength(2);
    expect(bookingConsentMissing({ consentTerms: true, consentHealthData: false })).toEqual([
      'centang persetujuan data kesehatan',
    ]);
    expect(bookingConsentMissing({ consentTerms: true, consentHealthData: true })).toEqual([]);
  });

  it('payload mengirim field consent persis nama server', () => {
    expect(bookingConsentPayload({ consentTerms: true, consentHealthData: true })).toEqual({
      consentTerms: true,
      consentHealthData: true,
    });
  });
});
