"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Loader2, Image as ImageIcon, Camera } from "lucide-react";
import { getOrderPhotosAction } from "@/app/mitra/pesanan/actions";

interface WorkflowPhotosHistoryProps {
  orderId: string;
  /** Trigger refetch saat berubah */
  refreshKey?: number;
}

const STEP_LABELS: Record<string, { label: string; color: string }> = {
  accepted: { label: "Mitra Menerima", color: "bg-brand-tint text-brand-strong" },
  in_transit: { label: "Mitra dalam Perjalanan", color: "bg-warning-soft text-warning" },
  // Data lama sebelum PR-21, hanya dibaca:
  transit: { label: "Mitra dalam Perjalanan", color: "bg-warning-soft text-warning" },
  arrived: { label: "Saya Tiba di Rumah Sakit", color: "bg-brand-tint text-brand-strong" },
  started: { label: "Mulai Pendampingan", color: "bg-brand-soft text-brand-strong" },
  completed: { label: "Selesai", color: "bg-success-soft text-success" },
};

type WorkflowPhoto = { id: string; step: string; photo_url?: string | null; notes?: string | null; created_at?: string | null };

export default function WorkflowPhotosHistory({ orderId, refreshKey }: WorkflowPhotosHistoryProps) {
  const [photos, setPhotos] = useState<WorkflowPhoto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      const res = await getOrderPhotosAction(orderId);
      if (res.success) setPhotos(res.data as WorkflowPhoto[]);
      setLoading(false);
    })();
  }, [orderId, refreshKey]);

  return (
    <div className="flex flex-col rounded-card bg-surface border border-line  overflow-hidden">
      <div className="py-4 px-6 border-b border-line bg-page/50">
        <h2 className="font-bold text-ink text-base flex items-center gap-2">
          <Camera size={18} className="text-brand-strong" />
          Foto dan Catatan Langkah Tugas
        </h2>
      </div>
      <div className="p-6">
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 size={22} className="animate-spin text-brand-strong" />
          </div>
        ) : photos.length === 0 ? (
          <div className="flex flex-col items-center py-6 text-muted">
            <ImageIcon size={36} className="mb-2 opacity-30" />
            <p className="text-sm">Belum ada foto bukti langkah tugas.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {photos.map((p) => {
              const meta = STEP_LABELS[p.step] || { label: "Foto Langkah Tugas", color: "bg-page text-muted" };
              return (
                <div key={p.id} className="flex flex-col rounded-control border border-line overflow-hidden">
                  {p.photo_url ? (
                    <Image src={p.photo_url} alt={meta.label} width={640} height={320} className="w-full h-40 object-cover" />
                  ) : (
                    <div className="w-full h-40 bg-page flex items-center justify-center">
                      <ImageIcon size={28} className="text-line" />
                    </div>
                  )}
                  <div className="p-3 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className={`text-[13px] font-bold uppercase tracking-wider rounded-control px-2 py-0.5 ${meta.color}`}>
                        {meta.label}
                      </span>
                      <span className="text-[13px] text-muted">
                        {new Date(p.created_at ?? "").toLocaleString("id-ID", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {p.notes && <p className="text-sm text-muted leading-relaxed">{p.notes}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}






