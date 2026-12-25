import { describe, expect, it } from 'vitest'
import { orderPhotoPath } from './orderPhotos'

describe('orderPhotoPath', () => {
  it('menerima path storage baru apa adanya', () => {
    expect(orderPhotoPath('user-1/order-1-arrived-123.jpg')).toBe(
      'user-1/order-1-arrived-123.jpg',
    )
  })

  it('mengambil path dari URL publik lama agar foto lama tetap bisa ditandatangani', () => {
    expect(
      orderPhotoPath(
        'https://example.supabase.co/storage/v1/object/public/order_photos/user-1/order-1-arrived-123.jpg',
      ),
    ).toBe('user-1/order-1-arrived-123.jpg')
  })

  it('membuang query string signed URL lama', () => {
    expect(orderPhotoPath('user-1/foto.jpg?token=abc')).toBe('user-1/foto.jpg')
  })

  it('null dan kosong menjadi null', () => {
    expect(orderPhotoPath(null)).toBeNull()
    expect(orderPhotoPath(undefined)).toBeNull()
    expect(orderPhotoPath('')).toBeNull()
  })
})
