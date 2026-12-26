/** Rating hanya dari ulasan nyata; kosong tampil jujur (PR-14). */
export function ratingLabel(rating: number|string|null|undefined, totalReviews?: number|null): string {
  const n = Number(rating)
  if (!rating || !Number.isFinite(n) || n <= 0 || totalReviews === 0) return 'Belum ada ulasan'
  return n.toFixed(1)
}
