import 'server-only'
import type { createAdminClient } from '@/utils/supabase/admin'
import {
  parseDispatchSettings,
  rankCandidates,
  decideDispatch,
  DISPATCH_SETTING_KEYS,
  type DispatchCandidate,
} from './dispatch'
import {
  parseOfferTimeoutMinutes,
  offerExpiresAt,
  decideHandover,
  OFFER_TIMEOUT_SETTING_KEY,
} from './offer'
import {
  parseEscalationSettings,
  decideEscalation,
  queueAgeMinutes,
  slaState,
  formatWaitAge,
  SLA_LABEL,
  EXHAUSTED_REASON_LABEL,
  ESCALATION_SETTING_KEYS,
} from './escalation'

type AdminClient = ReturnType<typeof createAdminClient>

type WaitingSegment = {
  id: string
  order_id: string
  segment_index: number
  starts_at: string
  ends_at: string
  dispatch_attempts: number | null
  dispatch_next_retry_at: string | null
  dispatch_exhausted_at: string | null
}

/**
 * Auto-dispatch per segmen shift (PR-16 Fase 4), dipanggil cron terproteksi
 * dan — dengan `immediate` — sesudah verifikasi pembayaran.
 * Kandidat dari RPC get_segment_dispatch_candidates (aktif, terverifikasi,
 * jarak ke RS, jadwal seluruh segmen, bentrok, kuota, rating nyata).
 * Jalur cron tanpa kandidat: coba ulang berkala sampai jendela settings
 * habis, baru exhausted dan masuk antrean admin (PR-17).
 * Jalur `immediate` (verifikasi pembayaran, dibatasi `orderId`): percobaan
 * pertama jalan sekarang juga walau segmen mulai berhari-hari lagi; tanpa
 * kandidat layak segmen langsung exhausted masuk antrean admin dengan
 * alasan jujur, tidak menunggu diam-diam mengandalkan cron.
 * Segmen yang sudah ditawari/diterima tidak pernah disentuh di sini.
 */
export async function runSegmentDispatch(
  adminClient: AdminClient,
  options: { orderId?: string; immediate?: boolean } = {},
) {
  const now = new Date()
  const { data: settingRows } = await adminClient
    .from('system_settings')
    .select('setting_key, setting_value')
    .in('setting_key', [...DISPATCH_SETTING_KEYS, OFFER_TIMEOUT_SETTING_KEY])
  const settings = parseDispatchSettings(settingRows)
  const offerTimeoutMinutes = parseOfferTimeoutMinutes(
    settingRows?.find((r) => r.setting_key === OFFER_TIMEOUT_SETTING_KEY)?.setting_value,
  )

  // Segmen menunggu yang jatuh tempo dicoba: belum pernah / jadwal coba
  // ulang lewat / jendela hampir tutup (percobaan terakhir tidak boleh
  // terlewat hanya karena next_retry melewati batas jendela).
  const cutoffSoon = new Date(
    now.getTime() + settings.retryUntilMinutesBeforeStart * 60_000,
  ).toISOString()
  let segmentQuery = adminClient
    .from('order_segments')
    .select(
      'id, order_id, segment_index, starts_at, ends_at, dispatch_attempts, dispatch_next_retry_at, dispatch_exhausted_at',
    )
    .eq('status', 'menunggu_mitra')
    .is('mitra_id', null)
    .is('dispatch_exhausted_at', null)
  if (options.orderId) segmentQuery = segmentQuery.eq('order_id', options.orderId)
  // Percobaan segera sesudah verifikasi tidak disaring jadwal coba ulang:
  // segmen masa depan jauh pun dicoba sekarang.
  if (!options.immediate) {
    segmentQuery = segmentQuery.or(
      `dispatch_next_retry_at.is.null,dispatch_next_retry_at.lte.${now.toISOString()},starts_at.lte.${cutoffSoon}`,
    )
  }
  const { data: segments, error: segErr } = await segmentQuery
    .order('starts_at', { ascending: true })
    .limit(50)
  if (segErr) {
    console.error('segment dispatch fetch error:', segErr)
    return
  }

  for (const segment of (segments ?? []) as WaitingSegment[]) {
    try {
      await dispatchSegment(
        adminClient,
        segment,
        settings,
        now,
        offerTimeoutMinutes,
        options.immediate === true,
      )
    } catch (err) {
      console.error(`segment dispatch ${segment.id} error:`, err)
    }
  }
}

async function dispatchSegment(
  adminClient: AdminClient,
  segment: WaitingSegment,
  settings: ReturnType<typeof parseDispatchSettings>,
  now: Date,
  offerTimeoutMinutes: number,
  immediateAttempt = false,
) {
  const { data: order } = await adminClient
    .from('orders')
    .select('id, order_number, status, hospital_id, mitra_id')
    .eq('id', segment.order_id)
    .maybeSingle()
  if (!order || ['cancelled', 'completed', 'rejected', 'pending_payment', 'verifying_payment'].includes(order.status)) {
    return
  }
  // Tidak ada penugasan sebelum pembayaran terverifikasi (juga dijaga RPC).
  const { count: verifiedPayments } = await adminClient
    .from('payments')
    .select('id', { count: 'exact', head: true })
    .eq('order_id', order.id)
    .eq('status', 'verified')
  if (!verifiedPayments) return

  const { data: candidateRows, error: candErr } = await adminClient.rpc(
    'get_segment_dispatch_candidates',
    { p_segment_id: segment.id },
  )
  if (candErr) {
    console.error(`segment dispatch candidates ${segment.id}:`, candErr)
    return
  }
  const candidates = rankCandidates((candidateRows ?? []) as DispatchCandidate[])
  const decision = decideDispatch({
    now,
    startsAt: new Date(segment.starts_at),
    nextRetryAt: segment.dispatch_next_retry_at ? new Date(segment.dispatch_next_retry_at) : null,
    exhaustedAt: segment.dispatch_exhausted_at ? new Date(segment.dispatch_exhausted_at) : null,
    candidateCount: candidates.length,
    settings,
    immediateAttempt,
  })
  const attempts = (segment.dispatch_attempts ?? 0) + 1

  if (decision.action === 'skip_exhausted' || decision.action === 'wait_retry') return

  if (decision.action === 'retry_later' || decision.action === 'exhaust') {
    // Alasan jujur: RS tanpa koordinat tidak dikarang jaraknya; segmen
    // ditandai perlu admin bila kebijakan jarak tak diketahui tertutup.
    let reason = 'tidak_ada_kandidat'
    if (!settings.allowUnknownDistance && order.hospital_id) {
      const { data: hospital } = await adminClient
        .from('hospitals')
        .select('latitude, longitude')
        .eq('id', order.hospital_id)
        .maybeSingle()
      if (!hospital || hospital.latitude === null || hospital.longitude === null) {
        reason = 'rs_tanpa_koordinat'
      }
    }
    const exhausted = decision.action === 'exhaust'
    // CAS: hanya segmen yang masih menunggu tanpa mitra yang boleh diubah.
    const { data: updatedRows } = await adminClient
      .from('order_segments')
      .update({
        dispatch_attempts: attempts,
        dispatch_next_retry_at: exhausted ? null : decision.nextRetryAt,
        dispatch_exhausted_at: exhausted ? now.toISOString() : null,
        dispatch_last_reason: reason,
        updated_at: now.toISOString(),
      })
      .eq('id', segment.id)
      .eq('status', 'menunggu_mitra')
      .is('mitra_id', null)
      .is('dispatch_exhausted_at', null)
      .select('id')
    if (exhausted && updatedRows?.length) {
      await adminClient.from('order_timeline').insert({
        order_id: order.id,
        event_type: 'dispatch_exhausted',
        status_before: order.status,
        status_after: order.status,
        details: {
          segment_id: segment.id,
          segment_index: segment.segment_index,
          starts_at: segment.starts_at,
          attempts,
          reason,
          note: immediateAttempt
            ? 'Percobaan dispatch sesudah verifikasi pembayaran tidak menemukan kandidat layak (jarak/GPS tidak diketahui, jadwal, bentrok, atau beban). Segmen masuk antrean admin agar tidak menunggu diam-diam; admin yang memilih mitra.'
            : 'Pencarian mitra otomatis tidak menemukan kandidat sampai batas waktu. Admin yang memilih mitra.',
        },
        triggered_by: 'system',
      })
    }
    return
  }

  // decision.action === 'offer': tawarkan ke kandidat peringkat teratas.
  const top = candidates[0]
  const { data: offeredRows, error: offerErr } = await adminClient
    .from('order_segments')
    .update({
      mitra_id: top.mitra_id,
      status: 'ditawarkan',
      assignment_source: 'otomatis',
      offered_at: now.toISOString(),
      offer_expires_at: offerExpiresAt(now, offerTimeoutMinutes).toISOString(),
      dispatch_attempts: attempts,
      dispatch_next_retry_at: null,
      dispatch_last_reason: null,
      updated_at: now.toISOString(),
    })
    .eq('id', segment.id)
    .eq('status', 'menunggu_mitra')
    .is('mitra_id', null)
    .is('dispatch_exhausted_at', null)
    .select('id')
  if (offerErr) {
    console.error(`segment dispatch offer ${segment.id}:`, offerErr)
    return
  }
  if (!offeredRows?.length) return // sudah ditawari/diterima jalur lain

  // Kolom legacy orders.mitra_id = mitra segmen pertama/berjalan; hanya
  // diisi bila kosong agar tidak menimpa pilihan manual customer/admin.
  if (!order.mitra_id) {
    await adminClient
      .from('orders')
      .update({ mitra_id: top.mitra_id })
      .eq('id', order.id)
      .is('mitra_id', null)
  }

  // Tawaran dikirim push DAN WA (PR-18). Kegagalan salah satu tercatat di
  // timeline, tidak disembunyikan; kedaluwarsa tanpa respons bukan strike.
  const { data: mitraOwner } = await adminClient
    .from('mitras')
    .select('user_id, users!mitras_user_id_fkey(full_name, phone)')
    .eq('id', top.mitra_id)
    .maybeSingle()
  const mitraUser = Array.isArray(mitraOwner?.users) ? mitraOwner.users[0] : mitraOwner?.users
  let pushQueued = false
  if (mitraOwner?.user_id) {
    const { error: pushErr } = await adminClient.from('push_outbox').insert({
      user_id: mitraOwner.user_id,
      title: 'Pesanan baru ditawarkan ke Anda',
      body: `Pesanan ${order.order_number ?? ''} segmen ${segment.segment_index} menunggu persetujuan Anda. Terima atau tolak dalam ${offerTimeoutMinutes} menit; menolak tidak dikenai strike.`,
      data: {
        order_id: order.id,
        segment_id: segment.id,
        status: 'waiting_mitra',
        recipient: 'mitra',
        source: 'auto_dispatch',
      },
    })
    pushQueued = !pushErr
    if (pushErr) console.error(`offer push segment ${segment.id} gagal:`, pushErr)
  }
  let waSent = false
  let waError: string | null = mitraUser?.phone ? null : 'nomor WA mitra tidak ada'
  if (mitraUser?.phone) {
    const { sendWhatsAppNotification } = await import('@/utils/whatsapp')
    const startsWib = new Date(segment.starts_at).toLocaleString('id-ID', {
      timeZone: 'Asia/Jakarta',
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    })
    const waResult = await sendWhatsAppNotification(
      mitraUser.phone,
      `*Penjaga Hati*\nPesanan baru ditawarkan ke Anda: ${order.order_number ?? ''} segmen ${segment.segment_index}, mulai ${startsWib} WIB. ` +
        `Buka aplikasi untuk menerima atau menolak dalam ${offerTimeoutMinutes} menit. Menolak tawaran tidak dikenai strike.`,
    )
    waSent = waResult.success
    waError = waResult.success ? null : (waResult.error ?? 'WA gagal terkirim')
    if (!waResult.success) console.error(`offer WA segment ${segment.id} gagal:`, waResult.error)
  }

  await adminClient.from('order_timeline').insert({
    order_id: order.id,
    event_type: 'mitra_assigned',
    status_before: order.status,
    status_after: order.status,
    details: {
      segment_id: segment.id,
      segment_index: segment.segment_index,
      mitra_id: top.mitra_id,
      source: 'auto_dispatch',
      segment_status: 'ditawarkan',
      offer_expires_at: offerExpiresAt(now, offerTimeoutMinutes).toISOString(),
      push_queued: pushQueued,
      wa_sent: waSent,
      wa_error: waError,
      distance_km: top.distance_km === null ? null : Number(top.distance_km),
      active_segments: top.active_segments,
      average_rating: top.average_rating === null ? null : Number(top.average_rating),
      note: 'Segmen ditawarkan ke mitra; belum diterima sampai mitra menyetujui.',
    },
    triggered_by: 'system',
  })
}

/**
 * Antrean exhausted -> manusia (PR-17 Fase 4). Satu notifikasi awal per
 * segmen ke admin/owner (in-app push_outbox + WA jalur Fonnte existing ke
 * nomor piket settings, fallback nomor CS config), pengingat eskalasi
 * berkala dari settings sampai admin menugaskan manual atau membatalkan.
 * CAS pada dispatch_escalation_level mencegah notifikasi ganda antar-cron.
 */
export async function runExhaustedEscalation(adminClient: AdminClient) {
  const now = new Date()
  const { data: settingRows } = await adminClient
    .from('system_settings')
    .select('setting_key, setting_value')
    .in('setting_key', [...ESCALATION_SETTING_KEYS, 'order_acceptance_timeout_minutes'])
  const settings = parseEscalationSettings(settingRows)
  // Satu definisi SLA penugasan: order_acceptance_timeout_minutes sejak
  // pembayaran terverifikasi (sama tabel + antrean admin).
  const slaMinutes = Math.max(
    1,
    Number(settingRows?.find((r) => r.setting_key === 'order_acceptance_timeout_minutes')?.setting_value ?? 30) || 30,
  )

  const { data: segments, error: segErr } = await adminClient
    .from('order_segments')
    .select(
      'id, order_id, segment_index, starts_at, dispatch_attempts, dispatch_exhausted_at, dispatch_last_reason, dispatch_notified_at, dispatch_escalation_level, dispatch_last_escalated_at',
    )
    .eq('status', 'menunggu_mitra')
    .is('mitra_id', null)
    .not('dispatch_exhausted_at', 'is', null)
    .order('dispatch_exhausted_at', { ascending: true })
    .limit(50)
  if (segErr) {
    console.error('exhausted escalation fetch error:', segErr)
    return
  }
  if (!segments?.length) return

  // Penerima in-app: semua admin dan owner.
  const { data: admins } = await adminClient
    .from('users')
    .select('id')
    .in('role', ['admin', 'owner'])
  const adminIds = (admins ?? []).map((a) => a.id as string)

  for (const segment of segments) {
    try {
      const decision = decideEscalation({
        notifiedAt: segment.dispatch_notified_at ? new Date(segment.dispatch_notified_at) : null,
        lastEscalatedAt: segment.dispatch_last_escalated_at
          ? new Date(segment.dispatch_last_escalated_at)
          : null,
        escalationLevel: segment.dispatch_escalation_level ?? 0,
        now,
        intervalMinutes: settings.escalationIntervalMinutes,
      })
      if (!decision.notify) continue

      // Klaim level dulu (CAS) agar cron bersamaan tidak mengirim dobel.
      const { data: claimedRows } = await adminClient
        .from('order_segments')
        .update({
          dispatch_notified_at: segment.dispatch_notified_at ?? now.toISOString(),
          dispatch_escalation_level: decision.level,
          dispatch_last_escalated_at: now.toISOString(),
          updated_at: now.toISOString(),
        })
        .eq('id', segment.id)
        .eq('status', 'menunggu_mitra')
        .is('mitra_id', null)
        .eq('dispatch_escalation_level', segment.dispatch_escalation_level ?? 0)
        .select('id')
      if (!claimedRows?.length) continue

      const { data: order } = await adminClient
        .from('orders')
        .select('id, order_number, status, hospital_id')
        .eq('id', segment.order_id)
        .maybeSingle()
      if (!order || ['cancelled', 'completed', 'rejected'].includes(order.status)) continue
      const { data: hospital } = order.hospital_id
        ? await adminClient.from('hospitals').select('name').eq('id', order.hospital_id).maybeSingle()
        : { data: null }

      // SLA sejak pembayaran terverifikasi, sama dengan antrean admin;
      // fallback exhausted bila verified_at kosong (data lama).
      const { data: verifiedPayment } = await adminClient
        .from('payments')
        .select('verified_at')
        .eq('order_id', segment.order_id)
        .in('status', ['verified', 'completed'])
        .not('verified_at', 'is', null)
        .order('verified_at', { ascending: true })
        .limit(1)
        .maybeSingle()
      const slaStartAt = new Date(
        verifiedPayment?.verified_at ?? (segment.dispatch_exhausted_at as string),
      )
      const ageMinutes = queueAgeMinutes(slaStartAt, now)
      const state = slaState({
        slaStartAt,
        startsAt: new Date(segment.starts_at),
        now,
        slaMinutes,
      })
      const reasonLabel =
        EXHAUSTED_REASON_LABEL[segment.dispatch_last_reason ?? ''] ??
        'Pencarian mitra otomatis tidak menemukan kandidat'
      const startsWib = new Date(segment.starts_at).toLocaleString('id-ID', {
        timeZone: 'Asia/Jakarta',
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        hour: '2-digit',
        minute: '2-digit',
      })
      const title =
        decision.notify === 'awal'
          ? 'Segmen belum ada mitra, perlu admin memilih'
          : `Pengingat ${decision.level - 1}: segmen masih belum ada mitra`
      const body =
        `Pesanan ${order.order_number ?? ''} segmen ${segment.segment_index}` +
        `${hospital?.name ? ` di ${hospital.name}` : ''} mulai ${startsWib} WIB. ` +
        `${reasonLabel}. Menunggu ${formatWaitAge(ageMinutes)} (${SLA_LABEL[state]}). ` +
        'Tugaskan mitra manual di halaman Pesanan admin.'

      if (adminIds.length) {
        await adminClient.from('push_outbox').insert(
          adminIds.map((userId) => ({
            user_id: userId,
            title,
            body,
            data: {
              order_id: order.id,
              segment_id: segment.id,
              recipient: 'admin',
              source: 'dispatch_exhausted',
              escalation_level: decision.level,
            },
          })),
        )
      }

      // WA admin piket: nomor settings bila diisi, selain itu nomor CS
      // existing dari config (tidak mengarang nomor baru).
      const { sendWhatsAppNotification, WHATSAPP_CONTACTS } = await import('@/utils/whatsapp')
      const waTargets = settings.adminWaNumbers.length
        ? settings.adminWaNumbers
        : [...new Set(WHATSAPP_CONTACTS.CS_NUMBERS)]
      const waResult = await sendWhatsAppNotification(waTargets, `*Penjaga Hati*\n${title}\n${body}`)
      if (!waResult.success) {
        console.error(`exhausted WA segment ${segment.id} gagal:`, waResult.error)
      }

      await adminClient.from('order_timeline').insert({
        order_id: order.id,
        event_type: 'dispatch_escalated',
        status_before: order.status,
        status_after: order.status,
        details: {
          segment_id: segment.id,
          segment_index: segment.segment_index,
          escalation_level: decision.level,
          kind: decision.notify,
          age_minutes: ageMinutes,
          sla_state: state,
          reason: segment.dispatch_last_reason,
          wa_sent: waResult.success,
          note: 'Admin diberi tahu segmen belum ada mitra dan perlu menugaskan manual.',
        },
        triggered_by: 'system',
      })
    } catch (err) {
      console.error(`exhausted escalation ${segment.id} error:`, err)
    }
  }
}

/**
 * Serah terima shift (PR-18): segmen berjalan yang mendekati akhir (jendela
 * tumpang tindih 15 menit) atau sudah lewat, ada segmen berikutnya, tetapi
 * pengganti belum check-in -> eskalasi admin sekali per segmen (push + WA +
 * timeline handover_escalated). Segmen berjalan tidak bisa diselesaikan
 * mitra lama sebelum pengganti check-in (gerbang di action mitra).
 */
export async function runHandoverEscalation(adminClient: AdminClient) {
  const now = new Date()
  const windowStart = new Date(now.getTime() + 15 * 60_000).toISOString()
  const { data: segments, error } = await adminClient
    .from('order_segments')
    .select('id, order_id, segment_index, ends_at, mitra_id')
    .in('status', ['berlangsung', 'serah_terima'])
    .lte('ends_at', windowStart)
    .is('handover_escalated_at', null)
    .order('ends_at', { ascending: true })
    .limit(50)
  if (error) {
    console.error('handover escalation fetch error:', error)
    return
  }
  if (!segments?.length) return

  const { data: admins } = await adminClient
    .from('users')
    .select('id')
    .in('role', ['admin', 'owner'])
  const adminIds = (admins ?? []).map((a) => a.id as string)

  for (const segment of segments) {
    try {
      const { data: next } = await adminClient
        .from('order_segments')
        .select('id, segment_index, mitra_id, status, handover_check_in_at, handover_checklist')
        .eq('order_id', segment.order_id)
        .gt('segment_index', segment.segment_index)
        .neq('status', 'batal')
        .order('segment_index', { ascending: true })
        .limit(1)
        .maybeSingle()
      const decision = decideHandover({
        now,
        currentEndsAt: new Date(segment.ends_at),
        hasNextSegment: !!next,
        replacementCheckedInAt: next?.handover_check_in_at
          ? new Date(next.handover_check_in_at)
          : null,
        checklist: (next?.handover_checklist ?? null) as Record<string, boolean> | null,
      })
      if (decision.action === 'no_next_segment' || decision.action === 'ready') continue
      if (!decision.escalate) continue

      // Klaim sekali (CAS) agar cron bersamaan tidak mengirim dobel.
      const { data: claimed } = await adminClient
        .from('order_segments')
        .update({ handover_escalated_at: now.toISOString(), updated_at: now.toISOString() })
        .eq('id', segment.id)
        .is('handover_escalated_at', null)
        .select('id')
      if (!claimed?.length) continue

      const { data: order } = await adminClient
        .from('orders')
        .select('id, order_number, status')
        .eq('id', segment.order_id)
        .maybeSingle()
      if (!order || ['cancelled', 'completed', 'rejected'].includes(order.status)) continue

      const title = 'Serah terima shift belum ada check-in pengganti'
      const body =
        `Pesanan ${order.order_number ?? ''} segmen ${segment.segment_index} berakhir ` +
        `${new Date(segment.ends_at).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' })} WIB, ` +
        `tetapi mitra pengganti segmen ${next?.segment_index ?? '-'} belum check-in. ` +
        'Segmen berjalan tidak bisa ditutup sebelum pengganti tiba; hubungi kedua mitra.'
      if (adminIds.length) {
        await adminClient.from('push_outbox').insert(
          adminIds.map((userId) => ({
            user_id: userId,
            title,
            body,
            data: {
              order_id: order.id,
              segment_id: segment.id,
              recipient: 'admin',
              source: 'handover_escalated',
            },
          })),
        )
      }
      const { sendWhatsAppNotification, WHATSAPP_CONTACTS } = await import('@/utils/whatsapp')
      const waResult = await sendWhatsAppNotification(
        [...new Set(WHATSAPP_CONTACTS.CS_NUMBERS)],
        `*Penjaga Hati*\n${title}\n${body}`,
      )
      await adminClient.from('order_timeline').insert({
        order_id: order.id,
        event_type: 'handover_escalated',
        status_before: order.status,
        status_after: order.status,
        details: {
          segment_id: segment.id,
          segment_index: segment.segment_index,
          next_segment_id: next?.id ?? null,
          next_segment_index: next?.segment_index ?? null,
          replacement_mitra_id: next?.mitra_id ?? null,
          wa_sent: waResult.success,
          note: 'Admin dieskalasi: pengganti belum check-in menjelang akhir segmen berjalan.',
        },
        triggered_by: 'system',
      })
    } catch (err) {
      console.error(`handover escalation ${segment.id} error:`, err)
    }
  }
}
