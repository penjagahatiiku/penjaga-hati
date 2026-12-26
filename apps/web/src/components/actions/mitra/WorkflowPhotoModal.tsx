"use client";

/**
 * Modal foto bukti langkah tugas mitra (PR-30, Bagian 6.3).
 * Foto dari kamera atau galeri, pratinjau, ganti sebelum kirim,
 * batas ukuran dan format tertulis. Gagal unggah bisa coba lagi
 * tanpa mengulang langkah: berkas dan catatan tetap di modal.
 */
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { uploadWorkflowPhotoAction } from "@/app/mitra/pesanan/actions";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/States";
import { compressImage } from "@/utils/imageCompression";

export interface WorkflowPhotoModalProps {
  open: boolean;
  title: string;
  description?: string;
  orderId: string;
  step: string;
  requirePhoto?: boolean;
  requireNotes?: boolean;
  confirmLabel?: string;
  onClose: () => void;
  onConfirm: (proof: { photoUrl?: string; notes?: string }) => Promise<void> | void;
}

export default function WorkflowPhotoModal({
  open,
  title,
  description,
  orderId,
  step,
  requirePhoto = false,
  requireNotes = false,
  confirmLabel = "Konfirmasi",
  onClose,
  onConfirm,
}: WorkflowPhotoModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!["image/jpeg", "image/png"].includes(f.type)) {
      setError("Format foto harus JPG atau PNG. Pilih foto lain.");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError("Ukuran foto maksimal 10 MB. Pilih foto yang lebih kecil.");
      return;
    }
    setError(null);
    const compressed = await compressImage(f);
    setFile(compressed);
    setPreview(URL.createObjectURL(compressed));
  };

  const handleConfirm = async () => {
    if (requirePhoto && !file) {
      setError("Foto bukti wajib untuk langkah ini. Ambil foto dari kamera atau pilih dari galeri.");
      return;
    }
    if (requireNotes && !notes.trim()) {
      setError("Catatan wajib untuk langkah ini. Tulis kondisi pasien dan pesan serah terima.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      let photoUrl: string | undefined;
      if (file) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("orderId", orderId);
        fd.append("step", step);
        const res = await uploadWorkflowPhotoAction(fd);
        if (!res.success || !res.publicUrl) {
          setError("Foto gagal diunggah. Periksa sinyal lalu tekan tombol yang sama untuk coba lagi, langkah tidak perlu diulang.");
          return;
        }
        photoUrl = res.publicUrl;
      }
      await onConfirm({ photoUrl, notes: notes.trim() || undefined });
      setFile(null);
      setPreview(null);
      setNotes("");
    } catch {
      setError("Langkah gagal dikirim. Foto dan catatan tetap tersimpan di layar ini, coba lagi beberapa saat.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-modal bg-surface p-6 shadow-xl">
        <h3 className="text-lg font-bold text-ink">{title}</h3>
        {description ? <p className="mt-2 text-base leading-relaxed text-muted">{description}</p> : null}
        {error ? (
          <div className="mt-3">
            <Notice tone="danger">{error}</Notice>
          </div>
        ) : null}

        <div className="mt-4">
          <p className="text-sm font-semibold text-ink">
            Foto bukti{requirePhoto ? <span className="text-danger"> (wajib)</span> : " (opsional)"}
          </p>
          <p className="mt-1 text-sm text-muted">Format JPG atau PNG, maksimal 10 MB. Ambil dari kamera atau pilih dari galeri.</p>
          {preview ? (
            <div className="mt-2">
              <Image src={preview} alt="Pratinjau foto bukti" width={640} height={360} className="h-48 w-full rounded-card border border-line object-cover" />
              <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={isSubmitting} className="mt-2 w-full">
                Ganti Foto
              </Button>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => inputRef.current?.click()} disabled={isSubmitting} className="mt-2 w-full">
              Ambil atau Pilih Foto
            </Button>
          )}
          <input
            ref={inputRef}
            type="file"
            accept="image/png, image/jpeg"
            capture="environment"
            className="hidden"
            aria-label="Pilih foto bukti"
            onChange={handleFileChange}
          />
        </div>

        <div className="mt-4">
          <TextAreaField
            id={`catatan-${step}`}
            label={requireNotes ? "Catatan serah terima" : "Catatan"}
            help={requireNotes ? "Kondisi pasien, obat terakhir, dan pesan untuk mitra berikutnya atau keluarga." : undefined}
            required={requireNotes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            maxLength={1000}
          />
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={isSubmitting}>Batal</Button>
          <Button onClick={handleConfirm} disabled={isSubmitting}>
            {isSubmitting ? "Mengirim..." : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
