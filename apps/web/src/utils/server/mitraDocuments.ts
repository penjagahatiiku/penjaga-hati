export type MitraDoc = { document_type: string; verification_status: string|null; expires_at?: string|null }
export type MitraBank = { bank_name?: string|null; bank_account_number?: string|null; bank_account_name?: string|null }
/** Dokumen wajib terverifikasi sebelum label terverifikasi (PR-13):
 * KTP dan sertifikat pelatihan approved dan belum kedaluwarsa, rekening lengkap. */
export function missingMitraRequirements(docs: MitraDoc[], mitra: MitraBank, now = Date.now()): string[] {
  const ok = (type:string)=>docs.some(d=>d.document_type===type && d.verification_status==='approved'
    && (!d.expires_at || new Date(d.expires_at).getTime() > now))
  const missing: string[] = []
  if (!ok('ktp')) missing.push('KTP terverifikasi')
  if (!ok('certificate')) missing.push('Sertifikat pelatihan terverifikasi')
  if (!mitra.bank_name?.trim() || !mitra.bank_account_number?.trim() || !mitra.bank_account_name?.trim())
    missing.push('Rekening bank lengkap')
  return missing
}

/**
 * Label "Terverifikasi" hanya sah bila flag is_verified menyala DAN
 * dokumen wajib benar-benar approved. Flag bisa menyala dari data lama/
 * seed manual sementara dokumen kosong (temuan uji staging 31 Des 2026:
 * detail mitra admin berlabel VERIFIED dengan dokumen kosong), jadi
 * tampilan admin/owner wajib memakai derivasi ini, bukan flag mentah.
 */
export function isMitraVerified(
  isVerified: boolean | null | undefined,
  docs: MitraDoc[],
  mitra: MitraBank,
  now = Date.now(),
): boolean {
  return isVerified === true && missingMitraRequirements(docs, mitra, now).length === 0
}
