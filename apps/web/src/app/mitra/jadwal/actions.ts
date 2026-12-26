'use server'

import { createClient } from '@/utils/supabase/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { revalidatePath } from 'next/cache'

export type AvailabilityRow = {
  id?: string
  day_of_week: number
  start_time: string
  end_time: string
  is_available: boolean
}

async function assertMitra() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) return { error: 'Silakan login kembali.' }

  const adminClient = createAdminClient()
  const { data: mitra } = await adminClient
    .from('mitras')
    .select('id')
    .eq('user_id', user.id)
    .single()

  if (!mitra) return { error: 'Profil mitra tidak ditemukan.' }
  return { mitraId: mitra.id as string, adminClient }
}

export async function getMyAvailabilityAction() {
  const ctx = await assertMitra()
  if ('error' in ctx) return { success: false, data: [], error: ctx.error }

  const { data, error } = await ctx.adminClient
    .from('mitra_availability_schedule')
    .select('id, day_of_week, start_time, end_time, is_available')
    .eq('mitra_id', ctx.mitraId)
    .order('day_of_week', { ascending: true })

  if (error) return { success: false, data: [], error: error.message }
  return { success: true, data: data ?? [] }
}

export async function saveMyAvailabilityAction(rows: AvailabilityRow[]) {
  const ctx = await assertMitra()
  if ('error' in ctx) return { success: false, error: ctx.error }

  if (!Array.isArray(rows) || rows.length > 7) {
    return { success: false, error: 'Data jadwal tidak valid.' }
  }
  const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
  const seen = new Set<number>()
  for (const r of rows) {
    if (!Number.isInteger(r.day_of_week) || r.day_of_week < 0 || r.day_of_week > 6) {
      return { success: false, error: 'Hari tidak valid.' }
    }
    if (seen.has(r.day_of_week)) return { success: false, error: 'Hari duplikat.' }
    seen.add(r.day_of_week)
    if (r.is_available && (!HHMM.test(r.start_time) || !HHMM.test(r.end_time) || r.start_time >= r.end_time)) {
      return { success: false, error: 'Jam tidak valid (format HH:MM, mulai harus sebelum selesai).' }
    }
  }

  const payload = rows.map((r) => ({
    mitra_id: ctx.mitraId,
    day_of_week: r.day_of_week,
    start_time: r.start_time || '00:00',
    end_time: r.end_time || '00:00',
    is_available: r.is_available,
  }))

  const { error } = await ctx.adminClient
    .from('mitra_availability_schedule')
    .upsert(payload, { onConflict: 'mitra_id,day_of_week' })

  if (error) return { success: false, error: error.message }

  revalidatePath('/mitra/profil')
  revalidatePath('/mitra/dashboard')
  return { success: true }
}

/** Segmen diterima mendatang untuk menandai bentrok jadwal (PR-30). */
export async function getMyAcceptedSegmentsAction() {
  const ctx = await assertMitra()
  if ('error' in ctx) return { success: false, data: [], error: ctx.error }
  const { data, error } = await ctx.adminClient
    .from('order_segments')
    .select('id, segment_index, status, starts_at, ends_at')
    .eq('mitra_id', ctx.mitraId)
    .in('status', ['diterima', 'berangkat', 'tiba', 'berlangsung', 'serah_terima'])
    .gte('ends_at', new Date().toISOString())
    .order('starts_at', { ascending: true })
  if (error) return { success: false, data: [], error: 'Jadwal tugas gagal dimuat.' }
  return { success: true, data: data ?? [] }
}
