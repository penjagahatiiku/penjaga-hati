"use client";

import { useState } from "react";
import { ownerAssignMitra, ownerUpdateOrderStatus } from "../actions";
import { toast } from "@/utils/toast";
import { Loader2, UserPlus, CheckCircle, XCircle, ChevronDown } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { orderStatusLabel } from "@penjaga-hati/utils";

interface MitraOption {
  id: string;
  users?: { full_name?: string | null } | { full_name?: string | null }[] | null;
}

interface OrderActionButtonsProps {
  orderId: string;
  status: string;
  currentMitraId: string | null;
  availableMitras: MitraOption[];
  ownerId: string;
}

export default function OrderActionButtons({
  orderId,
  status,
  currentMitraId,
  availableMitras,
  ownerId,
}: OrderActionButtonsProps) {
  const [loading, setLoading] = useState(false);
  const [showAssignDropdown, setShowAssignDropdown] = useState(false);
  const [selectedMitraId, setSelectedMitraId] = useState("");
  const [confirmingStatus, setConfirmingStatus] = useState<string | null>(null);
  const orderLabel = `#${orderId.slice(0, 8).toUpperCase()}`;

  const handleUpdateStatus = async (newStatus: string) => {
    setConfirmingStatus(null);
    setLoading(true);
    try {
      const res = await ownerUpdateOrderStatus(orderId, newStatus, ownerId);
      if (res.success) {
        toast.success(
          "Status Diperbarui",
          `Pesanan ${orderLabel} sekarang: ${orderStatusLabel(newStatus)}.`
        );
      } else {
        toast.error("Gagal Memperbarui", res.error || "Terjadi kesalahan.");
      }
    } catch (err) {
      toast.error("Terjadi Kesalahan", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memproses.");
    } finally {
      setLoading(false);
    }
  };

  const handleAssignMitra = async () => {
    if (!selectedMitraId) {
      toast.error("Pilih Mitra", "Pilih salah satu mitra pendamping.");
      return;
    }

    setLoading(true);
    try {
      const res = await ownerAssignMitra(orderId, selectedMitraId, ownerId);
      if (res.success) {
        toast.success(
          "Mitra Ditugaskan",
          "Mitra pendamping berhasil ditugaskan untuk pesanan ini."
        );
        setShowAssignDropdown(false);
        setSelectedMitraId("");
      } else {
        toast.error("Gagal Menetapkan", res.error || "Terjadi kesalahan.");
      }
    } catch (err) {
      toast.error("Terjadi Kesalahan", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memproses.");
    } finally {
      setLoading(false);
    }
  };

  // Render actions based on status
  const isFinished = ["completed", "cancelled"].includes(status);
  const isActive = ["accepted", "in_transit", "arrived", "in_progress"].includes(status);
  const isWaiting = status === "waiting_mitra";

  return (
    <div className="flex flex-col items-end gap-2 text-sm">
      {loading && (
        <div className="flex items-center gap-1.5 text-muted font-medium py-1">
          <Loader2 size={14} className="animate-spin text-brand-strong" />
          <span>Memproses...</span>
        </div>
      )}

      {!loading && !isFinished && (
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Assign Mitra Button & Dialog */}
          {(isWaiting || !currentMitraId) && (
            <div className="relative">
              <button
                onClick={() => setShowAssignDropdown(!showAssignDropdown)}
                className="min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-tile bg-brand-deep hover:bg-brand-strong text-white font-bold transition-colors   cursor-pointer"
              >
                <UserPlus size={12} />
                <span>{currentMitraId ? "Ganti Mitra" : "Tugaskan Mitra"}</span>
                <ChevronDown size={12} />
              </button>

              {showAssignDropdown && (
                <div className="absolute right-0 mt-2 w-64 bg-surface rounded-card  border border-line p-3 z-50 flex flex-col gap-2.5">
                  <span className="font-bold text-[13px] uppercase text-muted tracking-wider">
                    Pilih Mitra Pendamping
                  </span>
                  <select
                    value={selectedMitraId}
                    onChange={(e) => setSelectedMitraId(e.target.value)}
                    className="min-h-[48px] w-full bg-page border border-line rounded-tile py-2 px-3 text-base outline-none focus:ring-2 focus:ring-brand/20"
                  >
                    <option value="">Pilih Mitra...</option>
                    {availableMitras.map((m) => {
                      const user = Array.isArray(m.users) ? m.users[0] : m.users;
                      return (
                        <option key={m.id} value={m.id}>
                          {user?.full_name || "Tanpa Nama"}
                        </option>
                      );
                    })}
                  </select>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      onClick={() => setShowAssignDropdown(false)}
                      className="min-h-[44px] px-2.5 py-1.5 rounded-full hover:bg-page text-muted font-semibold"
                    >
                      Batal
                    </button>
                    <button
                      onClick={handleAssignMitra}
                      disabled={!selectedMitraId}
                      className="min-h-[44px] px-3 py-1.5 rounded-full bg-brand hover:bg-brand-strong disabled:opacity-50 text-white font-bold"
                    >
                      Simpan
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Complete Order Button */}
          {isActive && (
            <button
              onClick={() => setConfirmingStatus("completed")}
              className="min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-tile bg-success hover:bg-brand-strong text-white font-bold transition-colors   cursor-pointer"
            >
              <CheckCircle size={12} />
              <span>Selesaikan</span>
            </button>
          )}

          {/* Cancel Order Button */}
          <button
            onClick={() => setConfirmingStatus("cancelled")}
            className="min-h-[44px] flex items-center gap-1 px-3 py-1.5 rounded-tile bg-danger-soft hover:bg-danger-soft text-danger font-bold transition-colors border border-danger cursor-pointer"
          >
            <XCircle size={12} />
            <span>Batalkan</span>
          </button>
        </div>
      )}

      {isFinished && (
        <span className="text-[13px] font-extrabold uppercase text-muted tracking-wider">
          Tidak ada aksi
        </span>
      )}

      <ConfirmDialog
        open={confirmingStatus === "cancelled"}
        title={`Batalkan pesanan ${orderLabel}?`}
        description="Pesanan dibatalkan dari panel owner. Pelanggan dan mitra yang terkait melihat status dibatalkan; refund, bila ada, tetap diproses terpisah."
        confirmLabel="Batalkan Pesanan"
        busy={loading}
        onConfirm={() => handleUpdateStatus("cancelled")}
        onCancel={() => setConfirmingStatus(null)}
      />
      <ConfirmDialog
        open={confirmingStatus === "completed"}
        title={`Selesaikan pesanan ${orderLabel}?`}
        description="Pesanan ditandai selesai dari panel owner, sama seperti konfirmasi selesai pelanggan. Hak mitra tercatat dari snapshot pesanan ini."
        confirmLabel="Selesaikan Pesanan"
        tone="primary"
        busy={loading}
        onConfirm={() => handleUpdateStatus("completed")}
        onCancel={() => setConfirmingStatus(null)}
      />
    </div>
  );
}

