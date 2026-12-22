import { createClient } from '@supabase/supabase-js'
import type { User } from '@supabase/supabase-js'
import type { NextRequest } from 'next/server'

/**
 * Validasi JWT Supabase mobile dari header Authorization: Bearer <token>.
 * Dipakai semua Route Handler `/api/mobile/*`.
 */
export async function requireMobileUser(req: NextRequest): Promise<User | null> {
  const header = req.headers.get('authorization') ?? ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token) return null

  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const {
    data: { user },
    error,
  } = await anon.auth.getUser(token)
  if (error || !user) return null
  return user
}
