import { describe, expect, it } from 'vitest'
import { summarizeMitraReviews } from './mitraRating'

describe('ringkasan ulasan mitra dari reviews terpublikasi', () => {
  it('satu ulasan 5 bintang tampil 5 dari 1 ulasan (kasus staging 31 Des)', () => {
    expect(summarizeMitraReviews([5])).toEqual({ averageRating: 5, totalReviews: 1 })
  })
  it('rata-rata dibulatkan dua desimal', () => {
    expect(summarizeMitraReviews([5, 4, 4])).toEqual({ averageRating: 4.33, totalReviews: 3 })
  })
  it('belum ada ulasan = null dan 0, bukan 0 bintang', () => {
    expect(summarizeMitraReviews([])).toEqual({ averageRating: null, totalReviews: 0 })
    expect(summarizeMitraReviews([null, undefined])).toEqual({ averageRating: null, totalReviews: 0 })
  })
})
