"use client";

/**
 * Kartu Online mitra di dashboard (redesign langsung di kode, tanpa Figma).
 * Toggle memakai action existing updateMitraAvailabilityAction + GPS
 * foreground existing updateMitraLocationAction dari halaman profil.
 * Syarat Aktif sama seperti profil: verified + rekening lengkap.
 * GPS ditolak tidak membatalkan Aktif (parity profil #15).
 */
import { useState } from "react";
import { Loader2, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  updateMitraAvailabilityAction,
  updateMitraLocationAction,
} from "@/app/mitra/profil/actions";
import { toast } from "@/utils/toast";

export interface MitraOnlineCardProps {
  mitraId: string;
  initialAvailable: boolean;
  isVerified: boolean;
  hasBankDetails: boolean;
  locationUpdatedAt: string | null;
}

export default function MitraOnlineCard({
  mitraId,
  initialAvailable,
  isVerified,
  hasBankDetails,
  locationUpdatedAt,
}: MitraOnlineCardProps) {
  const router = useRouter();
  const [available, setAvailable] = useState(initialAvailable);
  const [busy, setBusy] = useState(false);
  const [locationMsg, setLocationMsg] = useState<string | null>(
    locationUpdatedAt
      ? `Titik terakhir ${new Date(locationUpdatedAt).toLocaleString("id-ID")}`
      : "Belum ada titik GPS. Aktifkan GPS agar masuk kandidat auto-dispatch.",
  );

  const captureLocation = async (announce: boolean) => {
    if (!navigator.geolocation) {
      if (announce) setLocationMsg("GPS tidak didukung perangkat ini. Anda tetap bisa dipilih manual.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const res = await updateMitraLocationAction(pos.coords.latitude, pos.coords.longitude);
        if (res.success) {
          setLocationMsg("Titik lokasi tersimpan. Anda siap menerima auto-dispatch.");
        } else if (announce) {
          setLocationMsg("Gagal menyimpan titik lokasi. Anda tetap bisa dipilih manual.");
        }
      },
      () => {
        if (announce) {
          setLocationMsg("Izin lokasi ditolak. Anda tetap Aktif manual, tetapi tidak masuk auto-dispatch.");
        }
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const handleToggle = async () => {
    if (busy) return;
    const next = !available;
    if (next && !hasBankDetails) {
      toast.error("Lengkapi rekening dulu", "Anda wajib melengkapi data rekening bank sebelum mengaktifkan status mitra.");
      return;
    }
    if (next && !isVerified) {
      toast.error("Belum terverifikasi", "Akun Anda belum diverifikasi admin. Silakan koordinasi dengan admin terlebih dahulu.");
      return;
    }
    setBusy(true);
    try {
      const res = await updateMitraAvailabilityAction(mitraId, next);
      if (!res.success) throw new Error(res.error);
      setAvailable(next);
      toast.success(
        next ? "Status Aktif" : "Status Nonaktif",
        next ? "Anda kini muncul untuk pelanggan dan kandidat auto-dispatch." : "Anda tidak akan menerima tawaran baru.",
      );
      if (next) void captureLocation(true);
      router.refresh();
    } catch (err) {
      toast.error("Gagal mengubah status: " + (err instanceof Error ? err.message : "Terjadi kesalahan."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Status online mitra"
      className="flex flex-col gap-4 rounded-2xl bg-brand-navy p-5 text-white shadow-sm md:flex-row md:items-center md:justify-between md:p-6"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-black">
          {available ? "Status: Online" : "Status: Offline"}
        </h2>
        <p className="text-sm text-emerald-100/80">
          {available
            ? "Anda siap menerima tawaran. Jaga GPS tetap segar (<15 menit)."
            : "Aktifkan untuk muncul ke pelanggan dan kandidat auto-dispatch."}
        </p>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-emerald-200">
          <MapPin size={15} aria-hidden="true" />
          {locationMsg}
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row md:items-center">
        <button
          type="button"
          onClick={() => void captureLocation(true)}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-brand-navy transition-colors hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <MapPin size={16} aria-hidden="true" />
          Perbarui GPS
        </button>
        <button
          type="button"
          onClick={() => void handleToggle()}
          disabled={busy}
          aria-pressed={available}
          aria-label={available ? "Nonaktifkan status mitra" : "Aktifkan status mitra"}
          className={`relative inline-flex h-12 w-20 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60 ${
            available ? "bg-brand-evergreen" : "bg-gray-500"
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full bg-white shadow transition-transform ${
              available ? "translate-x-9" : "translate-x-1"
            }`}
          >
            {busy ? <Loader2 size={16} className="animate-spin text-gray-500" /> : null}
          </span>
        </button>
      </div>
    </section>
  );
}
