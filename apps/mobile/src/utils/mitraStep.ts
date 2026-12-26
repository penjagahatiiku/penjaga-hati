/**
 * Langkah tugas aktif mitra mobile (PR-34): peta status order ke tombol
 * berikutnya, sama urutan dan labelnya dengan web mitra. Foto bukti
 * wajib untuk tiba, mulai pendampingan, dan selesai shift.
 */
export type MitraStepStatus = 'in_transit' | 'arrived' | 'in_progress' | 'service_done';

export interface MitraNextStep {
  status: MitraStepStatus;
  label: string;
  photoRequired: boolean;
}

const NEXT: Record<string, MitraNextStep> = {
  accepted: { status: 'in_transit', label: 'Mulai Perjalanan', photoRequired: false },
  in_transit: { status: 'arrived', label: 'Saya Tiba di Rumah Sakit', photoRequired: true },
  arrived: { status: 'in_progress', label: 'Mulai Pendampingan', photoRequired: true },
  in_progress: { status: 'service_done', label: 'Selesaikan Shift', photoRequired: true },
};

export function mitraNextStep(orderStatus: string | null | undefined): MitraNextStep | null {
  if (!orderStatus) return null;
  return NEXT[orderStatus] ?? null;
}
