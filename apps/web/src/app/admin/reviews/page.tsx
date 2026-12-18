"use client";

import { Star, MessageSquare, Loader2, AlertCircle, Quote, CornerDownRight, Eye, EyeOff } from "lucide-react";
import { useState, useEffect, useTransition } from "react";
import { createClient } from "@/utils/supabase/client";
import { toast } from "@/utils/toast";
import { respondToReviewAction } from "@/app/user/orders/reviews";
import { setReviewStatusAction } from "./actions";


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
  const [unansweredOnly, setUnansweredOnly] = useState(false);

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
    const next = (review.status || "published") === "hidden" ? "published" : "hidden";
    startTransition(async () => {
      const res = await setReviewStatusAction(review.id, next);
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
    <div className="flex flex-col flex-1 overflow-hidden gap-6 p-8 relative">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-serif font-bold text-brand-navy text-2xl">Ulasan & Penilaian</h1>
          <p className="text-gray-500 text-sm">Pantau kepuasan pelanggan terhadap layanan mitra dan berikan tanggapan resmi · Rata-rata {avgRating} dari {reviews.length} ulasan</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select aria-label="Filter status ulasan" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | "published" | "hidden")} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold bg-white">
            <option value="all">Semua status</option><option value="published">Ditampilkan</option><option value="hidden">Disembunyikan</option>
          </select>
          <select aria-label="Filter rating" value={ratingFilter} onChange={(e) => setRatingFilter(e.target.value)} className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold bg-white">
            <option value="all">Semua rating</option><option value="5">5 bintang</option><option value="4">4 bintang</option><option value="3">3 bintang</option><option value="2">2 bintang</option><option value="1">1 bintang</option>
          </select>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-xl px-3 py-2">
            <input type="checkbox" checked={unansweredOnly} onChange={(e) => setUnansweredOnly(e.target.checked)} /> Belum dibalas
          </label>
        </div>      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 flex-1">
          <Loader2 className="w-8 h-8 animate-spin text-brand-evergreen" />
        </div>
      ) : errorMsg ? (
        <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded border border-slate-200 shadow-sm flex-1">
          <AlertCircle size={42} className="text-red-400 mb-4" />
          <p className="text-brand-navy font-bold text-lg font-serif">Gagal Memuat Ulasan</p>
          <p className="text-gray-500 text-sm mt-1 max-w-md">{errorMsg}</p>
          <button onClick={() => fetchReviews()} className="mt-5 text-xs font-bold py-2 px-4 rounded-xl bg-brand-evergreen text-white hover:bg-brand-evergreen/90 shadow-sm transition-all">Coba Lagi</button>
        </div>      ) : reviews.length > 0 ? (
        <div className="flex flex-col flex-1 overflow-hidden rounded bg-white border border-slate-200 shadow-sm">
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                <tr>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px] w-40">Pelanggan</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px] w-40">Mitra Pendamping</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px] w-24">Rating</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Ulasan & Tanggapan</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px] w-28">Tanggal</th>
                  <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px] w-28 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 overflow-y-auto">
                {visibleReviews.map(review => (
                  <tr key={review.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-4 px-4 align-top">
                      <span className="font-semibold text-brand-navy text-sm">{review.users?.[0]?.full_name || "Pengguna Anonim"}</span>
                    </td>
                    <td className="py-4 px-4 align-top">
                      <span className="text-sm font-semibold text-gray-700">{review.mitras?.[0]?.users?.[0]?.full_name || "Mitra Anonim"}</span>
                    </td>
                    <td className="py-4 px-4 align-top">
                      <div className="flex items-center gap-1 bg-amber-50 w-fit px-2 py-0.5 rounded border border-amber-200">
                        <Star size={13} fill="#F59E0B" className="text-amber-500" />
                        <span className="font-bold text-amber-700 text-xs">{review.rating}.0</span>
                      </div>
                    </td>
                    <td className="py-4 px-4 align-top">
                      <div className="flex flex-col gap-2 max-w-lg">
                        <div className="flex items-start gap-2">
                          <Quote size={12} className="text-gray-300 shrink-0 mt-0.5" />
                          <span className="text-sm text-gray-600 leading-relaxed">{review.comment}</span>
                        </div>
                        
                        {/* Tanggapan Admin jika ada */}
                        {review.admin_response && (
                          <div className="mt-2 text-xs bg-emerald-50/70 border border-emerald-100 p-3 rounded-lg flex items-start gap-2 text-slate-700 shadow-sm animate-in fade-in slide-in-from-top-1 duration-150">
                            <CornerDownRight size={14} className="text-brand-evergreen shrink-0 mt-0.5" />
                            <div className="flex flex-col gap-0.5">
                              <span className="font-bold text-brand-navy text-[11px]">Tanggapan CS/Admin:</span>
                              <p className="italic text-[11.5px] leading-relaxed">&quot;{review.admin_response}&quot;</p>
                              {review.admin_response_at && (
                                <span className="text-[10px] text-gray-400 mt-1">
                                  Dijawab pada {new Date(review.admin_response_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-xs text-gray-500 align-top">
                      {new Date(review.created_at ?? "").toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-4 px-4 align-top text-center">
                      <div className="flex flex-col gap-1.5 items-center">
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${(review.status || "published") === "hidden" ? "bg-red-50 text-red-600 border border-red-200" : "bg-emerald-50 text-emerald-700 border border-emerald-200"}`}>{(review.status || "published") === "hidden" ? "Disembunyikan" : "Ditampilkan"}</span>
                      <button
                        onClick={() => handleOpenResponseModal(review)}
                        className={`text-xs font-bold py-1.5 px-3 rounded-md transition-colors ${
                          review.admin_response
                            ? "bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200"
                            : "bg-brand-evergreen hover:bg-brand-evergreen/90 text-white shadow-sm"
                        }`}
                      >
                        {review.admin_response ? "Edit Respon" : "Tanggapi"}
                      </button>
                      <button onClick={() => toggleStatus(review)} disabled={isPending} className="text-xs font-bold py-1.5 px-3 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 flex items-center gap-1 disabled:opacity-50">
                        {(review.status || "published") === "hidden" ? <><Eye size={12} /> Tampilkan</> : <><EyeOff size={12} /> Sembunyikan</>}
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
        <div className="flex flex-col items-center justify-center py-20 text-center bg-white rounded border border-slate-200 shadow-sm flex-1">
          <MessageSquare size={48} className="text-slate-300 mb-4" />
          <p className="text-brand-navy font-bold text-lg font-serif">Belum ada Ulasan</p>
          <p className="text-gray-500 text-sm mt-1">Ulasan dari pelanggan akan muncul di sini setelah layanan selesai.</p>
        </div>
      )}

      {/* Response Modal Dialog */}
      {respondingReview && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-xl max-w-md w-full p-6 animate-in fade-in zoom-in-95 duration-200">
            <h3 className="font-serif font-bold text-brand-navy text-lg mb-2">Tanggapan Ulasan Resmi</h3>
            <p className="text-xs text-gray-500 mb-4">
              Berikan tanggapan untuk ulasan dari pelanggan **{respondingReview.users?.[0]?.full_name || "Pelanggan"}**. Tanggapan ini akan muncul secara publik di halaman pelanggan.
            </p>
            
            <div className="bg-slate-50 border border-slate-100 p-3 rounded-xl mb-4 text-xs text-gray-600">
              <span className="font-bold text-brand-navy block mb-1">Ulasan Pelanggan:</span>
              <p className="italic">&quot;{respondingReview.comment}&quot;</p>
            </div>

            <form onSubmit={handleSubmitResponse} className="flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-bold text-brand-navy uppercase tracking-wider">Tanggapan Anda</label>
                <textarea
                  required
                  rows={4}
                  className="w-full text-sm p-3 border border-slate-200 rounded-xl focus:border-brand-evergreen focus:ring-1 focus:ring-brand-evergreen focus:outline-none transition-all resize-none"
                  placeholder="Tuliskan tanggapan penyedia layanan/CS..."
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value.slice(0, 500))}
                  maxLength={500}
                />
                <span className="text-[10px] text-gray-400 text-right">{responseText.length}/500</span>
              </div>

              <div className="flex justify-end gap-2.5 mt-2">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  disabled={isPending}
                  className="text-xs font-semibold py-2 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors text-gray-500"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="flex items-center justify-center text-xs font-bold py-2 px-5 rounded-xl bg-brand-evergreen text-white hover:bg-brand-evergreen/90 shadow-sm transition-all disabled:opacity-50"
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





















