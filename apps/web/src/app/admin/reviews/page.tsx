"use client";

import { Star, MessageSquare, Loader2, AlertCircle, Quote, CornerDownRight, Eye, EyeOff } from "lucide-react";
import { useState, useEffect, useTransition } from "react";
import { createClient } from "@/utils/supabase/client";
import { toast } from "@/utils/toast";
import { respondToReviewAction } from "@/app/user/orders/reviews";
import { setReviewStatusAction } from "./actions";
import ConfirmDialog from "@/components/actions/admin/ConfirmDialog";


type ReviewRow = { id: string; rating?: number | null; comment?: string | null; status?: string | null; admin_response?: string | null; admin_response_at?: string | null; created_at?: string | null; users?: { full_name?: string | null }[] | null; mitras?: { users?: { full_name?: string | null }[] | null }[] | null };

export default function AdminReviewsPage() {
  const supabase = createClient();
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [respondingReview, setRespondingReview] = useState<ReviewRow | null>(null);
  const [responseText, setResponseText] = useState("");
  const [isPending, startTransition] = useTransition();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "hidden">("all");
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [hideReason, setHideReason] = useState<Record<string, string>>({});
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [pendingToggle, setPendingToggle] = useState<ReviewRow | null>(null);

  const fetchReviews = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await supabase
        .from('reviews')
        .select(`
          id,
          rating,
          comment,
          status,
          admin_response,
          admin_response_at,
          created_at,
          users:users!reviews_user_id_fkey (full_name),
          mitras:mitras!reviews_mitra_id_fkey (users:users!mitras_user_id_fkey (full_name))
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setReviews(data || []);
    } catch (err) {
      const msg = err instanceof Error ? "Gagal mengambil data: " + err.message : "Gagal mengambil data.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    fetchReviews();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch sekali saat mount
  }, []);

  const visibleReviews = reviews.filter((r) => {
    if (statusFilter !== "all" && (r.status || "published") !== statusFilter) return false;
    if (ratingFilter !== "all" && String(r.rating) !== ratingFilter) return false;
    if (unansweredOnly && r.admin_response) return false;
    return true;
  });
  const avgRating = reviews.length ? (reviews.reduce((s: number, r) => s + Number(r.rating || 0), 0) / reviews.length).toFixed(1) : "-";

  const toggleStatus = (review: ReviewRow) => {
    setPendingToggle(null);
    const next = (review.status || "published") === "hidden" ? "published" : "hidden";
    startTransition(async () => {
      const res = await setReviewStatusAction(review.id, next, hideReason[review.id]);
      if (res.success) { toast.success("Berhasil", next === "hidden" ? "Ulasan disembunyikan." : "Ulasan ditampilkan kembali."); await fetchReviews(); }
      else toast.error("Gagal", res.error || "Gagal mengubah status ulasan.");
    });
  };
  const handleOpenResponseModal = (review: ReviewRow) => {
    setRespondingReview(review);
    setResponseText(review.admin_response || "");
  };

  const handleCloseModal = () => {
    setRespondingReview(null);
    setResponseText("");
  };

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!responseText.trim()) {
      toast.warning("Peringatan", "Tanggapan tidak boleh kosong.");
      return;
    }

    startTransition(async () => {
      const res = await respondToReviewAction(respondingReview!.id, responseText.trim());
      if (res.success) {
        toast.success("Berhasil", "Tanggapan ulasan berhasil disimpan.");
        handleCloseModal();
        await fetchReviews();
      } else {
        toast.error("Gagal", res.error || "Gagal menyimpan tanggapan.");
      }
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-ink text-2xl">Ulasan</h1>
          <p className="text-muted text-sm">Pantau kepuasan pelanggan terhadap layanan mitra dan berikan tanggapan resmi · Rata-rata {avgRating} dari {reviews.length} ulasan</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select aria-label="Filter status ulasan" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | "published" | "hidden")} className="min-h-[48px] rounded-control border border-line px-3 py-2 text-base font-bold bg-surface">
            <option value="all">Semua status</option><option value="published">Ditampilkan</option><option value="hidden">Disembunyikan</option>
          </select>
          <select aria-label="Filter bintang" value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} className="min-h-[48px] rounded-control border border-line px-3 py-2 text-base font-bold bg-surface">
            <option value="all">Semua bintang</option><option value="5">5 bintang</option><option value="4">4 bintang</option><option value="3">3 bintang</option><option value="2">2 bintang</option><option value="1">1 bintang</option>
          </select>
          <label className="flex items-center gap-2 text-sm font-bold text-muted bg-surface border border-line rounded-control px-3 py-2">
            <input type="checkbox" checked={unansweredOnly} onChange={(e) => setUnansweredOnly(e.target.checked)} /> Belum dibalas
          </label>
        </div>      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 flex-1">
          <Loader2 className="w-8 h-8 animate-spin text-brand-strong" />
        </div>
      ) : errorMsg ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-surface rounded-card border border-line  flex-1">
          <AlertCircle size={42} className="text-danger mb-4" />
          <p className="text-ink font-bold text-lg font-serif">Gagal Memuat Ulasan</p>
          <p className="text-muted text-sm mt-1 max-w-md">{errorMsg}</p>
          <button onClick={() => fetchReviews()} className="min-h-[44px] mt-5 text-sm font-bold py-2 px-4 rounded-full bg-brand text-white hover:bg-brand/90  transition-colors">Coba Lagi</button>
        </div>      ) : reviews.length > 0 ? (
        <div className="flex flex-col flex-1 overflow-hidden rounded-card bg-surface border border-line ">
          <div className="table-scroll max-w-full flex-1">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead className="sticky top-0 bg-brand-tint border-b border-line z-10">
                <tr>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-40">Pelanggan</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-40">Mitra Pendamping</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-24">Bintang</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Ulasan dan Tanggapan</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-28">Tanggal</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-28 text-center">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line overflow-y-auto">
                {visibleReviews.map(review => (
                  <tr key={review.id} className="hover:bg-page transition-colors">
                    <td className="py-4 px-4 align-top">
                      <span className="font-semibold text-ink text-sm">{review.users?.[0]?.full_name || "Pengguna Anonim"}</span>
                    </td>
                    <td className="py-4 px-4 align-top">
                      <span className="text-sm font-semibold text-ink">{review.mitras?.[0]?.users?.[0]?.full_name || "Mitra Anonim"}</span>
                    </td>
                    <td className="py-4 px-4 align-top">
                      <div className="flex items-center gap-1 bg-warning-soft w-fit px-2 py-0.5 rounded-control border border-line">
                        <Star size={13} fill="#FFC531" className="text-accent" />
                        <span className="font-bold text-warning text-sm">{review.rating}.0</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 align-top">
                      <div className="flex flex-col gap-2 max-w-lg">
                        <div className="flex items-start gap-2">
                          <Quote size={12} className="text-line shrink-0 mt-0.5" />
                          <span className="text-sm text-muted leading-relaxed">{review.comment}</span>
                        </div>
                        
                        {/* Tanggapan Admin jika ada */}
                        {review.admin_response && (
                          <div className="mt-2 text-sm bg-success-soft/70 border border-line p-3 rounded-control flex items-start gap-2 text-ink  animate-in fade-in slide-in-from-top-1 duration-150">
                            <CornerDownRight size={14} className="text-brand-strong shrink-0 mt-0.5" />
                            <div className="flex flex-col gap-0.5">
                              <span className="font-bold text-ink text-[13px]">Tanggapan Penjaga Hati:</span>
                              <p className="italic text-[11.5px] leading-relaxed">&quot;{review.admin_response}&quot;</p>
                              {review.admin_response_at && (
                                <span className="text-[13px] text-muted mt-1">
                                  Dijawab pada {new Date(review.admin_response_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-sm text-muted align-top">
                      {new Date(review.created_at ?? "").toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-4 px-4 align-top text-center">
                      <div className="flex flex-col gap-1.5 items-center">
                      <span className={`text-[13px] font-extrabold px-2 py-0.5 rounded-full ${(review.status || "published") === "hidden" ? "bg-danger-soft text-danger border border-line" : "bg-success-soft text-success border border-line"}`}>{(review.status || "published") === "hidden" ? "Disembunyikan" : "Ditampilkan"}</span>
                      <button
                        onClick={() => handleOpenResponseModal(review)}
                        className={`min-h-[44px] text-sm font-bold py-1.5 px-3 rounded-full transition-colors ${
                          review.admin_response
                            ? "bg-line hover:bg-brand-soft text-muted border border-line"
                            : "bg-brand hover:bg-brand/90 text-white "
                        }`}
                      >
                        {review.admin_response ? "Ubah Tanggapan" : "Tanggapi Ulasan"}
                      </button>
                      {(review.status || "published") !== "hidden" ? (
                        <label className="flex w-full flex-col gap-1 text-left text-sm font-semibold text-ink">
                          Alasan menyembunyikan
                          <input
                            value={hideReason[review.id] ?? ""}
                            onChange={(e) => setHideReason((prev) => ({ ...prev, [review.id]: e.target.value }))}
                            placeholder="Wajib, minimal 5 karakter"
                            className="min-h-[44px] rounded-control border border-line bg-surface px-3 text-base text-ink"
                          />
                        </label>
                      ) : null}
                      <button
                        onClick={() => setPendingToggle(review)}
                        disabled={isPending || ((review.status || "published") !== "hidden" && (hideReason[review.id] ?? "").trim().length < 5)}
                        className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft disabled:opacity-50"
                      >
                        {(review.status || "published") === "hidden" ? <><Eye size={14} /> Tampilkan Ulasan</> : <><EyeOff size={14} /> Sembunyikan Ulasan</>}
                      </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-surface rounded-card border border-line  flex-1">
          <MessageSquare size={48} className="text-line mb-4" />
          <p className="text-ink font-bold text-lg font-serif">Belum ada ulasan</p>
          <p className="text-muted text-sm mt-1">Ulasan customer muncul di sini setelah layanan selesai.</p>
        </div>
      )}

      <ConfirmDialog
        open={pendingToggle !== null}
        title={(pendingToggle?.status || "published") === "hidden" ? "Tampilkan Ulasan Lagi?" : "Sembunyikan Ulasan Ini?"}
        description={(pendingToggle?.status || "published") === "hidden"
          ? "Ulasan kembali tampil publik dan ikut rata-rata rating mitra."
          : `Ulasan disembunyikan dari publik dengan alasan "${(hideReason[pendingToggle?.id ?? ""] ?? "").trim()}". Ulasan tidak ikut rata-rata selama disembunyikan.`}
        confirmLabel={(pendingToggle?.status || "published") === "hidden" ? "Tampilkan Ulasan" : "Sembunyikan Ulasan"}
        danger={(pendingToggle?.status || "published") !== "hidden"}
        pending={isPending}
        onCancel={() => setPendingToggle(null)}
        onConfirm={() => { if (pendingToggle) toggleStatus(pendingToggle); }}
      />

      {/* Response Modal Dialog */}
      {respondingReview && (
        <div className="fixed inset-0 bg-ink/50  z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-surface rounded-card border border-line  max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="font-bold text-ink text-lg mb-2">Tanggapan Ulasan</h3>
            <p className="text-sm text-muted mb-4">
              Berikan tanggapan untuk ulasan dari pelanggan **{respondingReview.users?.[0]?.full_name || "Pelanggan"}**. Tanggapan ini akan muncul secara publik di halaman pelanggan.
            </p>
            
            <div className="bg-page border border-line p-3 rounded-control mb-4 text-sm text-muted">
              <span className="font-bold text-ink block mb-1">Ulasan Pelanggan:</span>
              <p className="italic">&quot;{respondingReview.comment}&quot;</p>
            </div>

            <form onSubmit={handleSubmitResponse} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold text-ink uppercase tracking-wider">Tanggapan Anda</label>
                <textarea
                  required
                  rows={4}
                  className="min-h-[48px] w-full text-base p-3 border border-line rounded-control focus:border-brand focus:ring-1 focus:ring-brand focus:outline-none transition-colors resize-none"
                  placeholder="Tuliskan tanggapan penyedia layanan/CS..."
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value.slice(0, 500))}
                  maxLength={500}
                />
                <span className="text-[13px] text-muted text-right">{responseText.length}/500</span>
              </div>

              <div className="flex justify-end gap-2.5 mt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isPending}
                  className="min-h-[44px] text-sm font-semibold py-2 px-4 rounded-full border border-line hover:bg-page transition-colors text-muted"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="min-h-[44px] flex items-center justify-center text-sm font-bold py-2 px-5 rounded-full bg-brand text-white hover:bg-brand/90  transition-colors disabled:opacity-50"
                >
                  {isPending ? (
                    <>
                      <Loader2 size={13} className="animate-spin mr-1.5" />
                      Menyimpan...
                    </>
                  ) : (
                    "Kirim Tanggapan"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}





















