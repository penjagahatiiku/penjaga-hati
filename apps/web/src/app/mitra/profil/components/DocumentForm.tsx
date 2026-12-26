"use client";

/**
 * Dokumen verifikasi mitra per berkas (PR-30, Bagian 6.3): status
 * tiap dokumen tampil sendiri, belum unggah, menunggu periksa,
 * terverifikasi, atau ditolak dengan alasan. Tombol unggah dan ganti.
 */
import { useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { saveMitraDocumentAction, deleteMitraDocumentAction } from "@/features/mitra_documents/actions";
import type { UploadDocumentInput } from "@/features/mitra_documents/schema";
import { Button } from "@/components/ui/Button";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { toast } from "@/utils/toast";

export type MitraDocumentRow = {
  id: string;
  document_type?: string | null;
  file_url?: string | null;
  verification_status?: string | null;
  rejection_reason?: string | null;
};

export const DOKUMEN_MITRA = [
  { type: "ktp", label: "Kartu Tanda Penduduk (KTP)" },
  { type: "certificate", label: "Sertifikat Keahlian atau Ijazah" },
  { type: "medical_license", label: "Surat Keterangan atau Lisensi Medis" },
] as const;

export function documentStatusBadge(status: string | null | undefined) {
  if (status === "approved") return <StatusBadge label="Terverifikasi" tone="success" />;
  if (status === "rejected") return <StatusBadge label="Ditolak" tone="danger" />;
  if (status === "pending") return <StatusBadge label="Menunggu Periksa" tone="warning" />;
  return <StatusBadge label="Belum Unggah" tone="neutral" />;
}

interface DocumentFormProps {
  mitraId: string;
  userId: string;
  documents: MitraDocumentRow[];
  onRefresh: () => void;
}

export default function DocumentForm({ mitraId, userId, documents, onRefresh }: DocumentFormProps) {
  const [uploading, setUploading] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>, type: UploadDocumentInput["documentType"]) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Dokumen terlalu besar", "Ukuran berkas maksimal 5 MB.");
      return;
    }
    if (!["image/jpeg", "image/png", "application/pdf"].includes(file.type)) {
      toast.error("Format tidak didukung", "Format dokumen harus JPG, PNG, atau PDF.");
      return;
    }
    setUploading(type);
    try {
      const supabase = createClient();
      const fileExt = file.name.split(".").pop();
      const fileName = `${userId}/${type}-${crypto.randomUUID()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from("mitra_documents").upload(fileName, file, { upsert: true });
      if (uploadError) throw uploadError;
      const res = await saveMitraDocumentAction({ mitraId, documentType: type, fileUrl: fileName });
      if (!res.success) throw new Error(res.error);
      toast.success("Dokumen terunggah", "Status dokumen menjadi Menunggu Periksa.");
      onRefresh();
    } catch (err) {
      toast.error("Dokumen gagal diunggah", err instanceof Error ? err.message : "Coba lagi beberapa saat.");
    } finally {
      setUploading(null);
    }
  };

  const handleDelete = async (docId: string) => {
    const confirmed = await toast.confirm("Hapus Dokumen", "Dokumen ini dihapus dan statusnya kembali Belum Unggah. Lanjutkan?");
    if (!confirmed) return;
    setDeleting(docId);
    try {
      const res = await deleteMitraDocumentAction(mitraId, docId);
      if (!res.success) throw new Error(res.error);
      toast.success("Dokumen dihapus");
      onRefresh();
    } catch (err) {
      toast.error("Dokumen gagal dihapus", err instanceof Error ? err.message : "Coba lagi beberapa saat.");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {DOKUMEN_MITRA.map((config) => {
        const existing = documents.find((doc) => doc.document_type === config.type);
        const status = existing?.verification_status ?? null;
        return (
          <article key={config.type} className="rounded-card border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-ink">{config.label}</h3>
              {documentStatusBadge(status)}
            </div>
            <p className="mt-1 text-sm text-muted">Format JPG, PNG, atau PDF. Maksimal 5 MB.</p>
            {status === "rejected" && existing?.rejection_reason ? (
              <p className="mt-2 text-base text-danger">Alasan ditolak: {existing.rejection_reason}</p>
            ) : null}
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {existing?.file_url ? (
                <a
                  href={existing.file_url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-control border border-line bg-surface px-5 text-base font-semibold text-ink hover:bg-brand-soft"
                >
                  Lihat Dokumen
                </a>
              ) : null}
              {status !== "approved" ? (
                <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-control border border-line bg-surface px-5 text-base font-semibold text-ink hover:bg-brand-soft">
                  {uploading === config.type ? "Mengunggah..." : existing ? "Ganti Dokumen" : "Unggah Dokumen"}
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    className="sr-only"
                    disabled={uploading === config.type}
                    onChange={(e) => handleFileUpload(e, config.type)}
                  />
                </label>
              ) : null}
              {existing && status !== "approved" ? (
                <Button variant="danger" disabled={deleting === existing.id} onClick={() => handleDelete(existing.id)}>
                  {deleting === existing.id ? "Menghapus..." : "Hapus Dokumen"}
                </Button>
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
