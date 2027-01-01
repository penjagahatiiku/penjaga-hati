"use client";

import { useState } from "react";
import { Star, MessageSquare, Search, Filter, Quote, Sparkles } from "lucide-react";

interface Review {
  id: string;
  rating: number;
  comment: string;
  status?: string | null;
  created_at: string;
  users: {
    full_name: string | null;
  } | null;
  mitras: {
    users: {
      full_name: string | null;
    } | null;
  } | null;
}

interface ReviewsClientProps {
  initialReviews: Review[];
}

export default function ReviewsClient({ initialReviews }: ReviewsClientProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [ratingFilter, setRatingFilter] = useState<string>("all");

  // Metrik hanya dari ulasan yang ditampilkan; ulasan disembunyikan
  // tidak ikut rata-rata/distribusi (audit 31 Des D-Tinggi).
  const publishedReviews = initialReviews.filter((r) => (r.status ?? "published") !== "hidden");
  const hiddenCount = initialReviews.length - publishedReviews.length;
  const totalReviews = publishedReviews.length;
  const avgRating = totalReviews > 0
    ? (publishedReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews).toFixed(1).replace(".", ",")
    : null;

  // Calculate rating distribution
  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  publishedReviews.forEach(r => {
    const star = Math.min(5, Math.max(1, Math.round(r.rating))) as 5|4|3|2|1;
    distribution[star]++;
  });

  const positiveRate = totalReviews > 0
    ? Math.round(((distribution[5] + distribution[4]) / totalReviews) * 100)
    : null;

  // Filter reviews
  const filteredReviews = initialReviews.filter(review => {
    const matchesSearch = 
      (review.users?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) || false) ||
      (review.mitras?.users?.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) || false) ||
      review.comment.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesRating = 
      ratingFilter === "all" || 
      review.rating.toString() === ratingFilter;

    return matchesSearch && matchesRating;
  });

  return (
    <div className="flex flex-col gap-8">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Average Card */}
        <div className="bg-brand text-white rounded-hero p-6  relative overflow-hidden flex flex-col justify-between h-44">
          <div className="absolute top-0 right-0 -mr-6 -mt-6 w-32 h-32 bg-surface/5 rounded-full  pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wider text-white/85">Kepuasan Pelanggan</span>
            <div className="w-9 h-9 rounded-tile bg-surface/10 flex items-center justify-center">
              <Star size={18} fill="#FFC531" className="text-accent" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-4">
            <span className="text-5xl font-extrabold tracking-tight">{avgRating ?? "—"}</span>
            <span className="text-white/85 text-sm font-medium">/ 5,0</span>
          </div>
          <p className="text-[13px] text-white/85 font-medium">
            {totalReviews > 0
              ? `Nilai rata-rata dari ${totalReviews} ulasan yang ditampilkan${hiddenCount > 0 ? ` (${hiddenCount} disembunyikan tidak dihitung)` : ""}.`
              : "Belum ada ulasan yang ditampilkan."}
          </p>
        </div>

        {/* Distribution Card */}
        <div className="bg-surface rounded-hero p-6 border border-line  flex flex-col gap-2.5 h-44 justify-center">
          <span className="text-[13px] font-extrabold text-muted uppercase tracking-wider mb-1 block">Distribusi Bintang</span>
          {[5, 4, 3, 2, 1].map(stars => {
            const count = distribution[stars as 5|4|3|2|1];
            const pct = totalReviews > 0 ? (count / totalReviews) * 100 : 0;
            return (
              <div key={stars} className="flex items-center gap-3 text-sm font-bold text-muted">
                <span className="w-3 text-right">{stars}</span>
                <Star size={12} fill="#FFC531" className="text-accent shrink-0" />
                <div className="flex-1 h-2 rounded-full bg-page overflow-hidden">
                  <div style={{ width: `${pct}%` }} className="h-full bg-warning rounded-full" />
                </div>
                <span className="w-8 text-right text-muted text-[13px]">{count}</span>
              </div>
            );
          })}
        </div>

        {/* Sentiment Card */}
        <div className="bg-brand text-white rounded-hero p-6  relative overflow-hidden flex flex-col justify-between h-44">
          <div className="absolute top-0 right-0 -mr-6 -mt-6 w-32 h-32 bg-surface/10 rounded-full  pointer-events-none" />
          <div className="flex items-center justify-between">
            <span className="text-sm font-bold uppercase tracking-wider text-white/85">Umpan Balik Positif</span>
            <div className="w-9 h-9 rounded-tile bg-surface/10 flex items-center justify-center">
              <Sparkles size={18} className="text-white" />
            </div>
          </div>
          <div className="flex items-baseline gap-2 mt-4">
            <span className="text-5xl font-extrabold tracking-tight">{positiveRate === null ? "—" : `${positiveRate}%`}</span>
          </div>
          <p className="text-[13px] text-white/85 font-medium">{positiveRate === null ? "Belum ada ulasan yang ditampilkan." : "Ulasan bintang 4 atau 5."}</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-surface p-4 rounded-hero border border-line ">
        <div className="relative w-full md:w-80">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted">
            <Search size={16} />
          </div>
          <input
            type="text"
            placeholder="Cari ulasan atau nama..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-h-[48px] w-full pl-10 pr-4 py-2.5 bg-page border border-line rounded-card text-base font-bold text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto text-sm font-bold text-muted">
          <Filter size={14} className="text-muted" />
          <span>Filter Rating:</span>
          <div className="flex gap-1.5">
            {["all", "5", "4", "3", "2", "1"].map(rating => (
              <button
                key={rating}
                onClick={() => setRatingFilter(rating)}
                className={`min-h-[44px] px-3 py-1.5 rounded-tile border text-[13px] font-extrabold transition-colors ${
                  ratingFilter === rating
                    ? "bg-brand-deep text-white border-brand-deep "
                    : "bg-page text-muted border-line hover:border-line"
                }`}
              >
                {rating === "all" ? "Semua" : `${rating} ★`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Reviews Grid */}
      {filteredReviews.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredReviews.map((review) => {
            const dateStr = new Date(review.created_at).toLocaleDateString("id-ID", {
              day: "numeric",
              month: "short",
              year: "numeric"
            });
            const clientName = review.users?.full_name || "Pengguna Anonim";
            const clientInitial = clientName.split(" ").map(n => n[0]).join("").substring(0,2).toUpperCase();
            const mitraName = review.mitras?.users?.full_name || "Mitra Anonim";

            return (
              <div 
                key={review.id}
                className="bg-surface rounded-hero p-6 border border-line  flex flex-col justify-between relative overflow-hidden group"
              >
                <div className="absolute top-4 right-4 text-muted group-hover:text-muted transition-colors pointer-events-none">
                  <Quote size={40} className="transform rotate-180" />
                </div>

                <div className="flex flex-col gap-4">
                  {/* Rating Stars & Date */}
                  <div className="flex items-center justify-between">
                    <div className="flex gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          size={14}
                          fill={i < review.rating ? "#FFC531" : "none"}
                          className={i < review.rating ? "text-warning" : "text-muted"}
                        />
                      ))}
                    </div>
                    <span className="flex items-center gap-2">
                      {(review.status ?? "published") === "hidden" && (
                        <span className="rounded-full bg-danger-soft px-2 py-0.5 text-[13px] font-bold text-danger">Disembunyikan</span>
                      )}
                      <span className="text-[13px] text-muted font-bold">{dateStr}</span>
                    </span>
                  </div>

                  {/* Comment */}
                  <p className="text-sm text-muted font-medium leading-relaxed italic pr-6">
                    &quot;{review.comment}&quot;
                  </p>
                </div>

                {/* Sender & Target Mitra details */}
                <div className="flex items-center gap-3 mt-6 pt-4 border-t border-line">
                  <div className="w-8 h-8 rounded-full bg-brand flex items-center justify-center text-white text-[13px] font-extrabold shrink-0 border border-white/10 ">
                    {clientInitial}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-extrabold text-ink truncate">{clientName}</span>
                    <span className="text-[9.5px] text-muted font-bold">
                      Pendamping: <span className="text-brand-strong font-extrabold">{mitraName}</span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-20 bg-surface rounded-hero border border-line  text-muted text-sm flex flex-col items-center gap-2">
          <MessageSquare size={32} className="text-muted" />
          Tidak ada ulasan kritik &amp; saran yang cocok dengan filter pencarian Anda.
        </div>
      )}
    </div>
  );
}
