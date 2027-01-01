"use client";

/**
 * Widget mitra bersama web (PR-30, Bagian 6.3): status ketersediaan
 * besar "Saya Tersedia / Saya Tidak Tersedia" dengan akibatnya,
 * keadaan GPS dan umur titik terakhir, hitung mundur tawaran.
 * Label dan urutan sama dengan layar mitra di app mobile.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";
import { formatSisaWaktu, formatTanggalJamWib, formatUmurWaktu } from "@/lib/format";
import { updateMitraAvailabilityAction, updateMitraLocationAction } from "@/app/mitra/profil/actions";
import { toast } from "@/utils/toast";

export function OfferCountdown({ expiresAt }: { expiresAt: string | null | undefined }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  if (!expiresAt) return <span>Batas waktu menerima belum tercatat.</span>;
  const lewat = new Date(expiresAt).getTime() <= now.getTime();
  return (
    <span className={lewat ? "font-semibold text-danger" : "font-semibold text-warning"}>
      {lewat
        ? "Batas waktu menerima sudah lewat. Tawaran ini akan dialihkan sistem."
        : `Sisa waktu menerima: ${formatSisaWaktu(expiresAt, now).replace(/^sisa /, "")}.`}
    </span>
  );
}

export function GpsStatusText({
  locationUpdatedAt,
  accuracyMeters,
}: {
  locationUpdatedAt: string | null | undefined;
  accuracyMeters?: number | null;
}) {
  if (!locationUpdatedAt) {
    return (
      <p className="text-base text-muted">
        GPS: belum ada titik lokasi tersimpan. Tanpa titik segar Anda tetap bisa dipilih manual,
        tetapi tidak masuk tawaran otomatis.
      </p>
    );
  }
  const umurMenit = (Date.now() - new Date(locationUpdatedAt).getTime()) / 60000;
  const segar = umurMenit <= 15;
  return (
    <p className="text-base text-muted">
      GPS: titik terakhir {formatUmurWaktu(locationUpdatedAt)} ({formatTanggalJamWib(locationUpdatedAt)})
      {accuracyMeters != null ? `, akurasi sekitar ${Math.round(accuracyMeters)} meter` : ""}.{" "}
      {segar
        ? "Titik masih segar untuk tawaran otomatis."
        : "Titik sudah basi, perbarui GPS agar masuk tawaran otomatis."}
    </p>
  );
}

export function AvailabilityCard({
  mitraId,
  isAvailable,
  isVerified,
  hasBankDetails,
  locationUpdatedAt,
  accuracyMeters,
}: {
  mitraId: string;
  isAvailable: boolean;
  isVerified: boolean;
  hasBankDetails: boolean;
  locationUpdatedAt: string | null | undefined;
  accuracyMeters?: number | null;
}) {
  const router = useRouter();
  const [available, setAvailable] = useState(isAvailable);
  const [saving, setSaving] = useState(false);
  const [gpsMsg, setGpsMsg] = useState<string | null>(null);

  const captureLocation = () => {
    if (!navigator.geolocation) {
      setGpsMsg("GPS tidak didukung perangkat ini. Anda tetap bisa dipilih manual.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const res = await updateMitraLocationAction(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
        setGpsMsg(
          res.success
            ? "Titik lokasi tersimpan. Anda siap menerima tawaran otomatis."
            : "Gagal menyimpan titik lokasi. Anda tetap bisa dipilih manual.",
        );
        if (res.success) router.refresh();
      },
      () => setGpsMsg("Izin lokasi ditolak. Anda tetap tersedia untuk pilihan manual, tetapi tidak masuk tawaran otomatis."),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const setStatus = async (next: boolean) => {
    if (saving || next === available) return;
    setSaving(true);
    try {
      const res = await updateMitraAvailabilityAction(mitraId, next);
      if (!res.success) {
        toast.error("Status belum berubah", res.error || "Coba lagi beberapa saat.");
        return;
      }
      setAvailable(next);
      toast.success(next ? "Anda tersedia" : "Anda tidak tersedia", next
        ? "Anda dapat menerima tawaran tugas baru."
        : "Anda tidak menerima tawaran baru. Tugas yang sudah diterima tetap berjalan.");
      if (next) captureLocation();
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  const blockedReason = !isVerified
    ? "Akun Anda belum terverifikasi, jadi status Tersedia belum bisa diaktifkan. Selesaikan dokumen di Profil Saya, lalu tunggu pemeriksaan admin."
    : !hasBankDetails
      ? "Data rekening belum lengkap, jadi status Tersedia belum bisa diaktifkan. Lengkapi rekening di Profil Saya terlebih dahulu."
      : null;

  return (
    <section aria-label="Status ketersediaan" className="rounded-hero border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-bold text-ink">Status Ketersediaan</h2>
      <p className="mt-1 text-base text-muted" role="status">
        {available
          ? "Anda sedang tersedia dan dapat menerima tawaran tugas baru."
          : "Anda sedang tidak tersedia dan tidak menerima tawaran baru. Tugas yang sudah diterima tetap berjalan."}
      </p>
      <div className="mt-3">
        <GpsStatusText locationUpdatedAt={locationUpdatedAt} accuracyMeters={accuracyMeters} />
      </div>
      {blockedReason && !available ? (
        <div className="mt-3">
          <Notice tone="warning">{blockedReason}</Notice>
        </div>
      ) : null}
      {gpsMsg ? (
        <div className="mt-3">
          <Notice>{gpsMsg}</Notice>
        </div>
      ) : null}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <Button
          onClick={() => void setStatus(true)}
          disabled={saving || available || Boolean(blockedReason)}
          aria-pressed={available}
          className="w-full sm:w-auto"
        >
          Saya Tersedia
        </Button>
        <Button
          variant="secondary"
          onClick={() => void setStatus(false)}
          disabled={saving || !available}
          aria-pressed={!available}
          className="w-full sm:w-auto"
        >
          Saya Tidak Tersedia
        </Button>
        <Button variant="secondary" onClick={captureLocation} className="w-full sm:w-auto">
          Perbarui GPS
        </Button>
      </div>
    </section>
  );
}

import AcceptOrderButton from "@/components/actions/mitra/AcceptOrderButton";
import RejectOrderButton from "@/components/actions/mitra/RejectOrderButton";
import { ButtonLink } from "@/components/ui/Button";

/** Tombol terima dan tolak tawaran di beranda, memuat ulang data sesudah berhasil. */
export function OfferActions({
  orderId,
  mitraId,
  acceptDisabled = false,
}: {
  orderId: string;
  mitraId: string;
  acceptDisabled?: boolean;
}) {
  const router = useRouter();
  const refresh = () => router.refresh();
  return (
    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <AcceptOrderButton orderId={orderId} mitraId={mitraId} onSuccess={refresh} disabled={acceptDisabled} />
      <RejectOrderButton orderId={orderId} mitraId={mitraId} onSuccess={refresh} />
      <ButtonLink href={`/mitra/pesanan/${orderId}`} variant="secondary">Lihat Detail Tugas</ButtonLink>
    </div>
  );
}
