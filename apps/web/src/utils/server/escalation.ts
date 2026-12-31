/**
 * Logika murni antrean exhausted dan eskalasi admin (PR-17 Fase 4).
 * Satu notifikasi awal per segmen, lalu pengingat berkala dari settings;
 * tidak ada spam per cron. Umur/SLA antrean dihitung sejak pembayaran
 * terverifikasi — definisi yang sama dengan badge SLA tabel pesanan.
 */

export type EscalationSettings = {
  escalationIntervalMinutes: number
  exhaustedSlaMinutes: number
  /** Nomor WA admin piket dari settings; kosong = pakai nomor CS existing. */
  adminWaNumbers: string[]
}

export const ESCALATION_SETTING_KEYS = [
  'dispatch_escalation_interval_minutes',
  'dispatch_exhausted_sla_minutes',
  'dispatch_admin_wa_numbers',
] as const

export const DEFAULT_ESCALATION_SETTINGS: EscalationSettings = {
  escalationIntervalMinutes: 30,
  exhaustedSlaMinutes: 60,
  adminWaNumbers: [],
}

export function parseEscalationSettings(
  rows: Array<{ setting_key: string; setting_value: string | null }> | null | undefined,
): EscalationSettings {
  const map = new Map((rows ?? []).map((r) => [r.setting_key, r.setting_value ?? undefined]))
  const positive = (raw: string | undefined, fallback: number) => {
    const n = Number(raw)
    return Number.isFinite(n) && n > 0 ? n : fallback
  }
  const numbers = (map.get('dispatch_admin_wa_numbers') ?? '')
    .split(',')
    .map((n) => n.replace(/[^0-9]/g, ''))
    .filter((n) => n.length >= 9)
  return {
    escalationIntervalMinutes: positive(
      map.get('dispatch_escalation_interval_minutes'),
      DEFAULT_ESCALATION_SETTINGS.escalationIntervalMinutes,
    ),
    exhaustedSlaMinutes: positive(
      map.get('dispatch_exhausted_sla_minutes'),
      DEFAULT_ESCALATION_SETTINGS.exhaustedSlaMinutes,
    ),
    adminWaNumbers: [...new Set(numbers)],
  }
}

/** Umur tunggu antrean dalam menit sejak pembayaran terverifikasi. */
export function queueAgeMinutes(slaStartAt: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - slaStartAt.getTime()) / 60_000))
}

export type SlaState = 'dalam_sla' | 'lewat_sla' | 'segmen_sudah_mulai'

export function slaState(input: {
  slaStartAt: Date
  startsAt: Date
  now: Date
  slaMinutes: number
}): SlaState {
  if (input.now.getTime() >= input.startsAt.getTime()) return 'segmen_sudah_mulai'
  return queueAgeMinutes(input.slaStartAt, input.now) > input.slaMinutes
    ? 'lewat_sla'
    : 'dalam_sla'
}

export const SLA_LABEL: Record<SlaState, string> = {
  dalam_sla: 'Dalam SLA',
  lewat_sla: 'Lewat SLA',
  segmen_sudah_mulai: 'Segmen sudah mulai, belum ada mitra',
}

export const EXHAUSTED_REASON_LABEL: Record<string, string> = {
  tidak_ada_kandidat: 'Tidak ada kandidat mitra otomatis',
  rs_tanpa_koordinat: 'Rumah sakit belum punya koordinat, perlu admin memilih',
}

/** Format umur tunggu Bahasa Indonesia: "45 menit", "2 jam 5 menit", "3 hari 4 jam". */
export function formatWaitAge(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes))
  if (m < 60) return `${m} menit`
  const hours = Math.floor(m / 60)
  if (hours < 24) return m % 60 ? `${hours} jam ${m % 60} menit` : `${hours} jam`
  const days = Math.floor(hours / 24)
  return hours % 24 ? `${days} hari ${hours % 24} jam` : `${days} hari`
}

export type EscalationDecision =
  | { notify: null }
  | { notify: 'awal' | 'pengingat'; level: number }

/**
 * Notifikasi jatuh tempo?
 * - Belum pernah dinotifikasi -> 'awal' level 1 (satu per segmen).
 * - Sesudah itu hanya bila jeda eskalasi sejak notifikasi terakhir lewat.
 */
export function decideEscalation(input: {
  notifiedAt: Date | null
  lastEscalatedAt: Date | null
  escalationLevel: number
  now: Date
  intervalMinutes: number
}): EscalationDecision {
  if (!input.notifiedAt || input.escalationLevel < 1) {
    return { notify: 'awal', level: 1 }
  }
  const lastMs = (input.lastEscalatedAt ?? input.notifiedAt).getTime()
  if (input.now.getTime() - lastMs >= input.intervalMinutes * 60_000) {
    return { notify: 'pengingat', level: input.escalationLevel + 1 }
  }
  return { notify: null }
}
