"use client";

/**
 * Riwayat mitra (PR-30, Bagian 6.3): segmen selesai, rating dari
 * ulasan nyata atau Belum ada ulasan, total jam dan pendapatan
 * dari segmen yang tercatat.
 */
import { useCallback, useEffect, useState } from "react";
import { getMitraHistoryAction } from "./actions";
import { ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { OrderStatusBadge, SegmentStatusBadge } from "@/components/ui/StatusBadge";
import { SegmentBar } from "@/components/ui/SegmentBar";
import { formatRupiah, formatTanggalJamWib } from "@/lib/format";
import { HakSegmenRincian, rincianHakSegmen } from "@/components/mitra/HakSegmenRincian";
import { deriveSegmentDisplayStatus } from "@penjaga-hati/utils";

type Segment = {
  segment_index: number;
  status: string;
  starts_at: string;
  ends_at: string;
  mitra_earning: number | null;
  customer_price_share: number | null;
};

type HistoryOrder = {
  id: string;
  order_number: string | null;
  patient_name: string | null;
  patient_age: number | null;
  created_at: string | null;
  status: string | null;
  mitra_earnings: number | null;
  hospitals: { name: string }[] | null;
  service_packages: { name: string; duration_hours: number | null }[] | null;
  reviews: { rating: number; comment: string | null; reviewer_role: string }[] | null;
  segments?: Segment[];
};

function jamSegmen(seg: Segment): number {
  const ms = new Date(seg.ends_at).getTime() - new Date(seg.starts_at).getTime();
  return Number.isFinite(ms) && ms > 0 ? ms / 3_600_000 : 0;
}

export default function MitraRiwayatPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [orders, setOrders] = useState<HistoryOrder[]>([]);
  const [averageRating, setAverageRating] = useState<number | null>(null);
  const [reviewCount, setReviewCount] = useState(0);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getMitraHistoryAction();
      if (!res.success || !res.orders || !res.reviews) {
        setError("Riwayat gagal dimuat. Coba lagi beberapa saat.");
        return;
      }
      setOrders(res.orders as HistoryOrder[]);
      setReviewCount(res.reviews.length);
      setAverageRating(
        res.reviews.length
          ? Number((res.reviews.reduce((sum, row) => sum + row.rating, 0) / res.reviews.length).toFixed(1))
          : null,
      );
      setError(null);
    } catch {
      setError("Riwayat gagal dimuat. Coba lagi beberapa saat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat halaman dibuka
    void load();
  }, [load]);

  const allSegments = orders.flatMap((order) => order.segments ?? []);
  const totalJam = allSegments.reduce((sum, seg) => sum + jamSegmen(seg), 0);
  const totalHakTercatat = allSegments.length
    ? allSegments.every((seg) => rincianHakSegmen(seg.customer_price_share, seg.mitra_earning))
    : orders.every((order) => order.mitra_earnings != null);
  const totalHak = !totalHakTercatat
    ? null
    : allSegments.length
      ? allSegments.reduce((sum, seg) => sum + Number(seg.mitra_earning), 0)
      : orders.reduce((sum, order) => sum + Number(order.mitra_earnings), 0);
  const visible = orders.filter((order) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [order.patient_name, order.order_number, order.hospitals?.[0]?.name]
      .filter(Boolean)
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[28px] font-bold leading-[1.25] text-ink">Riwayat Pendampingan</h1>
        <p className="mt-1 text-base text-muted">Tugas selesai, jam shift, hak segmen, dan ulasan keluarga.</p>
      </div>

      <section aria-label="Ringkasan riwayat" className="rounded-card border border-line bg-surface p-5">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-sm font-semibold text-muted">Pesanan selesai</dt>
            <dd className="mt-1 text-2xl font-bold text-ink">{orders.length}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">Total jam shift tercatat</dt>
            <dd className="mt-1 text-2xl font-bold text-ink">{totalJam.toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">Total hak segmen selesai</dt>
            <dd className="mt-1 text-2xl font-bold text-brand-strong">
              {totalHak != null ? formatRupiah(totalHak) : "Belum tercatat lengkap"}
            </dd>
            <dd className="text-sm text-muted">Hak Anda 85% dari harga tiap segmen, platform 15%.</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">Ulasan keluarga</dt>
            <dd className="mt-1 text-2xl font-bold text-ink">
              {averageRating !== null ? `${averageRating.toLocaleString("id-ID")} dari 5` : "Belum ada ulasan"}
            </dd>
            <dd className="text-sm text-muted">{reviewCount ? `Dari ${reviewCount} ulasan nyata.` : "Ulasan tampil sesudah keluarga memberi ulasan."}</dd>
          </div>
        </dl>
      </section>

      <div className="max-w-md">
        <TextField
          id="cari-riwayat"
          label="Cari riwayat"
          help="Nama pasien, nomor pesanan, atau nama rumah sakit."
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <LoadingState label="Memuat riwayat pendampingan" />
      ) : error ? (
        <ErrorState title="Riwayat gagal dimuat" description={error} onRetry={() => void load()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="Belum ada riwayat yang cocok"
          description={search ? "Ubah kata pencarian untuk melihat riwayat lain." : "Tugas selesai akan tampil di sini beserta ulasan keluarga."}
          action={<ButtonLink href="/mitra/pesanan" variant="secondary">Lihat Tawaran dan Tugas</ButtonLink>}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((order) => {
            const review = (order.reviews ?? []).find((row) => row.reviewer_role !== "mitra");
            const segments = order.segments ?? [];
            const hak =
              segments.length && segments.every((seg) => rincianHakSegmen(seg.customer_price_share, seg.mitra_earning))
                ? segments.reduce((sum, seg) => sum + Number(seg.mitra_earning), 0)
                : !segments.length && order.mitra_earnings != null
                  ? Number(order.mitra_earnings)
                  : null;
            return (
              <article key={order.id} className="rounded-hero border border-line bg-surface p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-ink">
                    {order.patient_name ?? "Pasien"}{order.patient_age ? `, ${order.patient_age} tahun` : ""}
                  </h2>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="mt-1 text-base text-muted">
                  {order.hospitals?.[0]?.name ?? "Rumah sakit belum tercatat"} · {order.service_packages?.[0]?.name ?? "Paket belum tercatat"} ·{" "}
                  {formatTanggalJamWib(order.created_at)}
                </p>
                <p className="mt-1 text-base text-muted">
                  Hak Anda:{" "}
                  <span className="font-bold text-brand-strong">
                    {hak != null ? formatRupiah(hak) : "belum tercatat"}
                  </span>
                  {segments.length ? ` · ${segments.reduce((sum, seg) => sum + jamSegmen(seg), 0).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jam shift` : ""}
                </p>
                {segments.length ? (
                  <div className="mt-3">
                    <SegmentBar
                      segments={segments.map((seg) => ({
                        id: `${order.id}-${seg.segment_index}`,
                        startsAt: seg.starts_at,
                        endsAt: seg.ends_at,
                        mitraName: "Anda",
                        status: deriveSegmentDisplayStatus({ segmentStatus: seg.status, orderStatus: order.status, startsAt: seg.starts_at }),
                      }))}
                    />
                  </div>
                ) : null}
                {segments.length ? (
                  <ul className="mt-2 flex flex-col gap-1">
                    {segments.map((seg) => (
                      <li key={seg.segment_index} className="flex flex-wrap items-center gap-2 text-base text-muted">
                        <span className="font-semibold text-ink">Shift {seg.segment_index}</span>
                        <SegmentStatusBadge status={deriveSegmentDisplayStatus({ segmentStatus: seg.status, orderStatus: order.status, startsAt: seg.starts_at })} />
                        <span>{formatTanggalJamWib(seg.starts_at)} sampai {formatTanggalJamWib(seg.ends_at)}</span>
                        <span>
                          Hak{" "}
                          <HakSegmenRincian customerPriceShare={seg.customer_price_share} mitraEarning={seg.mitra_earning} />
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-3 rounded-tile bg-brand-tint p-4">
                  {review ? (
                    <>
                      <p className="text-base font-bold text-ink">Ulasan {review.rating} dari 5</p>
                      <p className="mt-1 text-base leading-relaxed text-muted">{review.comment || "Keluarga memberi rating tanpa komentar."}</p>
                    </>
                  ) : (
                    <p className="text-base text-muted">Belum ada ulasan dari keluarga untuk tugas ini.</p>
                  )}
                </div>
                <div className="mt-3">
                  <ButtonLink href={`/mitra/pesanan/${order.id}`} variant="secondary">Lihat Detail Tugas</ButtonLink>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
