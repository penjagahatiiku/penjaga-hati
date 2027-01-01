"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Loader2, MapPin, Clock, Camera, CheckCircle2, UploadCloud, History } from "lucide-react";
import {
  submitAttendanceAction,
  getOrderAttendancesAction,
  uploadWorkflowPhotoAction,
} from "@/app/mitra/pesanan/actions";
import { toast } from "@/utils/toast";
import { compressImage } from "@/utils/imageCompression";

type AttendanceRow = { id: string; photo_url?: string | null; check_in_time?: string | null; notes?: string | null; gps_location?: string | null };
interface AttendanceCardProps {
  orderId: string;
  mitraId: string;
}

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export default function AttendanceCard({ orderId, mitraId }: AttendanceCardProps) {
  const [attendances, setAttendances] = useState<AttendanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [gpsAddress, setGpsAddress] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const inputRef = useRef<HTMLInputElement>(null);

  const fetchAttendances = async () => {
    setLoading(true);
    const res = await getOrderAttendancesAction(orderId);
    if (res.success) {
      setAttendances(res.data);
      setLoadFailed(false);
    } else {
      // Gagal muat tidak disamarkan jadi "belum ada absensi".
      setLoadFailed(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    fetchAttendances();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch sekali saat mount
  }, [orderId]);

  // Tick setiap 30 detik untuk update countdown
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const lastCheckIn = attendances.length > 0 ? new Date(attendances[0].check_in_time ?? "").getTime() : null;
  const nextAllowedAt = lastCheckIn ? lastCheckIn + SIX_HOURS_MS : null;
  const canCheckIn = !nextAllowedAt || now >= nextAllowedAt;
  const remainingMs = nextAllowedAt ? Math.max(0, nextAllowedAt - now) : 0;
  const remainingH = Math.floor(remainingMs / 3600000);
  const remainingM = Math.ceil((remainingMs % 3600000) / 60000);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      toast.error("File Terlalu Besar", "Ukuran foto maksimal 5 MB, sama dengan batas server.");
      return;
    }
    // Kompres gambar agar hemat ruang & aman dari limit 1MB Server Action
    const compressed = await compressImage(f);
    setFile(compressed);
    setPreview(URL.createObjectURL(compressed));
  };

  const captureGps = () => {
    if (!navigator.geolocation) {
      setGpsStatus("error");
      toast.warning("GPS Tidak Didukung", "Perangkat tidak mendukung geolokasi.");
      return;
    }
    setGpsStatus("loading");
    setGpsAddress(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setGps(coords);
        setGpsStatus("done");
        // Reverse geocoding untuk pratinjau nama lokasi (OpenStreetMap Nominatim)
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${coords.lat}&lon=${coords.lng}&zoom=18&addressdetails=1`,
            { headers: { "Accept-Language": "id" } }
          );
          const data = await res.json();
          setGpsAddress(data?.display_name || null);
        } catch {
          setGpsAddress(null);
        }
      },
      () => {
        setGpsStatus("error");
        toast.warning("Gagal Ambil Lokasi", "Izinkan akses lokasi untuk absensi.");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async () => {
    if (!file) {
      toast.warning("Foto Diperlukan", "Mohon unggah foto sebagai bukti absensi.");
      return;
    }
    setIsSubmitting(true);
    try {
      // Upload foto
      const fd = new FormData();
      fd.append("file", file);
      fd.append("orderId", orderId);
      fd.append("step", "attendance");
      const upRes = await uploadWorkflowPhotoAction(fd);
      if (!upRes.success || !upRes.publicUrl) {
        toast.error("Gagal Mengunggah", upRes.error || "Upload foto gagal.");
        setIsSubmitting(false);
        return;
      }

      const res = await submitAttendanceAction(orderId, mitraId, {
        photoUrl: upRes.publicUrl,
        gps,
        notes: notes.trim() || undefined,
      });

      if (res.success) {
        toast.success("Absensi Tercatat", "Kehadiran berhasil disimpan.");
        setFile(null);
        setPreview(null);
        setNotes("");
        setGps(null);
        setGpsStatus("idle");
        setGpsAddress(null);
        await fetchAttendances();
      } else {
        toast.error("Gagal Absensi", res.error || "Terjadi kesalahan.");
      }
    } catch (err) {
      toast.error("Gagal menghubungi server", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal menghubungi server.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col rounded-card bg-surface border border-line  overflow-hidden">
      <div className="py-4 px-6 border-b border-line bg-brand-soft flex items-center justify-between">
        <h2 className="font-bold text-ink text-base flex items-center gap-2">
          <Clock size={18} className="text-brand-strong" />
          Absensi Berkala (6 Jam)
        </h2>
        <span className="text-sm font-bold text-brand-strong bg-brand-soft rounded-full px-2.5 py-1">
          {attendances.length}x tercatat
        </span>
      </div>

      <div className="p-6 flex flex-col gap-5">
        {/* Status countdown */}
        {!canCheckIn && (
          <div className="flex items-center gap-3 rounded-control bg-warning-soft border border-line p-3">
            <Clock size={18} className="text-warning shrink-0" />
            <p className="text-sm text-warning">
              Absensi berikutnya dalam{" "}
              <span className="font-bold">
                {remainingH > 0 ? `${remainingH} jam ` : ""}{remainingM} menit
              </span>
            </p>
          </div>
        )}

        {/* Form check-in (hanya jika boleh) */}
        {canCheckIn && (
          <div className="flex flex-col gap-3">
            <label
              htmlFor="foto-absensi"
              className={`min-h-[44px] flex flex-col items-center justify-center w-full h-36 border-2 border-dashed rounded-control cursor-pointer transition-colors overflow-hidden focus-within:ring-2 focus-within:ring-brand focus-within:ring-offset-2 ${
                preview ? "border-success bg-success-soft/40" : "border-line bg-page hover:bg-brand-soft"
              }`}
            >
              {preview ? (
                <Image src={preview} alt="Preview absensi" width={640} height={360} className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center text-center px-4">
                  <UploadCloud className="w-7 h-7 mb-1.5 text-muted" />
                  <p className="text-sm text-muted">
                    <span className="font-bold text-brand-strong">Unggah foto</span> absensi
                  </p>
                </div>
              )}
            </label>
            <input
              ref={inputRef}
              id="foto-absensi"
              type="file"
              accept="image/png, image/jpeg"
              className="sr-only"
              onChange={handleFileChange}
              aria-label="Unggah foto absensi, maksimal 5 MB"
            />
            <p className="text-sm text-muted">Foto absensi wajib, maksimal 5 MB. GPS di bawah ini opsional.</p>

            {/* GPS */}
            <button
              type="button"
              onClick={captureGps}
              className={`min-h-[44px] flex items-center justify-center gap-2 py-2.5 rounded-full border text-sm font-bold transition-colors ${
                gpsStatus === "done"
                  ? "border-line bg-success-soft text-success"
                  : "border-line text-muted hover:bg-page"
              }`}
            >
              {gpsStatus === "loading" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : gpsStatus === "done" ? (
                <CheckCircle2 size={14} />
              ) : (
                <MapPin size={14} />
              )}
              {gpsStatus === "done" ? "Lokasi Terambil (tersimpan saat absensi dikirim)" : "Ambil Lokasi GPS (opsional)"}
            </button>

            <p className="text-sm text-muted">
              Bila GPS diambil, koordinat Anda dikirim ke layanan peta OpenStreetMap (Nominatim) untuk
              menerjemahkan nama lokasi, dan tersimpan bersama absensi bila Anda mengirimnya. Absensi tetap
              bisa dikirim tanpa GPS.
            </p>

            {/* Pratinjau lokasi setelah GPS diambil */}
            {gpsStatus === "done" && gps && (
              <div className="flex flex-col gap-2 rounded-control border border-line bg-success-soft/50 p-3 animate-in fade-in slide-in-from-top-1 duration-300">
                <div className="flex items-start gap-2">
                  <MapPin size={15} className="text-success shrink-0 mt-0.5" />
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13px] font-bold text-success uppercase tracking-wide">Lokasi Anda Saat Ini</span>
                    {gpsAddress ? (
                      <span className="text-sm text-ink leading-snug">{gpsAddress}</span>
                    ) : (
                      <span className="text-sm text-muted italic flex items-center gap-1">
                        <Loader2 size={11} className="animate-spin" /> Mengambil nama lokasi...
                      </span>
                    )}
                    <span className="text-[13px] text-muted mt-0.5 font-mono">
                      {gps.lat.toFixed(5)}, {gps.lng.toFixed(5)}
                    </span>
                  </div>
                </div>
                <a
                  href={`https://www.google.com/maps?q=${gps.lat},${gps.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] inline-flex items-center self-start text-[13px] font-bold text-success underline hover:text-brand-strong"
                >
                  Lihat di Google Maps →
                </a>
              </div>
            )}

            <label htmlFor="catatan-absensi" className="text-sm font-semibold text-ink">
              Catatan kondisi pasien (opsional)
            </label>
            <textarea
              id="catatan-absensi"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Catatan kondisi pasien (opsional)..."
              className="min-h-[48px] w-full rounded-control py-2.5 px-3 bg-page border border-line focus:ring-2 focus:ring-brand focus:border-brand outline-none transition-colors text-base resize-none"
            />

            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="min-h-[44px] flex items-center justify-center gap-2 py-3 rounded-full bg-brand hover:bg-brand-strong text-white font-bold text-sm transition-colors  disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
              <span>Catat Kehadiran</span>
            </button>
          </div>
        )}

        {/* Riwayat absensi */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 text-muted text-sm font-bold uppercase tracking-wider">
            <History size={14} /> Riwayat Absensi
          </div>
          {loading ? (
            <div className="flex justify-center py-4">
              <Loader2 size={20} className="animate-spin text-brand-strong" />
            </div>
          ) : loadFailed ? (
            <p className="text-sm text-danger py-2">
              Riwayat absensi gagal dimuat. Ini bukan berarti belum ada absensi; muat ulang halaman.
            </p>
          ) : attendances.length === 0 ? (
            <p className="text-sm text-muted py-2">Belum ada absensi tercatat.</p>
          ) : (
            <div className="flex flex-col gap-2">
              {attendances.map((att) => (
                <div key={att.id} className="flex items-center gap-3 rounded-control border border-line p-2.5 bg-page/50">
                  {att.photo_url ? (
                    <Image src={att.photo_url} alt="Absensi" width={44} height={44} className="w-11 h-11 rounded-control object-cover shrink-0" />
                  ) : (
                    <div className="w-11 h-11 rounded-control bg-brand-soft flex items-center justify-center shrink-0">
                      <Clock size={18} className="text-brand-strong" />
                    </div>
                  )}
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="font-bold text-ink text-sm">
                      {new Date(att.check_in_time ?? "").toLocaleString("id-ID", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })} WIB
                    </span>
                    {att.notes && <span className="text-[13px] text-muted truncate">{att.notes}</span>}
                    {att.gps_location && (
                      <span className="text-[13px] text-success flex items-center gap-0.5">
                        <MapPin size={10} /> Lokasi tercatat
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}










