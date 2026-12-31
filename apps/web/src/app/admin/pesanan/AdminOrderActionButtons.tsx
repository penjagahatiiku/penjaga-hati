"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { adminPost } from "@/utils/admin/api";
import { toast } from "@/utils/toast";
import { Loader2, UserPlus, CheckCircle, XCircle, X } from "lucide-react";
import ConfirmDialog from "@/components/actions/admin/ConfirmDialog";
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
  /** Tugaskan hanya sesudah pembayaran terverifikasi. */
  paymentVerified?: boolean;
  /** Susun tombol vertikal penuh (kolom Tindakan tabel desktop). */
  stacked?: boolean;
}

export default function AdminOrderActionButtons({
  orderId,
  status,
  currentMitraId,
  availableMitras,
  hospital,
  onStatusUpdate,
  onAssigned,
  paymentVerified = true,
  stacked = false,
}: AdminOrderActionButtonsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [selectedMitraId, setSelectedMitraId] = useState("");
  const [pendingStatus, setPendingStatus] = useState<string | null>(null);
  const [confirmAssign, setConfirmAssign] = useState(false);

  // Dialog tugaskan: Escape menutup, bukan panel absolut yang terpotong tabel.
  useEffect(() => {
    if (!showAssignDialog) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !loading) setShowAssignDialog(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [showAssignDialog, loading]);

  const handleUpdateStatus = async (newStatus: string) => {
    setPendingStatus(null);

    setLoading(true);
    try {
      const res = await adminPost(`/api/admin/orders/${orderId}/status`, { status: newStatus });
      if (res.success) {
        toast.success(
          "Status Diperbarui",
          newStatus === "cancelled" ? "Pesanan dibatalkan." : "Pesanan ditandai selesai."
        );
        onStatusUpdate?.(newStatus);
        router.refresh();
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

    setConfirmAssign(false);
    setLoading(true);
    try {
      const res = await adminPost(`/api/admin/orders/${orderId}/mitra`, { mitraId: selectedMitraId });
      if (res.success) {
        toast.success(
          "Mitra Ditugaskan",
          "Mitra pendamping berhasil ditugaskan untuk pesanan ini."
        );
        setShowAssignDialog(false);
        setSelectedMitraId("");
        onAssigned?.(selectedMitraId);
        router.refresh();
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
    <div className={`flex w-full flex-col gap-2 text-sm ${stacked ? "items-stretch" : "items-stretch sm:w-auto sm:items-end"}`}>
      {loading && (
        <div className="flex items-center gap-1.5 text-muted font-medium py-1">
          <Loader2 size={14} className="animate-spin text-brand" />
          <span>Memproses...</span>
        </div>
      )}

      {!loading && !isFinished && (
        <div className={`flex gap-2 ${stacked ? "flex-col items-stretch" : "flex-col items-stretch sm:flex-row sm:flex-wrap sm:items-center sm:justify-end"}`}>
          {/* Assign Mitra Button & Dialog */}
          {(
            <>
              <button
                type="button"
                disabled={!paymentVerified}
                title={paymentVerified ? undefined : "Pembayaran belum terverifikasi"}
                onClick={() => setShowAssignDialog(true)}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1 rounded-control bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong disabled:cursor-not-allowed disabled:bg-muted"
              >
                <UserPlus size={14} />
                <span>{currentMitraId ? "Ganti Mitra" : "Tugaskan Mitra"}</span>
              </button>
              {!paymentVerified ? (
                <span className="text-sm font-semibold text-warning">Pembayaran belum terverifikasi, penugasan ditahan.</span>
              ) : null}

              {showAssignDialog && (
                <div className="fixed inset-0 z-[100] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" onClick={() => { if (!loading) setShowAssignDialog(false); }}>
                <div className="flex max-h-[92dvh] w-full max-w-lg flex-col gap-3 overflow-y-auto rounded-t-card border border-line bg-surface p-5 text-left shadow-xl sm:rounded-card" role="dialog" aria-modal="true" aria-label={currentMitraId ? "Ganti mitra" : "Tugaskan mitra"} onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-lg font-bold text-ink">
                      {currentMitraId ? "Ganti Mitra" : "Tugaskan Mitra"}
                    </span>
                    <button type="button" aria-label="Tutup dialog tugaskan mitra" onClick={() => setShowAssignDialog(false)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-control border border-line text-ink hover:bg-brand-soft">
                      <X size={18} />
                    </button>
                  </div>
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
                                {d?.rating ? ` · ulasan ${Number(d.rating).toFixed(1).replace(".", ",")}` : " · belum ada ulasan"}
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
                  <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <button
                      type="button"
                      onClick={() => setShowAssignDialog(false)}
                      className="inline-flex min-h-[44px] items-center rounded-control border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft"
                    >
                      Batal
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAssign(true)}
                      disabled={!selectedMitraId || loading}
                      className="inline-flex min-h-[44px] items-center rounded-control bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong disabled:opacity-50"
                    >
                      {currentMitraId ? "Ganti Mitra" : "Tugaskan Mitra"}
                    </button>
                  </div>
                </div>
                </div>
              )}
            </>
          )}

          {/* Complete Order Button */}
          {status === "service_done" && (
            <button
              onClick={() => setPendingStatus("completed")}
              className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1 rounded-control bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong"
            >
              <CheckCircle size={12} />
              <span>Tandai Selesai</span>
            </button>
          )}

          {/* Cancel Order Button */}
          <button
            onClick={() => setPendingStatus("cancelled")}
            className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-1 rounded-control border border-line bg-surface px-4 text-base font-semibold text-danger hover:bg-danger-soft"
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
      <ConfirmDialog
        open={pendingStatus !== null}
        title={pendingStatus === "cancelled" ? "Batalkan Pesanan Ini?" : "Tandai Pesanan Selesai?"}
        description={pendingStatus === "cancelled"
          ? "Pesanan dibatalkan, mitra tidak lagi ditugaskan, dan refund customer masuk antrean proses bila pembayaran sudah terverifikasi."
          : "Pesanan ditutup sebagai selesai. Hak mitra dan riwayat segmen tetap tercatat."}
        confirmLabel={pendingStatus === "cancelled" ? "Batalkan Pesanan" : "Tandai Selesai"}
        danger={pendingStatus === "cancelled"}
        pending={loading}
        onCancel={() => setPendingStatus(null)}
        onConfirm={() => { if (pendingStatus) void handleUpdateStatus(pendingStatus); }}
      />
      <ConfirmDialog
        open={confirmAssign}
        title={currentMitraId ? "Ganti Mitra Pesanan Ini?" : "Tugaskan Mitra Ini?"}
        description={(() => {
          const m = availableMitras.find((x) => x.id === selectedMitraId);
          const u = Array.isArray(m?.users) ? m?.users[0] : m?.users;
          const name = u?.full_name || "Mitra terpilih";
          return currentMitraId
            ? `${name} menggantikan mitra saat ini. Beri tahu customer dan mitra sebelumnya; segmen berjalan mengikuti aturan serah terima.`
            : `${name} ditugaskan mendampingi pasien untuk pesanan ini dan menerima pemberitahuan tugas.`;
        })()}
        confirmLabel={currentMitraId ? "Ganti Mitra" : "Tugaskan Mitra"}
        pending={loading}
        onCancel={() => setConfirmAssign(false)}
        onConfirm={() => void handleAssignMitra()}
      />
    </div>
  );
}


