import { z } from 'zod';

export const BookingSchema = z.object({
  // Mode otomatis: mitraId kosong, sistem memilih per segmen sesudah bayar terverifikasi.
  // Mode manual: customer memilih mitra sendiri, misalnya kenalan.
  mitraSelectionMode: z.enum(['otomatis', 'manual']).default('manual'),
  mitraId: z.string().uuid("ID Mitra tidak valid").optional().nullable(),
  hospitalId: z.string().uuid("ID Rumah Sakit tidak valid"),
  packageId: z.string().uuid("ID Paket tidak valid"),
  patientName: z.string().min(2, "Nama pasien minimal 2 karakter"),
  patientAge: z.coerce.number().min(0, "Umur tidak valid").max(150, "Umur tidak valid"),
  roomNumber: z.string().optional(),
  diagnosis: z.string().min(3, "Diagnosa/keluhan harus diisi dengan jelas"),
  specialNotes: z.string().optional(),
  durationHours: z.coerce.number().min(4, "Durasi minimal 4 jam"),
  startDate: z.string().min(1, "Tanggal mulai harus diisi"),
  startTime: z.string().min(1, "Waktu mulai harus diisi"),
  // Persetujuan (PR-24): opsional di skema bersama karena app mobile
  // belum mengirimnya; jalur web mewajibkan keduanya di server action.
  consentTerms: z.boolean().optional(),
  consentHealthData: z.boolean().optional(),
}).refine((v) => v.mitraSelectionMode === 'otomatis' || !!v.mitraId, {
  message: "Pilih mitra, atau gunakan pilihan otomatis.",
  path: ["mitraId"],
});

export type BookingInput = z.input<typeof BookingSchema>;
