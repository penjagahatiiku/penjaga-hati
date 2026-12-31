import { formatDistanceKm, ARRIVAL_RADIUS_KM } from './distance'
import { segmentStatusLabel } from '@penjaga-hati/utils'

export { SEGMENT_STATUS_LABEL, segmentStatusLabel } from '@penjaga-hati/utils'

/**
 * Transparansi GPS jujur (PR-19 Fase 4.4). Yang ditampilkan ke customer dan
 * admin adalah jarak garis lurus dari titik terakhir mitra ke RS, akurasi
 * GPS, dan umur titik — bukan ETA, bukan pelacakan realtime, dan customer
 * tidak pernah melihat koordinat mentah mitra.
 */

/** Titik lebih tua dari ini dilabeli basi (sama dengan batas dispatch). */
export const GPS_STALE_MINUTES = 15

export function locationAgeMinutes(
  locationUpdatedAt: string | Date | null | undefined,
  now: Date,
): number | null {
  if (!locationUpdatedAt) return null
  const t = new Date(locationUpdatedAt).getTime()
  if (!Number.isFinite(t)) return null
  return Math.max(0, Math.floor((now.getTime() - t) / 60_000))
}

export function isLocationStale(ageMinutes: number | null): boolean {
  return ageMinutes !== null && ageMinutes > GPS_STALE_MINUTES
}

export function formatLocationAge(ageMinutes: number | null): string | null {
  if (ageMinutes === null) return null
  if (ageMinutes < 1) return 'baru saja'
  if (ageMinutes < 60) return `${ageMinutes} menit lalu`
  const hours = Math.floor(ageMinutes / 60)
  const rest = ageMinutes % 60
  return rest ? `${hours} jam ${rest} menit lalu` : `${hours} jam lalu`
}

export function formatAccuracy(accuracyMeters: number | null | undefined): string | null {
  if (accuracyMeters == null || !Number.isFinite(accuracyMeters) || accuracyMeters < 0) {
    return null
  }
  return `akurasi GPS ±${Math.round(accuracyMeters)} m`
}

export type MitraLocationDescription = {
  /** Baris utama, apa adanya. Tidak mengandung koordinat. */
  headline: string
  /** Rincian akurasi + umur titik + label basi. */
  detail: string | null
  /** Flag radius 300 m, selalu dilabeli bukan bukti tiba. */
  radiusFlag: string | null
  stale: boolean
  hasLocation: boolean
}

export function describeMitraLocation(input: {
  /** Jarak garis lurus titik terakhir mitra ke RS (km), null = tidak diketahui. */
  distanceKm: number | null
  accuracyMeters: number | null | undefined
  locationUpdatedAt: string | Date | null | undefined
  now: Date
  hospitalName?: string | null
}): MitraLocationDescription {
  const age = locationAgeMinutes(input.locationUpdatedAt, input.now)
  const stale = isLocationStale(age)
  const hasLocation = age !== null
  const rs = input.hospitalName?.trim() || 'rumah sakit'
  const distanceText = formatDistanceKm(input.distanceKm)

  if (!hasLocation) {
    return {
      headline: 'Mitra belum membagikan titik GPS',
      detail: 'Mitra tanpa GPS tetap bisa ditugaskan manual oleh admin.',
      radiusFlag: null,
      stale: false,
      hasLocation: false,
    }
  }

  const headline = distanceText
    ? `Titik terakhir mitra berjarak garis lurus ${distanceText} dari ${rs} (bukan perkiraan waktu tiba)`
    : `Titik terakhir mitra tercatat; jarak ke ${rs} tidak diketahui (koordinat RS belum diisi)`

  const detailParts = [
    `diperbarui ${formatLocationAge(age)}`,
    formatAccuracy(input.accuracyMeters),
    stale ? `basi: titik lebih tua dari ${GPS_STALE_MINUTES} menit` : null,
  ].filter(Boolean)

  const radiusFlag =
    input.distanceKm === null
      ? null
      : input.distanceKm <= ARRIVAL_RADIUS_KM
        ? 'Dalam radius 300 m dari RS — bukan bukti tiba; bukti tiba adalah foto dan check-in.'
        : 'Di luar radius 300 m dari RS — bukan bukti belum tiba.'

  return {
    headline,
    detail: detailParts.join(' · '),
    radiusFlag,
    stale,
    hasLocation: true,
  }
}

export type SegmentJourney = {
  segmentIndex: number
  status: string
  label: string
  /** Peristiwa timeline terakhir segmen ini, bila ada. */
  lastEvent: string | null
  lastEventAt: string | null
}

const TIMELINE_EVENT_LABEL: Record<string, string> = {
  mitra_assigned: 'Ditawarkan ke mitra',
  mitra_accepted: 'Mitra menerima tawaran',
  mitra_rejected: 'Mitra menolak tawaran',
  mitra_offer_expired: 'Tawaran kedaluwarsa, mencari kandidat berikutnya',
  dispatch_exhausted: 'Pencarian otomatis habis, admin memilih mitra',
  dispatch_escalated: 'Admin diberi tahu segmen belum ada mitra',
  handover_checkin: 'Mitra pengganti check-in serah terima',
  handover_escalated: 'Admin dieskalasi soal serah terima',
  in_transit: 'Mitra dalam perjalanan',
  arrived: 'Mitra tiba',
  in_progress: 'Pendampingan berlangsung',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  refund_processed: 'Refund terkirim',
  admin_status_change: 'Status diubah admin',
  owner_status_change: 'Status diubah pemilik',
  consent_recorded: 'Persetujuan pemesan tercatat',
  whatsapp_booking_notification: 'Notifikasi WhatsApp pemesanan dikirim',
  waiting_mitra: 'Mencari mitra pendamping',
  accepted: 'Mitra menerima tugas',
  service_done: 'Layanan selesai, menunggu konfirmasi',
}

/**
 * Status perjalanan per segmen dari status segmen + timeline segmen
 * (details.segment_id). Urutan segmen dipertahankan.
 */
export function segmentJourney(
  segments: Array<{ id: string; segment_index: number; status: string }>,
  timeline: Array<{
    event_type: string
    created_at: string
    details?: { segment_id?: string | null } | null
  }>,
): SegmentJourney[] {
  return [...segments]
    .sort((a, b) => a.segment_index - b.segment_index)
    .map((seg) => {
      const events = timeline
        .filter((t) => t.details?.segment_id === seg.id)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      const last = events[events.length - 1]
      return {
        segmentIndex: seg.segment_index,
        status: seg.status,
        label: segmentStatusLabel(seg.status),
        lastEvent: last ? (TIMELINE_EVENT_LABEL[last.event_type] ?? 'Peristiwa pesanan tercatat') : null,
        lastEventAt: last?.created_at ?? null,
      }
    })
}
