import { describe, it, expect, vi, beforeEach } from 'vitest'

// Mock the two supabase client factories before importing the code under test.
const mockGetUser = vi.fn()
const mockSingle = vi.fn()

vi.mock('@/utils/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: mockGetUser },
  }),
}))

vi.mock('@/utils/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          single: mockSingle,
        }),
      }),
    }),
  }),
}))

import { resolveMitraId } from '@/utils/auth/mitra'
import { requireAdmin } from '@/utils/auth/admin'

beforeEach(() => {
  mockGetUser.mockReset()
  mockSingle.mockReset()
})

describe('resolveMitraId', () => {
  it('rejects when not logged in', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null })
    const res = await resolveMitraId()
    expect(res).toEqual({ error: 'Silakan login kembali.' })
  })

  it('rejects when session has no mitra profile', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    mockSingle.mockResolvedValue({ data: null, error: { message: 'not found' } })
    const res = await resolveMitraId()
    expect(res).toEqual({ error: 'Profil mitra tidak ditemukan.' })
  })

  it('rejects when claimedMitraId does not match the session mitra (IDOR)', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    mockSingle.mockResolvedValue({ data: { id: 'mitra-self' }, error: null })
    const res = await resolveMitraId('mitra-other')
    expect(res).toEqual({ error: 'Anda tidak berhak mengakses data mitra lain.' })
  })

  it('resolves the session mitra id when no claim is given', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    mockSingle.mockResolvedValue({ data: { id: 'mitra-self' }, error: null })
    const res = await resolveMitraId()
    expect(res).toEqual({ mitraId: 'mitra-self', userId: 'u1' })
  })

  it('accepts a matching claimedMitraId', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    mockSingle.mockResolvedValue({ data: { id: 'mitra-self' }, error: null })
    const res = await resolveMitraId('mitra-self')
    expect(res).toEqual({ mitraId: 'mitra-self', userId: 'u1' })
  })
})

describe('requireAdmin', () => {
  it('rejects when not logged in', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null })
    const res = await requireAdmin()
    expect(res).toEqual({ error: 'Silakan login kembali.' })
  })

  it('rejects a plain user role (privilege escalation attempt)', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    mockSingle.mockResolvedValue({ data: { role: 'user' }, error: null })
    const res = await requireAdmin()
    expect(res).toEqual({ error: 'Unauthorized' })
  })

  it('accepts an admin role', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    mockSingle.mockResolvedValue({ data: { role: 'admin' }, error: null })
    const res = await requireAdmin()
    expect(res).toEqual({ userId: 'u1', role: 'admin' })
  })

  it('accepts an owner role', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1' } }, error: null })
    mockSingle.mockResolvedValue({ data: { role: 'owner' }, error: null })
    const res = await requireAdmin()
    expect(res).toEqual({ userId: 'u1', role: 'owner' })
  })
})
