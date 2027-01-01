"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { submitReviewAction } from "@/app/user/orders/reviews";
import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/States";

const RATING_LABELS = ["", "Buruk sekali", "Buruk", "Cukup", "Baik", "Sangat baik"];

/**
 * Ulasan sesudah pesanan selesai (PR-29, Bagian 6.2): bintang 1
 * sampai 5 dengan label kata, teks opsional, tombol Kirim Ulasan.
 * Satu ulasan per pesanan ditegakkan server.
 */
export default function ReviewForm({
  orderId,
  mitraId,
  onSuccess,
}: {
  orderId: string;
  mitraId: string | null;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (rating === 0) {
      setError("Pilih bintang penilaian dulu, 1 sampai 5.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const result = await submitReviewAction(orderId, mitraId, {
        rating,
        comment: comment.trim(),
      });
      if (!result.success) {
        setError(result.error || "Ulasan gagal terkirim. Coba lagi.");
        return;
      }
      setDone(true);
      if (onSuccess) onSuccess();
      else router.refresh();
    } catch {
      setError("Ulasan gagal terkirim. Periksa koneksi lalu coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return <Notice tone="success">Ulasan terkirim. Terima kasih atas penilaian Anda.</Notice>;
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <p className="text-base leading-relaxed text-muted">
        Ulasan Anda membantu keluarga lain memilih pendamping.
      </p>
      <fieldset>
        <legend className="text-lg font-extrabold text-ink">
          Penilaian pendampingan <span className="text-danger">(wajib)</span>
        </legend>
        <div className="mt-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Bintang penilaian">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={rating === star}
              aria-label={`${star} bintang, ${RATING_LABELS[star]}`}
              onClick={() => setRating(star)}
              className={`tile-press flex min-h-[52px] min-w-[52px] items-center justify-center rounded-tile border text-2xl ${
                star <= rating
                  ? "border-2 border-brand bg-brand-soft text-brand-strong"
                  : "border-line bg-surface text-muted hover:bg-brand-tint"
              }`}
            >
              <span aria-hidden="true">{star <= rating ? "★" : "☆"}</span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-base font-semibold text-ink" aria-live="polite">
          {rating > 0 ? `${rating} bintang, ${RATING_LABELS[rating]}` : "Belum memilih bintang"}
        </p>
      </fieldset>

      <TextAreaField
        id="reviewComment"
        label="Tulis ulasan (opsional)"
        help="Ceritakan sikap, ketepatan waktu, dan bantuan mitra selama pendampingan."
        value={comment}
        onChange={(event) => setComment(event.target.value)}
        maxLength={500}
      />

      {error ? (
        <p role="alert" className="text-base font-medium text-danger">
          {error}
        </p>
      ) : null}

      <Button type="submit" disabled={submitting} className="w-full sm:w-auto">
        {submitting ? "Mengirim ulasan..." : "Kirim Ulasan"}
      </Button>
    </form>
  );
}
