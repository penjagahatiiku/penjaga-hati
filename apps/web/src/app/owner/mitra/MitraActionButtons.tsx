"use client";

import { useState } from "react";
import { approveMitra, suspendUser, unsuspendUser } from "../actions";
import { toast } from "@/utils/toast";
import { Loader2, Check, ShieldAlert, ShieldCheck } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface MitraActionButtonsProps {
  mitraName: string;
  mitraId: string;
  userId: string;
  isVerified: boolean;
  isActive: boolean;
  ownerId: string;
}

export default function MitraActionButtons({
  mitraName,
  mitraId,
  userId, 
  isVerified, 
  isActive, 
  ownerId 
}: MitraActionButtonsProps) {
  const [loadingAction, setLoadingAction] = useState<"approve" | "toggle_active" | null>(null);
  // Aksi destruktif/verifikasi wajib konfirmasi dialog yang menyebut nama
  // mitra (audit UI 31 Des D-Tinggi), bukan klik langsung.
  const [confirming, setConfirming] = useState<"approve" | "toggle_active" | null>(null);

  const handleApprove = async () => {
    if (loadingAction) return;
    setConfirming(null);
    setLoadingAction("approve");
    try {
      const res = await approveMitra(mitraId, ownerId);
      if (res.success) {
        toast.success("Verifikasi Berhasil", "Mitra telah disetujui untuk bertugas.");
      } else {
        toast.error("Gagal Memverifikasi", res.error || "Gagal memproses.");
      }
    } catch (err) {
      toast.error("Terjadi Kesalahan", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memproses.");
    } finally {
      setLoadingAction(null);
    }
  };

  const handleToggleActive = async () => {
    if (loadingAction) return;
    setConfirming(null);
    setLoadingAction("toggle_active");
    try {
      let res;
      if (isActive) {
        res = await suspendUser(userId, ownerId, 'mitra');
      } else {
        res = await unsuspendUser(userId, ownerId, 'mitra');
      }
      
      if (res.success) {
        toast.success(
          isActive ? "Mitra Dinonaktifkan" : "Mitra Diaktifkan",
          isActive ? "Mitra berhasil ditangguhkan." : "Akun mitra berhasil diaktifkan kembali."
        );
      } else {
        toast.error("Gagal Mengubah Status", res.error || "Gagal memproses.");
      }
    } catch (err) {
      toast.error("Terjadi Kesalahan", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memproses.");
    } finally {
      setLoadingAction(null);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {/* Verify Button (only shows if not verified) */}
      {!isVerified && (
        <button
          onClick={() => setConfirming("approve")}
          disabled={loadingAction !== null}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold bg-success hover:bg-success text-white shadow-md shadow-emerald-500/10 disabled:opacity-60 transition-all cursor-pointer"
        >
          {loadingAction === "approve" ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <Check size={13} strokeWidth={3} />
          )}
          Setujui
        </button>
      )}

      {/* Toggle Suspend Button */}
      <button
        onClick={() => setConfirming("toggle_active")}
        disabled={loadingAction !== null}
        className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-bold disabled:opacity-60 transition-all cursor-pointer ${
          isActive 
            ? "bg-page hover:bg-page text-muted border border-line" 
            : "bg-warning hover:bg-warning text-white shadow-md shadow-amber-500/10"
        }`}
      >
        {loadingAction === "toggle_active" ? (
          <Loader2 size={13} className="animate-spin" />
        ) : isActive ? (
          <ShieldAlert size={13} />
        ) : (
          <ShieldCheck size={13} />
        )}
        {isActive ? "Tangguhkan" : "Aktifkan"}
      </button>

      <ConfirmDialog
        open={confirming === "approve"}
        title={`Setujui verifikasi ${mitraName}?`}
        description="Mitra ini ditandai terverifikasi dan dapat menerima tawaran tugas. Pastikan dokumennya sudah diperiksa di halaman detail mitra."
        confirmLabel="Setujui Verifikasi"
        tone="primary"
        busy={loadingAction === "approve"}
        onConfirm={handleApprove}
        onCancel={() => setConfirming(null)}
      />
      <ConfirmDialog
        open={confirming === "toggle_active"}
        title={isActive ? `Tangguhkan ${mitraName}?` : `Aktifkan kembali ${mitraName}?`}
        description={
          isActive
            ? "Akun mitra ini dinonaktifkan dan tidak bisa masuk atau menerima tugas sampai diaktifkan kembali."
            : "Akun mitra ini dapat masuk dan menerima tugas lagi."
        }
        confirmLabel={isActive ? "Tangguhkan Mitra" : "Aktifkan Mitra"}
        tone={isActive ? "danger" : "primary"}
        busy={loadingAction === "toggle_active"}
        onConfirm={handleToggleActive}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}

