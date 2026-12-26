import { describe, expect, it } from 'vitest';
import { mitraNextStep } from './mitraStep';

describe('langkah tugas aktif mitra mobile', () => {
  it('urutan sama dengan web dan foto wajib di langkah lapangan', () => {
    expect(mitraNextStep('accepted')).toEqual({ status: 'in_transit', label: 'Mulai Perjalanan', photoRequired: false });
    expect(mitraNextStep('in_transit')?.photoRequired).toBe(true);
    expect(mitraNextStep('arrived')?.status).toBe('in_progress');
    expect(mitraNextStep('in_progress')).toEqual({ status: 'service_done', label: 'Selesaikan Shift', photoRequired: true });
  });

  it('status akhir dan tak dikenal tidak punya tombol langkah', () => {
    expect(mitraNextStep('service_done')).toBeNull();
    expect(mitraNextStep('completed')).toBeNull();
    expect(mitraNextStep(null)).toBeNull();
  });
});
