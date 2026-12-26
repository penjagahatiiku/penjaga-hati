"use client";
import StepButton from "./StepButton";
export interface ArriveAtLocationButtonProps { orderId: string; mitraId: string; onSuccess: () => void | Promise<void>; disabled?: boolean }
export default function ArriveAtLocationButton(props: ArriveAtLocationButtonProps) {
  return <StepButton {...props} label="Saya Tiba di Rumah Sakit" nextStatus="arrived" step="arrived" requirePhoto
    modalTitle="Saya Tiba di Rumah Sakit" modalDescription="Unggah foto bukti tiba di rumah sakit. Foto wajib agar keluarga tahu Anda sudah sampai."
    successTitle="Kedatangan tercatat" successBody="Status berubah menjadi Mitra Tiba di Rumah Sakit." />;
}
