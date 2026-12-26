"use client";

/**
 * Jadwal ketersediaan mitra (PR-30, Bagian 6.3): hari dan jam per
 * hari, simpan dengan konfirmasi tersimpan, bentrok dengan segmen
 * diterima ditandai di hari yang bersangkutan.
 */
import { useEffect, useState } from "react";
import { toast } from "@/utils/toast";
import { Button } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/ui/States";
import { formatTanggalJamWib } from "@/lib/format";
import {
  getMyAcceptedSegmentsAction,
  getMyAvailabilityAction,
  saveMyAvailabilityAction,
  type AvailabilityRow,
} from "./actions";

const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

type AcceptedSegment = { id: string; segment_index: number; starts_at: string; ends_at: string };

function hariWib(iso: string): number {
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Jakarta", weekday: "short" }).format(new Date(iso));
  return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(weekday);
}

export default function AvailabilityForm({ onSaved }: { onSaved?: () => void }) {
  const [rows, setRows] = useState<AvailabilityRow[]>([]);
  const [segments, setSegments] = useState<AcceptedSegment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [res, segRes] = await Promise.all([getMyAvailabilityAction(), getMyAcceptedSegmentsAction()]);
    if (res.success) {
      const byDay = new Map((res.data ?? []).map((row) => [row.day_of_week, row]));
      setRows(
        DAYS.map((_, day) => {
          const found = byDay.get(day);
          return {
            day_of_week: day,
            start_time: found?.start_time?.slice(0, 5) ?? "08:00",
            end_time: found?.end_time?.slice(0, 5) ?? "20:00",
            is_available: found?.is_available ?? false,
          };
        }),
      );
      setError(null);
    } else {
      setError("Jadwal gagal dimuat. Coba lagi beberapa saat.");
    }
    if (segRes.success) setSegments(segRes.data as AcceptedSegment[]);
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat halaman dibuka
    void load();
  }, []);

  const update = (day: number, patch: Partial<AvailabilityRow>) =>
    setRows((prev) => prev.map((row) => (row.day_of_week === day ? { ...row, ...patch } : row)));

  const handleSave = async () => {
    setSaving(true);
    const res = await saveMyAvailabilityAction(rows);
    if (res.success) {
      setSavedAt(new Date().toISOString());
      toast.success("Jadwal tersimpan", "Admin dan sistem memakai jadwal ini saat menawarkan tugas.");
      onSaved?.();
    } else {
      toast.error("Jadwal belum tersimpan", res.error || "Periksa jam mulai dan jam selesai tiap hari.");
    }
    setSaving(false);
  };

  if (loading) return <LoadingState label="Memuat jadwal ketersediaan" />;
  if (error) return <ErrorState title="Jadwal gagal dimuat" description={error} onRetry={() => void load()} />;
  if (rows.length === 0) {
    return <EmptyState title="Jadwal belum terisi" description="Isi hari dan jam Anda tersedia, lalu simpan jadwal." />;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-base leading-relaxed text-muted">
        Atur hari dan jam Anda tersedia. Tawaran otomatis hanya datang pada jadwal ini dan saat status Anda Tersedia.
      </p>
      {savedAt ? <Notice tone="success">Jadwal tersimpan pada {formatTanggalJamWib(savedAt)}.</Notice> : null}
      {rows.map((row) => {
        const bentrok = segments.filter((seg) => hariWib(seg.starts_at) === row.day_of_week);
        return (
          <div key={row.day_of_week} className="rounded-card border border-line bg-surface p-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <label className="flex min-h-[44px] min-w-[140px] cursor-pointer items-center gap-3 text-base font-bold text-ink">
                <input
                  type="checkbox"
                  checked={row.is_available}
                  onChange={(e) => update(row.day_of_week, { is_available: e.target.checked })}
                  className="h-5 w-5 accent-[#0E6B5C]"
                />
                {DAYS[row.day_of_week]}
              </label>
              <div className={`flex flex-wrap items-center gap-2 ${row.is_available ? "" : "pointer-events-none opacity-50"}`}>
                <label className="text-sm font-semibold text-ink">
                  Mulai
                  <input
                    type="time"
                    value={row.start_time}
                    disabled={!row.is_available}
                    onChange={(e) => update(row.day_of_week, { start_time: e.target.value })}
                    className="ml-2 min-h-[44px] rounded-control border border-line bg-surface px-2 text-base text-ink"
                  />
                </label>
                <label className="text-sm font-semibold text-ink">
                  Selesai
                  <input
                    type="time"
                    value={row.end_time}
                    disabled={!row.is_available}
                    onChange={(e) => update(row.day_of_week, { end_time: e.target.value })}
                    className="ml-2 min-h-[44px] rounded-control border border-line bg-surface px-2 text-base text-ink"
                  />
                </label>
                <span className="text-sm font-semibold text-muted">{row.is_available ? "Tersedia" : "Libur"}</span>
              </div>
            </div>
            {bentrok.length ? (
              <div className="mt-3">
                <Notice tone="warning">
                  Bentrok perhatian: ada shift diterima pada hari {DAYS[row.day_of_week]},{" "}
                  {bentrok.map((seg) => `shift ${seg.segment_index} ${formatTanggalJamWib(seg.starts_at)}`).join("; ")}.
                  Mengubah jadwal tidak membatalkan shift yang sudah diterima.
                </Notice>
              </div>
            ) : null}
          </div>
        );
      })}
      <div>
        <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto">
          {saving ? "Menyimpan..." : "Simpan Jadwal"}
        </Button>
      </div>
    </div>
  );
}
