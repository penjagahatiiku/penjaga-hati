/**
 * Edge Function: send-push
 *
 * Drain public.push_outbox -> Expo Push API.
 *
 * Dipanggil oleh:
 *   1. pg_net dari trigger orders (fire-and-forget, header `x-pjh-secret`),
 *   2. scheduler manual dengan header `Authorization: Bearer <service key>`
 *      sebagai safety net (mis. Vercel cron `*/2 * * * *`).
 *
 * Auth: fungsi di-deploy dengan `--no-verify-jwt` (pg_net tidak bisa membawa
 * JWT), jadi validasi sendiri: `x-pjh-secret` == PUSH_INTERNAL_SECRET ATAU
 * bearer == SUPABASE_SERVICE_ROLE_KEY.
 *
 * Deploy:
 *   supabase functions deploy send-push --no-verify-jwt
 *   supabase secrets set PUSH_INTERNAL_SECRET='<acak panjang>'
 */

import { createClient } from 'jsr:@supabase/supabase-js@2'

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send'
const EXPO_CHUNK = 95            // Expo max 100/request; sisakan margin
const BATCH_LIMIT = 95

const adminClient = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  { auth: { autoRefreshToken: false, persistSession: false } },
)

interface OutboxRow {
  id: number
  user_id: string
  title: string
  body: string
  data: Record<string, unknown>
}

interface ExpoTicket {
  status: string
  message?: string
  details?: { error?: string }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  try {
    // ── 1. Auth ───────────────────────────────────────────────────────────
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    const internalSecret = Deno.env.get('PUSH_INTERNAL_SECRET') ?? ''
    const sharedSecret = req.headers.get('x-pjh-secret') ?? ''
    const bearer = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')

    const okSecret = internalSecret.length > 0 && sharedSecret === internalSecret
    const okService = serviceKey.length > 0 && bearer === serviceKey
    if (!okSecret && !okService) {
      return json({ error: 'Unauthorized' }, 401)
    }

    // ── 2. Klaim batch atomik ─────────────────────────────────────────────
    const { data: claimed, error: claimError } = await adminClient
      .rpc('claim_push_batch', { p_limit: BATCH_LIMIT })
    if (claimError) throw claimError

    const rows = (claimed ?? []) as OutboxRow[]
    if (rows.length === 0) return json({ sent: 0 })

    // ── 3. Token per user (satu query) ────────────────────────────────────
    const userIds = [...new Set(rows.map((r) => r.user_id))]
    const { data: tokenRows, error: tokenError } = await adminClient
      .from('push_tokens')
      .select('token, user_id')
      .in('user_id', userIds)
    if (tokenError) throw tokenError

    const tokensByUser = new Map<string, string[]>()
    for (const t of tokenRows ?? []) {
      const list = tokensByUser.get(t.user_id) ?? []
      list.push(t.token)
      tokensByUser.set(t.user_id, list)
    }

    // ── 4. Bangun pesan; baris tanpa token langsung dianggap terkirim ──────
    const messages: Array<Record<string, unknown>> = []
    const messageOwner: number[] = [] // selaras index messages -> outbox.id
    const noTokenIds: number[] = []

    for (const row of rows) {
      const tokens = tokensByUser.get(row.user_id) ?? []
      if (tokens.length === 0) {
        noTokenIds.push(row.id)
        continue
      }
      for (const token of tokens) {
        messages.push({
          to: token,
          title: row.title,
          body: row.body,
          data: { ...row.data, outbox_id: row.id },
        })
        messageOwner.push(row.id)
      }
    }

    if (noTokenIds.length > 0) {
      await adminClient.from('push_outbox').update({ status: 'sent' }).in('id', noTokenIds)
    }

    if (messages.length === 0) {
      return json({ sent: 0, noTokens: noTokenIds.length, claimed: rows.length })
    }

    // ── 5. Kirim per chunk <=95 ────────────────────────────────────────────
    const failedRows = new Map<number, string>() // outbox.id -> error
    const okRows = new Set<number>()
    const deadTokens: string[] = []
    let firstError = ''

    for (let i = 0; i < messages.length; i += EXPO_CHUNK) {
      const chunk = messages.slice(i, i + EXPO_CHUNK)
      const owners = messageOwner.slice(i, i + EXPO_CHUNK)

      const expoRes = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(chunk),
      })

      const raw = await expoRes.text()
      let tickets: ExpoTicket[] = []
      try {
        const parsed = JSON.parse(raw) as { data?: Record<string, ExpoTicket> }
        tickets = Object.values(parsed.data ?? {})
      } catch {
        // respons bukan JSON -> perlakukan seluruh chunk sebagai gagal (retry)
      }

      if (!expoRes.ok && tickets.length === 0) {
        if (!firstError) firstError = `Expo HTTP ${expoRes.status}`
        owners.forEach((id) => failedRows.set(id, `Expo HTTP ${expoRes.status}`))
        continue
      }

      owners.forEach((id, j) => {
        const ticket = tickets[j]
        if (!ticket) return // tidak tertiket -> tetap 'sending', crash-recovery 5 mnt
        if (ticket.status === 'ok') {
          if (!failedRows.has(id)) okRows.add(id)
        } else {
          okRows.delete(id)
          failedRows.set(id, ticket.message ?? 'expo error')
          if (ticket.details?.error === 'DeviceNotRegistered') {
            const m = chunk[j] as { to?: string }
            if (m?.to) deadTokens.push(m.to)
          }
        }
      })
    }

    // ── 6. Tulis status balik ───────────────────────────────────────────────
    const okIds = [...okRows].filter((id) => !failedRows.has(id))
    if (okIds.length > 0) {
      await adminClient.from('push_outbox').update({ status: 'sent' }).in('id', okIds)
    }
    const failIds = [...failedRows.keys()]
    if (failIds.length > 0) {
      await adminClient
        .from('push_outbox')
        .update({ status: 'failed', last_error: firstError || failedRows.get(failIds[0]) || 'expo error' })
        .in('id', failIds)
      await adminClient.rpc('bump_push_attempts', { p_ids: failIds })
    }

    if (deadTokens.length > 0) {
      await adminClient.from('push_tokens').delete().in('token', deadTokens)
    }

    return json({
      sent: okIds.length,
      failed: failIds.length,
      noTokens: noTokenIds.length,
      claimed: rows.length,
    })
  } catch (err) {
    console.error('send-push error:', err)
    return json({ error: err instanceof Error ? err.message : 'internal error' }, 500)
  }
})
