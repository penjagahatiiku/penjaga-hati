"use client";

/**
 * Tawaran dan tugas mitra (PR-30, Bagian 6.3). Tawaran urut isi:
 * rumah sakit dan jarak garis lurus, tanggal dan jam segmen,
 * durasi, kebutuhan pasien ringkas, hak segmen persis rupiah,
 * sisa waktu menerima. Tombol Terima Tugas dan Tolak beralasan.
 */
import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { getMitraOrdersAction } from "./actions";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/States";
import { OrderStatusBadge, SegmentStatusBadge } from "@/components/ui/StatusBadge";
import { SegmentBar } from "@/components/ui/SegmentBar";
import { OfferCountdown } from "@/components/mitra/MitraWidgets";
import { HakSegmenRincian, rincianHakSegmen } from "@/components/mitra/HakSegmenRincian";
import AcceptOrderButton from "@/components/actions/mitra/AcceptOrderButton";
import RejectOrderButton from "@/components/actions/mitra/RejectOrderButton";
import { formatRupiah, formatTanggalJamWib } from "@/lib/format";
import { deriveSegmentDisplayStatus } from "@penjaga-hati/utils";
import { distanceKmBetween, formatDistanceKm } from "@/utils/geo/distance";

type Tab = "tawaran" | "berjalan" | "selesai" | "batal";

type Segment = {
  id: string;
  segment_index: number;
  status: string;
  starts_at: string;
  ends_at: string;
  mitra_earning: number | null;
  customer_price_share: number | null;
  offer_expires_at: string | null;
};

type MitraOrder = {
  id: string;
  order_number: string | null;
  patient_name: string | null;
  patient_age: number | null;
  patient_condition: string | null;
  status: string;
  created_at: string;
  start_datetime: string | null;
  hospitals: { name: string | null; address: string | null; latitude: number | null; longitude: number | null }[] | null;
  service_packages: { name: string | null; duration_hours: number | null }[] | null;
  segments?: Segment[];
};

const TABS: { id: Tab; label: string; statuses: string[]; empty: string }[] = [
  { id: "tawaran", label: "Tawaran Masuk", statuses: ["waiting_mitra"], empty: "Belum ada tawaran. Pastikan status Anda Tersedia dan jadwal Anda terisi." },
  { id: "berjalan", label: "Tugas Berjalan", statuses: ["accepted", "in_transit", "arrived", "in_progress", "service_done"], empty: "Belum ada tugas berjalan. Tugas yang Anda terima tampil di sini." },
  { id: "selesai", label: "Selesai", statuses: ["completed"], empty: "Belum ada tugas selesai." },
  { id: "batal", label: "Dibatalkan", statuses: ["cancelled"], empty: "Tidak ada pesanan dibatalkan." },
];

export default function MitraPesananPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mitraId, setMitraId] = useState<string | null>(null);
  const [mitraLocation, setMitraLocation] = useState<{ latitude: number | null; longitude: number | null } | null>(null);
  const [orders, setOrders] = useState<MitraOrder[]>([]);
  const [total, setTotal] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [tab, setTab] = useState<Tab>("tawaran");
  const [search, setSearch] = useState("");

  const fetchOrders = useCallback(async (offset = 0) => {
    if (offset === 0) setLoading(true);
    else setLoadingMore(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setError("Sesi berakhir. Login kembali untuk melihat tawaran dan tugas.");
        return;
      }
      const { data: mitraData } = await supabase.from("mitras").select("id").eq("user_id", user.id).maybeSingle();
      if (!mitraData) {
        setError("Profil mitra tidak ditemukan. Hubungi admin Penjaga Hati.");
        return;
      }
      setMitraId(mitraData.id);
      const res = await getMitraOrdersAction(mitraData.id, "all", 50, offset);
      if (!res.success) {
        setError("Tawaran dan tugas gagal dimuat. Coba lagi beberapa saat.");
        return;
      }
      setError(null);
      setTotal(res.total ?? res.data.length);
      setMitraLocation(res.mitraLocation ?? null);
      setOrders((prev) => (offset === 0 ? (res.data as MitraOrder[]) : [...prev, ...(res.data as MitraOrder[])]));
    } catch {
      setError("Tawaran dan tugas gagal dimuat. Coba lagi beberapa saat.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat halaman dibuka
    void fetchOrders();
  }, [fetchOrders]);

  const activeTab = TABS.find((item) => item.id === tab) ?? TABS[0];
  const visible = orders.filter((order) => {
    if (!activeTab.statuses.includes(order.status)) return false;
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
        <h1 className="text-[28px] font-bold leading-[1.25] text-ink">Tawaran dan Tugas</h1>
        <p className="mt-1 text-base text-muted">Tawaran masuk, tugas berjalan, dan riwayat tugas Anda dalam satu daftar.</p>
      </div>

      <div className="max-w-md">
        <TextField
          id="cari-tugas"
          label="Cari tugas"
          help="Nama pasien, nomor pesanan, atau nama rumah sakit."
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div role="tablist" aria-label="Kelompok tugas" className="flex gap-2 table-scroll max-w-full pb-1">
        {TABS.map((item) => {
          const count = orders.filter((order) => item.statuses.includes(order.status)).length;
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => setTab(item.id)}
              onKeyDown={(e) => {
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                const idx = TABS.findIndex((t) => t.id === tab);
                const next =
                  TABS[(idx + (e.key === "ArrowRight" ? 1 : TABS.length - 1)) % TABS.length];
                setTab(next.id);
                document
                  .querySelectorAll<HTMLButtonElement>('[role="tab"]')
                  [TABS.findIndex((t) => t.id === next.id)]?.focus();
              }}
              className={`min-h-[48px] shrink-0 rounded-full px-5 text-base transition-colors ${
                selected ? "bg-brand font-extrabold text-white" : "bg-surface font-semibold text-muted hover:bg-brand-tint hover:text-ink"
              }`}
            >
              {item.label} ({count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <LoadingState label="Memuat tawaran dan tugas" />
      ) : error ? (
        <ErrorState title="Data tugas gagal dimuat" description={error} onRetry={() => void fetchOrders()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title={`Belum ada isi di ${activeTab.label}`}
          description={search ? "Tidak ada tugas yang cocok dengan pencarian. Ubah kata pencarian atau pilih kelompok lain." : activeTab.empty}
          action={tab === "tawaran" ? <ButtonLink href="/mitra/jadwal" variant="secondary">Periksa Jadwal Saya</ButtonLink> : undefined}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((order) => {
            const hospital = order.hospitals?.[0] ?? null;
            const pkg = order.service_packages?.[0] ?? null;
            const segments = order.segments ?? [];
            const hakTercatat = segments.length > 0 && segments.every((seg) => rincianHakSegmen(seg.customer_price_share, seg.mitra_earning));
            const hakSegmen = hakTercatat
              ? segments.reduce((sum, seg) => sum + Number(seg.mitra_earning), 0)
              : null;
            const jarak = formatDistanceKm(
              distanceKmBetween(
                { latitude: mitraLocation?.latitude, longitude: mitraLocation?.longitude },
                { latitude: hospital?.latitude, longitude: hospital?.longitude },
              ),
            );
            const offerSegment = segments.find((seg) => seg.status === "ditawarkan");
            return (
              <article key={order.id} className="rounded-hero border border-line bg-surface p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-extrabold text-ink">{hospital?.name ?? "Rumah sakit belum tercatat"}</h2>
                  <OrderStatusBadge status={order.status} />
                </div>
                <p className="mt-1 text-sm text-muted">
                  Nomor pesanan {order.order_number ?? order.id.slice(0, 8).toUpperCase()}
                  {jarak ? ` · Jarak garis lurus ${jarak} dari titik GPS terakhir Anda` : " · Jarak belum bisa dihitung"}
                </p>
                <dl className="mt-3 grid grid-cols-1 gap-3 text-base text-muted sm:grid-cols-2">
                  <div>
                    <dt className="text-sm font-semibold text-ink">Pasien dan kebutuhan</dt>
                    <dd>
                      {order.patient_name ?? "Nama pasien belum tercatat"}
                      {order.patient_age ? `, ${order.patient_age} tahun` : ""}
                      {order.patient_condition ? `. ${order.patient_condition}` : ""}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-sm font-semibold text-ink">Paket</dt>
                    <dd>{pkg?.name ?? "Paket belum tercatat"}{pkg?.duration_hours ? `, ${pkg.duration_hours} jam` : ""}</dd>
                  </div>
                  <div className="rounded-tile bg-brand-tint p-4">
                    <dt className="text-sm font-bold text-brand-strong">Hak Anda, segmen Anda</dt>
                    <dd className="mt-1 text-lg font-extrabold text-brand-strong">
                      {hakSegmen != null
                        ? `${formatRupiah(hakSegmen)} (85% dari harga segmen Anda; rincian per shift di bawah)`
                        : "Hak segmen belum tercatat untuk pesanan ini"}
                    </dd>
                  </div>
                  <div className="rounded-tile border border-line p-4">
                    <dt className="text-sm font-bold text-ink">Mulai layanan</dt>
                    <dd className="mt-1 text-lg font-extrabold text-ink">{formatTanggalJamWib(order.start_datetime ?? segments[0]?.starts_at)}</dd>
                  </div>
                </dl>
                {segments.length ? (
                  <div className="mt-4">
                    <SegmentBar
                      segments={segments.map((seg) => ({
                        id: seg.id,
                        startsAt: seg.starts_at,
                        endsAt: seg.ends_at,
                        mitraName: "Anda",
                        status: deriveSegmentDisplayStatus({ segmentStatus: seg.status, orderStatus: order.status, startsAt: seg.starts_at }),
                      }))}
                    />
                  </div>
                ) : null}
                {segments.length ? (
                  <ul className="mt-3 flex flex-col gap-2">
                    {segments.map((seg) => (
                      <li key={seg.id} className="flex flex-wrap items-center gap-2 text-base text-muted">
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
                {order.status === "waiting_mitra" && mitraId ? (
                  <div className="mt-4">
                    <p className="text-base"><OfferCountdown expiresAt={offerSegment?.offer_expires_at} /></p>
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                      <AcceptOrderButton
                        orderId={order.id}
                        mitraId={mitraId}
                        onSuccess={() => fetchOrders()}
                        disabled={
                          !offerSegment ||
                          !rincianHakSegmen(offerSegment.customer_price_share, offerSegment.mitra_earning) ||
                          (offerSegment.offer_expires_at != null &&
                            new Date(offerSegment.offer_expires_at).getTime() <= Date.now())
                        }
                      />
                      <RejectOrderButton orderId={order.id} mitraId={mitraId} onSuccess={() => fetchOrders()} />
                      <ButtonLink href={`/mitra/pesanan/${order.id}`} variant="secondary">Lihat Detail Tugas</ButtonLink>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    <ButtonLink href={`/mitra/pesanan/${order.id}`} variant="secondary">Lihat Detail Tugas</ButtonLink>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {!loading && !error && orders.length < total ? (
        <div>
          <Button variant="secondary" disabled={loadingMore} onClick={() => void fetchOrders(orders.length)}>
            {loadingMore ? "Memuat..." : `Muat Lebih Banyak (${orders.length} dari ${total})`}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
