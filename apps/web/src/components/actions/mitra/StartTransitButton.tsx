"use client";
import StepButton from "./StepButton";
export interface StartTransitButtonProps { orderId: string; mitraId: string; onSuccess: () => void | Promise<void>; disabled?: boolean }
export default function StartTransitButton(props: StartTransitButtonProps) {
  return <StepButton {...props} label="Mulai Perjalanan" nextStatus="in_transit" step="transit" requirePhoto={false}
    modalTitle="Mulai Perjalanan" modalDescription="Anda menandai sedang dalam perjalanan ke rumah sakit. Foto sebelum berangkat boleh ditambahkan, tidak wajib."
    successTitle="Perjalanan dimulai" successBody="Keluarga dan admin melihat status Mitra dalam Perjalanan." />;
}
