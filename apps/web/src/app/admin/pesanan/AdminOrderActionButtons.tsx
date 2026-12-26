"use client";
import { useState } from "react";
import { adminPost } from "@/utils/admin/api";
import { toast } from "@/utils/toast";
import { Loader2, UserPlus, CheckCircle, XCircle, ChevronDown } from "lucide-react";
import { distanceKmBetween, formatDistanceKm } from "@/utils/geo/distance";

interface MitraOption {
  id: string;
  users?: { full_name: string | null } | { full_name: string | null }[] | null;
  dispatch?: { availableToday?: boolean | null; startTime?: string | null; endTime?: string | null; activeLoad?: number; isAvailable?: boolean | null; rating?: number | null; latitude?: number | null; longitude?: number | null; gpsAgeMinutes?: number | null; gpsAccuracyMeters?: number | null } | null;
}

interface AdminOrderActionButtonsProps {
  orderId: string;
  status: string;
  currentMitraId: string | null;
  availableMitras: MitraOption[];
  hospital?: { latitude?: number | null; longitude?: number | null } | null;
  onStatusUpdate?: (newStatus: string) => void;
  onAssigned?: (mitraId: string) => void;
}

export default function AdminOrderActionButtons({
  orderId,
  status,
  currentMitraId,
  availableMitras,
  hospital,
  onStatusUpdate,
  onAssigned,
}: AdminOrderActionButtonsProps) {
  const [loading, setLoading] = useState(false);
  const [showAssignDropdown, setShowAssignDropdown] = useState(false);
  const [selectedMitraId, setSelectedMitraId] = useState("");

  const handleUpdateStatus = async (newStatus: string, actionName: string) => {
    const akibat = newStatus === "cancelled"
      ? "Pesanan dibatalkan dan refund customer masuk antrean proses bila pembayaran sudah terverifikasi."
      : "Pesanan ditandai selesai.";
    const isConfirmed = await toast.confirm(actionName, akibat);
    if (!isConfirmed) return;

    setLoading(true);
    try {
      const res = await adminPost(`/api/admin/orders/${orderId}/status`, { status: newStatus });
      if (res.success) {
        toast.success(
          "Status Diperbarui",
          newStatus === "cancelled" ? "Pesanan dibatalkan." : "Pesanan ditandai selesai."
        );
        onStatusUpdate?.(newStatus);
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
      const res = await adminPost(`/api/admin/orders/${orderId}/mitra`, { mitraId: selectedMitraId });
      if (res.success) {
        toast.success(
          "Mitra Ditugaskan",
          "Mitra pendamping berhasil ditugaskan untuk pesanan ini."
        );
        setShowAssignDropdown(false);
        setSelectedMitraId("");
        onAssigned?.(selectedMitraId);
      } else {
        toast.error("Gagal Menugaskan", res.error || "Terjadi kesalahan.");
      }
    } catch (err) {
      toast.error("Terjadi Kesalahan", (err instanceof Error ? err.message : "Terjadi kesalahan.") || "Gagal memproses.");
    } finally {
      setLoading(false);
    }
  };

  // Render actions based on status
  const isFinished = ["completed", "cancelled"].includes(status);

  
  return (
    <div className="flex flex-col items-end gap-2 text-sm">
      {loading && (
        <div className="flex items-center gap-1.5 text-muted font-medium py-1">
          <Loader2 size={14} className="animate-spin text-brand" />
          <span>Memproses...</span>
        </div>
      )}

      {!loading && !isFinished && (
        <div className="flex items-center gap-2 flex-wrap justify-end">
          {/* Assign Mitra Button & Dialog */}
          {true && (
            <div className="relative">
              <button
                onClick={() => setShowAssignDropdown(!showAssignDropdown)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-control bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong"
              >
                <UserPlus size={12} />
                <span>{currentMitraId ? "Ganti Mitra" : "Tugaskan Mitra"}</span>
                <ChevronDown size={12} />
              </button>

              {showAssignDropdown && (
                <div className="absolute right-0 z-50 mt-2 flex max-h-[70vh] w-[min(24rem,90vw)] flex-col gap-3 overflow-y-auto rounded-card border border-line bg-surface p-4 text-left shadow-lg" role="group" aria-label="Kandidat mitra">
                  <span className="text-base font-bold text-ink">
                    {currentMitraId ? "Ganti Mitra" : "Tugaskan Mitra"}
                  </span>
                  <p className="text-sm text-muted">
                    Kandidat layak dapat dipilih. Kandidat tidak layak ditampilkan dengan alasannya.
                  </p>
                  {availableMitras.length === 0 ? (
                    <p className="text-base text-muted">Belum ada mitra terverifikasi yang dapat ditugaskan.</p>
                  ) : (
                    <div className="flex flex-col gap-2">
                      {availableMitras.map((m) => {
                        const user = Array.isArray(m.users) ? m.users[0] : m.users;
                        const d = m.dispatch;
                        const alasanTidakLayak: string[] = [];
                        if (d?.isAvailable === false) alasanTidakLayak.push("sedang tidak tersedia");
                        if (d?.availableToday === false) alasanTidakLayak.push("jadwal hari ini tidak tersedia");
                        if (m.id === currentMitraId) alasanTidakLayak.push("mitra yang sedang bertugas");
                        const layak = alasanTidakLayak.length === 0;
                        const dist = formatDistanceKm(distanceKmBetween(
                          { latitude: d?.latitude, longitude: d?.longitude },
                          { latitude: hospital?.latitude, longitude: hospital?.longitude }));
                        const stale = (d?.gpsAgeMinutes ?? 0) > 15;
                        return (
                          <label key={m.id} className={`flex min-h-[44px] items-start gap-3 rounded-control border border-line p-3 ${layak ? "cursor-pointer hover:bg-brand-soft" : "bg-page opacity-80"}`}>
                            <input
                              type="radio"
                              name={`kandidat-${orderId}`}
                              value={m.id}
                              disabled={!layak}
                              checked={selectedMitraId === m.id}
                              onChange={() => setSelectedMitraId(m.id)}
                              className="mt-1 h-5 w-5 shrink-0 accent-brand"
                            />
                            <span className="min-w-0">
                              <span className="block text-base font-bold text-ink">
                                {user?.full_name || "Mitra"} · {layak ? "Layak" : "Tidak Layak"}
                              </span>
                              <span className="block text-sm text-muted">
                                {d?.availableToday === true ? "Tersedia hari ini" : d?.availableToday === false ? "Tidak tersedia hari ini" : "Jadwal hari ini belum diatur"}
                                {d?.activeLoad ? ` · ${d.activeLoad} tugas aktif` : " · tidak ada tugas aktif"}
                                {d?.rating ? ` · ulasan ${Number(d.rating).toFixed(1)}` : " · belum ada ulasan"}
                              </span>
                              <span className="block text-sm text-muted">
                                {dist
                                  ? `Jarak garis lurus ${dist} dari rumah sakit, GPS ${d?.gpsAgeMinutes ?? "?"} menit lalu${d?.gpsAccuracyMeters != null ? `, akurasi ±${Math.round(d.gpsAccuracyMeters)} m` : ""}${stale ? ", titik sudah basi" : ""}.`
                                  : "GPS belum ada, jarak tidak dapat dihitung."}
                              </span>
                              {!layak ? (
                                <span className="block text-sm font-semibold text-danger">
                                  Tidak layak: {alasanTidakLayak.join(", ")}.
                                </span>
                              ) : null}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => setShowAssignDropdown(false)}
                      className="inline-flex min-h-[44px] items-center rounded-control border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft"
                    >
                      Batal
                    </button>
                    <button
                      onClick={handleAssignMitra}
                      disabled={!selectedMitraId}
                      className="inline-flex min-h-[44px] items-center rounded-control bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong disabled:opacity-50"
                    >
                      {currentMitraId ? "Ganti Mitra" : "Tugaskan Mitra"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Complete Order Button */}
          {status === "service_done" && (
            <button
              onClick={() => handleUpdateStatus("completed", "Tandai Selesai")}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-control bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong"
            >
              <CheckCircle size={12} />
              <span>Tandai Selesai</span>
            </button>
          )}

          {/* Cancel Order Button */}
          <button
            onClick={() => handleUpdateStatus("cancelled", "Batalkan Pesanan")}
            className="inline-flex min-h-[44px] items-center gap-1 rounded-control border border-line bg-surface px-4 text-base font-semibold text-danger hover:bg-danger-soft"
          >
            <XCircle size={12} />
            <span>Batalkan Pesanan</span>
          </button>
        </div>
      )}

      {isFinished && (
        <span className="text-[13px] font-black uppercase text-muted tracking-wider">
          Pesanan selesai atau dibatalkan
        </span>
      )}
    </div>
  );
}


