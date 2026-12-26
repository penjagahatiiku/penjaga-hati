"use client";

import { useState } from "react";
import { updateOrderStatusAction } from "@/app/mitra/pesanan/actions";
import { Button } from "@/components/ui/Button";
import { toast } from "@/utils/toast";
import WorkflowPhotoModal from "./WorkflowPhotoModal";

/**
 * Satu tombol langkah tugas mitra (PR-30, Bagian 6.3). Label persis:
 * Mulai Perjalanan, Saya Tiba di Rumah Sakit, Mulai Pendampingan,
 * Serah Terima Shift, Selesaikan Shift. Status yang ditulis sama
 * seperti sebelumnya, hanya label dan tampilan yang diselaraskan.
 */
export default function StepButton({
  orderId,
  mitraId,
  onSuccess,
  disabled = false,
  label,
  nextStatus,
  step,
  requirePhoto,
  requireNotes = false,
  modalTitle,
  modalDescription,
  successTitle,
  successBody,
}: {
  orderId: string;
  mitraId: string;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
  label: string;
  nextStatus: "in_transit" | "arrived" | "in_progress" | "service_done";
  step: string;
  requirePhoto: boolean;
  requireNotes?: boolean;
  modalTitle: string;
  modalDescription: string;
  successTitle: string;
  successBody: string;
}) {
  const [isPending, setIsPending] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  const handleConfirm = async (proof: { photoUrl?: string; notes?: string }) => {
    setIsPending(true);
    try {
      const res = await updateOrderStatusAction(orderId, mitraId, nextStatus, proof);
      if (res.success) {
        toast.success(successTitle, successBody);
        setModalOpen(false);
        await onSuccess();
      } else {
        toast.error("Langkah belum tercatat", res.error || "Coba lagi beberapa saat.");
      }
    } catch {
      toast.error("Langkah belum tercatat", "Gagal menghubungi server. Coba lagi beberapa saat.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <>
      <Button onClick={() => setModalOpen(true)} disabled={isPending || disabled} className="w-full sm:w-auto">
        {isPending ? "Memproses..." : label}
      </Button>
      <WorkflowPhotoModal
        open={modalOpen}
        title={modalTitle}
        description={modalDescription}
        orderId={orderId}
        step={step}
        requirePhoto={requirePhoto}
        requireNotes={requireNotes}
        confirmLabel={label}
        onClose={() => setModalOpen(false)}
        onConfirm={handleConfirm}
      />
    </>
  );
}
