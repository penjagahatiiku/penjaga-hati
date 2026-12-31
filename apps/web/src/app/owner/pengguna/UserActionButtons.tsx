"use client";

import { useState } from "react";
import { toggleUserStatus } from "../actions";
import { toast } from "@/utils/toast";
import { Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface UserActionButtonsProps {
  userName: string;
  userId: string;
  isActive: boolean;
  ownerId: string;
}

export default function UserActionButtons({
  userName,
  userId,
  isActive, 
  ownerId 
}: UserActionButtonsProps) {
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const handleToggle = async () => {
    if (loading) return;
    setConfirming(false);
    setLoading(true);
    try {
      const res = await toggleUserStatus(userId, isActive, ownerId);
      if (res.success) {
        toast.success(
          isActive ? "Pengguna Dinonaktifkan" : "Pengguna Diaktifkan",
          isActive ? "Akun pengguna telah ditangguhkan sementara." : "Akun pengguna telah diaktifkan kembali."
        );
      } else {
        toast.error("Gagal Memperbarui", res.error || "Gagal mengubah status pengguna.");
      }
    } catch (err) {
      toast.error("Terjadi Kesalahan", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memproses perubahan.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    <button
      onClick={() => setConfirming(true)}
      disabled={loading}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-bold disabled:opacity-60 transition-all cursor-pointer ${
        isActive 
          ? "bg-page hover:bg-page text-muted border border-line" 
          : "bg-success hover:bg-success text-white shadow-md shadow-emerald-500/10"
      }`}
    >
      {loading ? (
        <Loader2 size={12} className="animate-spin" />
      ) : isActive ? (
        <ShieldAlert size={12} />
      ) : (
        <ShieldCheck size={12} />
      )}
      {isActive ? "Tangguhkan" : "Aktifkan"}
    </button>
    <ConfirmDialog
      open={confirming}
      title={isActive ? `Tangguhkan ${userName}?` : `Aktifkan kembali ${userName}?`}
      description={
        isActive
          ? "Akun pelanggan ini dinonaktifkan dan tidak bisa masuk atau membuat pesanan sampai diaktifkan kembali."
          : "Akun pelanggan ini dapat masuk dan membuat pesanan lagi."
      }
      confirmLabel={isActive ? "Tangguhkan Pengguna" : "Aktifkan Pengguna"}
      tone={isActive ? "danger" : "primary"}
      busy={loading}
      onConfirm={handleToggle}
      onCancel={() => setConfirming(false)}
    />
    </>
  );
}

