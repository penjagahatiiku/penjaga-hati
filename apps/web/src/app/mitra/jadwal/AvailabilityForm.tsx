"use client";

import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { toast } from "@/utils/toast";
import { getMyAvailabilityAction, saveMyAvailabilityAction, type AvailabilityRow } from "./actions";

const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

export default function AvailabilityForm({ onSaved }: { onSaved?: () => void }) {
  const [rows, setRows] = useState<AvailabilityRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await getMyAvailabilityAction();
      if (res.success) {
        // Lengkapi 7 hari agar formulir selalu utuh.
        const byDay = new Map((res.data ?? []).map((r) => [r.day_of_week, r]));
        setRows(
          DAYS.map((_, day) => {
            const found = byDay.get(day);
            return {
              day_of_week: day,
              start_time: found?.start_time?.slice(0, 5) ?? "08:00",
              end_time: found?.end_time?.slice(0, 5) ?? "20:00",
              is_available: found?.is_available ?? false,
            };
          })
        );
      } else {
        toast.error("Gagal memuat jadwal", res.error);
      }
      setLoading(false);
    })();
  }, []);

  const update = (day: number, patch: Partial<AvailabilityRow>) =>
    setRows((prev) => prev.map((r) => (r.day_of_week === day ? { ...r, ...patch } : r)));

  const handleSave = async () => {
    setSaving(true);
    const res = await saveMyAvailabilityAction(rows);
    if (res.success) {
      toast.success("Jadwal tersimpan");
      onSaved?.();
    } else {
      toast.error("Gagal menyimpan jadwal", res.error);
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8 text-gray-500 text-sm">
        <Loader2 size={18} className="animate-spin mr-2" /> Memuat jadwal...
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-gray-500">
        Atur jam kerja per hari. Admin memakai jadwal ini saat menugaskan pesanan.
      </p>
      {rows.map((row) => (
        <div key={row.day_of_week} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-2xl border border-gray-200 p-3">
          <label className="flex items-center gap-2 min-w-[130px] font-bold text-sm text-brand-navy">
            <input
              type="checkbox"
              checked={row.is_available}
              onChange={(e) => update(row.day_of_week, { is_available: e.target.checked })}
              className="h-4 w-4 accent-emerald-600"
            />
            {DAYS[row.day_of_week]}
          </label>
          <div className={`flex items-center gap-2 ${row.is_available ? "" : "opacity-40 pointer-events-none"}`}>
            <input
              type="time"
              value={row.start_time}
              onChange={(e) => update(row.day_of_week, { start_time: e.target.value })}
              className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
              aria-label={`Jam mulai ${DAYS[row.day_of_week]}`}
            />
            <span className="text-gray-400">–</span>
            <input
              type="time"
              value={row.end_time}
              onChange={(e) => update(row.day_of_week, { end_time: e.target.value })}
              className="rounded-lg border border-gray-300 px-2 py-1.5 text-sm"
              aria-label={`Jam selesai ${DAYS[row.day_of_week]}`}
            />
          </div>
          <span className="text-xs font-semibold text-gray-400">{row.is_available ? "Bersedia" : "Libur"}</span>
        </div>
      ))}
      <button
        onClick={handleSave}
        disabled={saving}
        className="self-start inline-flex items-center gap-2 rounded-full bg-brand-evergreen px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 transition-colors"
      >
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
        Simpan Jadwal
      </button>
    </div>
  );
}
