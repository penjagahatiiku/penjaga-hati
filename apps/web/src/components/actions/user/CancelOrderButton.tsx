"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { cancelOrderAction } from "@/app/user/orders/actions";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/States";
import { formatRupiah } from "@/lib/format";

/**
 * Batalkan Pesanan (PR-29, Bagian 6.2): terlihat, bukan disembunyikan,
 * konfirmasi menyebut akibat refund persis kebijakan per segmen.
 * Angka refund dihitung server, hasil tampil di halaman ini dan
 * status refund tampil pada detail pesanan.
 */
export default function CancelOrderButton({
  orderId,
  orderNumber,
  paymentVerified,
}: {
  orderId: string;
  orderNumber: string;
  paymentVerified: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<string>("");

  async function handleCancel() {
    if (reason.trim().length < 3) {
      setError("Tulis alasan pembatalan, minimal 3 karakter, agar admin dapat memproses refund.");
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await cancelOrderAction(orderId, reason.trim());
      if (!response.success) {
        setError(response.error || "Pembatalan gagal. Coba lagi, atau hubungi admin.");
        return;
      }
      const refund = Number(response.data?.refund_amount ?? 0);
      setResult(
        refund > 0
          ? `Pesanan #${orderNumber} dibatalkan. Refund sebesar ${formatRupiah(refund)} sedang diproses, statusnya tampil pada detail pesanan ini.`
          : `Pesanan #${orderNumber} dibatalkan. Tidak ada refund yang bergerak untuk pesanan ini.`,
      );
      router.refresh();
    } catch {
      setError("Pembatalan gagal terkirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setPending(false);
    }
  }

  if (result) return <Notice tone="warning">{result}</Notice>;

  if (!open) {
    return (
      <Button variant="danger" onClick={() => setOpen(true)} className="w-full">
        Batalkan Pesanan
      </Button>
    );
  }

  return (
    <div className="min-w-0 rounded-tile border-2 border-danger bg-surface px-4 py-4">
      <h3 className="text-lg font-extrabold break-words text-danger">Batalkan pesanan #{orderNumber}?</h3>
      <div className="mt-2 flex flex-col gap-2 text-base leading-relaxed text-ink">
        {paymentVerified ? (
          <>
            <p>
              Akibat refund: karena pendampingan belum berjalan, shift yang belum jalan
              dikembalikan penuh. Pembatalan di tengah shift tidak lewat tombol ini, melainkan
              lewat admin dengan refund proporsional terhadap sisa shift.
            </p>
            <p>
              Angka refund dihitung server saat pembatalan dan statusnya, Refund Sedang Diproses
              sampai Refund Terkirim, tampil pada detail pesanan ini.
            </p>
          </>
        ) : (
          <p>
            Pembayaran pesanan ini belum terverifikasi, jadi tidak ada uang yang bergerak dan
            pesanan dinyatakan batal tanpa refund.
          </p>
        )}
        <p>Mitra yang sudah ditugaskan akan dilepas dari pesanan ini.</p>
      </div>
      <div className="mt-4">
        <TextAreaField
          id="cancelReason"
          label="Alasan pembatalan"
          required
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          error={error || undefined}
        />
      </div>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button variant="danger" onClick={handleCancel} disabled={pending} className="min-h-[48px] flex-1">
          {pending ? "Membatalkan..." : "Ya, Batalkan Pesanan"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending} className="flex-1">
          Tidak Jadi Batal
        </Button>
      </div>
    </div>
  );
}
