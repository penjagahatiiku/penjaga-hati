"use client";

import { useState } from "react";
import { CreditCard, Loader2 } from "lucide-react";
import { toast } from "@/utils/toast";

export default function PayWithMidtransButton({ orderId }: { orderId: string }) {
  const [pending, setPending] = useState(false);

  const pay = async () => {
    setPending(true);
    try {
      const res = await fetch("/api/midtrans/create-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.payment_url) {
        throw new Error(data.error || "Gagal membuat sesi pembayaran.");
      }
      window.location.href = data.payment_url;
    } catch (err) {
      toast.error("Pembayaran gagal dimulai", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Coba lagi sebentar.");
      setPending(false);
    }
  };

  return (
    <button type="button" onClick={pay} disabled={pending} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-evergreen py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50">
      {pending ? <Loader2 size={18} className="animate-spin" /> : <CreditCard size={18} />}
      Bayar dengan Midtrans
    </button>
  );
}

