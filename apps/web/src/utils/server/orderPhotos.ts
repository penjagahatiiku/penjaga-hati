import { createAdminClient } from '@/utils/supabase/admin'

/**
 * Bucket order_photos privat sejak PR-03. Nilai photo_url yang tersimpan
 * adalah path storage ({mitra_user_id}/{order_id}-{step}-{ts}.ext).
 * Baris lama menyimpan URL publik penuh; keduanya diterima di sini dan
 * diubah menjadi signed URL berumur pendek untuk pihak yang berhak.
 * Pemanggil wajib memeriksa hak akses order sebelum menandatangani.
 */
export function orderPhotoPath(stored: string | null | undefined): string | null {
  if (!stored) return null
  const marker = '/order_photos/'
  const idx = stored.indexOf(marker)
  const path = idx >= 0 ? stored.slice(idx + marker.length) : stored
  const clean = path.split('?')[0].replace(/^\/+/, '')
  return clean || null
}

export async function signOrderPhotoUrl(
  stored: string | null | undefined,
  expiresInSeconds = 300,
): Promise<string | null> {
  const path = orderPhotoPath(stored)
  if (!path) return null
  const adminClient = createAdminClient()
  const { data, error } = await adminClient.storage
    .from('order_photos')
    .createSignedUrl(path, expiresInSeconds)
  if (error || !data?.signedUrl) return null
  return data.signedUrl
}

export async function signOrderPhotoRows<T extends { photo_url?: string | null }>(
  rows: T[],
): Promise<T[]> {
  return Promise.all(
    rows.map(async (row) => ({
      ...row,
      photo_url: row.photo_url ? await signOrderPhotoUrl(row.photo_url) : row.photo_url,
    })),
  )
}
