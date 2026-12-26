"use client";
import StepButton from "./StepButton";
export interface StartServiceButtonProps { orderId: string; mitraId: string; onSuccess: () => void | Promise<void>; disabled?: boolean }
export default function StartServiceButton(props: StartServiceButtonProps) {
  return <StepButton {...props} label="Mulai Pendampingan" nextStatus="in_progress" step="started" requirePhoto
    modalTitle="Mulai Pendampingan" modalDescription="Mulai setelah Anda benar-benar bersama pasien. Unggah foto bukti memulai pendampingan, foto wajib."
    successTitle="Pendampingan dimulai" successBody="Status berubah menjadi Pendampingan Berjalan." />;
}
