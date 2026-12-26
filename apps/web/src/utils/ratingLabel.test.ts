import { describe, it, expect } from 'vitest'
import { ratingLabel } from './ratingLabel'
describe('ratingLabel',()=>{
  it('kosong bukan 5.0',()=>{ expect(ratingLabel(null)).toBe('Belum ada ulasan'); expect(ratingLabel(0)).toBe('Belum ada ulasan'); expect(ratingLabel(5,0)).toBe('Belum ada ulasan') })
  it('rating nyata tampil satu desimal',()=>{ expect(ratingLabel(4.666,3)).toBe('4.7') })
})
