/**
 * Gerbang waktu langkah tugas mitra (temuan uji staging 31 Des 2026:
 * shift 2 Jan bisa dijalankan penuh pada 31 Des).
 *
 * Aturan:
 * - Mulai Perjalanan (in_transit): paling awal 2 jam sebelum shift mulai.
 * - Tiba (arrived) / Mulai Pendampingan (in_progress): tidak sebelum
 *   jadwal shift dikurangi 30 menit.
 * - Selesaikan (service_done): hanya sesudah mulai pendampingan tercatat
 *   (started_at segmen / foto langkah 'started'), dan tidak sebelum
 *   catatan itu.
 *
 * Gerbang ini hanya untuk jalur mitra (web + mobile lewat
 * advanceMitraOrderStep). Override admin/owner memakai action terpisah
 * dan tidak melewati fungsi ini.
 */
export type MitraStepGateInput = {
  newStatus: string
  now: Date
  /** Awal shift segmen mitra ini; null bila jadwal tidak diketahui (data lama). */
  shiftStartsAt: Date | null
  /** Waktu mulai pendampingan tercatat; null bila belum ada catatan. */
  careStartedAt: Date | null
}

export type MitraStepGateResult = { allowed: true } | { allowed: false; error: string }

const MINUTE_MS = 60_000

export function formatShiftTimeWib(date: Date): string {
  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
  // id-ID menghasilkan "2 Januari 2027 pukul 08.00"; samakan pemisah jam.
  return `${formatted.replace(' pukul ', ' pukul ')} WIB`
}

export function checkMitraStepTimeGate(input: MitraStepGateInput): MitraStepGateResult {
  const { newStatus, now, shiftStartsAt, careStartedAt } = input

  if (newStatus === 'service_done') {
    if (!careStartedAt) {
      return {
        allowed: false,
        error:
          'Belum bisa menyelesaikan tugas: mulai pendampingan belum tercatat. ' +
          'Jalankan langkah Mulai Pendampingan dulu, atau hubungi admin bila catatan hilang.',
      }
    }
    if (now.getTime() < careStartedAt.getTime()) {
      return {
        allowed: false,
        error: `Belum bisa menyelesaikan tugas sebelum pendampingan dimulai (${formatShiftTimeWib(careStartedAt)}).`,
      }
    }
    return { allowed: true }
  }

  // Tanpa jadwal shift yang diketahui (pesanan lama tanpa segmen dan
  // tanpa start_datetime) gerbang tidak bisa menilai; jangan kunci mitra.
  if (!shiftStartsAt) return { allowed: true }

  const shiftLabel = formatShiftTimeWib(shiftStartsAt)

  if (newStatus === 'in_transit') {
    const earliest = new Date(shiftStartsAt.getTime() - 120 * MINUTE_MS)
    if (now.getTime() < earliest.getTime()) {
      return {
        allowed: false,
        error:
          `Belum bisa memulai perjalanan. Shift Anda mulai ${shiftLabel}; ` +
          `perjalanan baru bisa dimulai paling awal 2 jam sebelumnya, yaitu ${formatShiftTimeWib(earliest)}.`,
      }
    }
    return { allowed: true }
  }

  if (newStatus === 'arrived' || newStatus === 'in_progress') {
    const earliest = new Date(shiftStartsAt.getTime() - 30 * MINUTE_MS)
    const stepLabel = newStatus === 'arrived' ? 'menandai tiba' : 'memulai pendampingan'
    if (now.getTime() < earliest.getTime()) {
      return {
        allowed: false,
        error:
          `Belum bisa ${stepLabel}. Shift Anda mulai ${shiftLabel}; ` +
          `langkah ini baru bisa dilakukan paling awal 30 menit sebelumnya, yaitu ${formatShiftTimeWib(earliest)}.`,
      }
    }
    return { allowed: true }
  }

  return { allowed: true }
}
