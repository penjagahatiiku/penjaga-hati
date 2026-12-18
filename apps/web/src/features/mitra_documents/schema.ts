import { z } from 'zod';

export const documentTypes = ['ktp', 'certificate', 'medical_license'] as const;

// We use File size limits in client side, but here we validate the types
export const UploadDocumentSchema = z.object({
  mitraId: z.string().uuid("ID Mitra tidak valid"),
  documentType: z.enum(documentTypes, {
    message: "Tipe dokumen tidak valid"
  }),
  // Simpan object path bucket (mis. "<user_id>/ktp-....pdf"), bukan public URL.
  fileUrl: z.string().min(3, "Path file kosong").max(500, "Path file terlalu panjang").regex(/^[A-Za-z0-9/_.\-]+$/, "Path file tidak valid")
});

export type UploadDocumentInput = z.infer<typeof UploadDocumentSchema>;
