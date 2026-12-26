"use client";

import { useState } from "react";
import { acceptOrderAction } from "@/app/mitra/pesanan/actions";
import { Button } from "@/components/ui/Button";
import { toast } from "@/utils/toast";

export interface AcceptOrderButtonProps {
  orderId: string;
  mitraId: string;
  onSuccess: () => void | Promise<void>;
  disabled?: boolean;
}

export default function AcceptOrderButton({ orderId, mitraId, onSuccess, disabled = false }: AcceptOrderButtonProps) {
  const [isPending, setIsPending] = useState(false);
  const handleAccept = async () => {
    setIsPending(true);
    try {
      const res = await acceptOrderAction(orderId, mitraId);
      if (res.success) {
        toast.success("Tugas diterima", "Status berubah menjadi Mitra Menerima. Langkah berikutnya tampil di detail tugas.");
        await onSuccess();
      } else {
        toast.error("Tugas belum bisa diterima", res.error || "Coba lagi beberapa saat.");
      }
    } catch {
      toast.error("Tugas belum bisa diterima", "Gagal menghubungi server. Coba lagi beberapa saat.");
    } finally {
      setIsPending(false);
    }
  };
  return (
    <Button onClick={handleAccept} disabled={isPending || disabled} className="w-full sm:w-auto">
      {isPending ? "Memproses..." : "Terima Tugas"}
    </Button>
  );
}
