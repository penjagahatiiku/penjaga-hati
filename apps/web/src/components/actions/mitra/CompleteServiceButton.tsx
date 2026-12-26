"use client";
import StepButton from "./StepButton";
export interface CompleteServiceButtonProps {
  orderId: string; mitraId: string; onSuccess: () => void | Promise<void>; disabled?: boolean;
  /** Ada segmen berikutnya: label Serah Terima Shift, selain itu Selesaikan Shift. */
  hasNextSegment?: boolean;
}
export default function CompleteServiceButton({ hasNextSegment = false, ...props }: CompleteServiceButtonProps) {
  const label = hasNextSegment ? "Serah Terima Shift" : "Selesaikan Shift";
  return <StepButton {...props} label={label} nextStatus="service_done" step="completed" requirePhoto requireNotes
    modalTitle={label}
    modalDescription={hasNextSegment
      ? "Unggah foto serah terima dan tulis catatan kondisi pasien untuk mitra berikutnya. Foto dan catatan wajib. Shift belum tertutup sebelum mitra berikutnya check-in atau admin mengambil alih."
      : "Unggah foto penutup dan tulis catatan akhir pendampingan. Foto dan catatan wajib."}
    successTitle={hasNextSegment ? "Serah terima terkirim" : "Shift selesai dikerjakan"}
    successBody="Menunggu konfirmasi keluarga atau mitra berikutnya sesuai alur pesanan." />;
}
