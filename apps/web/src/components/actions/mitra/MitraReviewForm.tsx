"use client";

import { useEffect, useState } from "react";
import { Loader2, Star } from "lucide-react";
import { getMitraReviewForOrderAction, submitMitraReviewAction } from "@/app/mitra/notifikasi/actions";
import { toast } from "@/utils/toast";

export default function MitraReviewForm({ orderId }: { orderId: string }) {
  const [existing, setExisting] = useState<{ rating: number; comment?: string | null } | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await getMitraReviewForOrderAction(orderId);
      if (res.success) setExisting(res.data);
      setLoading(false);
    })();
  }, [orderId]);

  if (loading) return <p className="text-sm text-muted">Memuat penilaian…</p>;
  if (existing) {
    return (
      <div className="rounded-card border border-line bg-surface p-4 text-sm">
        <div className="font-bold text-ink">Penilaian Anda untuk pemesan: {existing.rating}/5</div>
        {existing.comment && <p className="text-muted mt-1">{existing.comment}</p>}
      </div>
    );
  }

  const submit = async () => {
    if (rating < 1) { toast.error("Pilih rating dulu"); return; }
    setPending(true);
    const res = await submitMitraReviewAction(orderId, rating, comment);
    setPending(false);
    if (res.success) { toast.success("Penilaian tersimpan"); setExisting({ rating, comment }); }
    else toast.error("Gagal menilai", res.error || "Terjadi kesalahan");
  };

  return (
    <div className="rounded-card border border-line bg-surface p-4 space-y-3">
      <div className="text-sm font-bold text-ink">Nilai Pemesan</div>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((s) => (
          <button key={s} type="button" onClick={() => setRating(s)} className={s <= rating ? "text-accent" : "text-line"} aria-label={`Rating ${s}`}>
            <Star size={22} fill={s <= rating ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Catatan untuk pemesan (opsional)" rows={2} className="min-h-[48px] w-full rounded-control border border-line px-3 py-2 text-base" />
      <button type="button" onClick={submit} disabled={pending} className="min-h-[44px] flex items-center gap-2 rounded-full bg-brand px-3 py-2 text-sm font-bold text-white disabled:opacity-50">
        {pending && <Loader2 size={14} className="animate-spin" />} Simpan Penilaian
      </button>
    </div>
  );
}
