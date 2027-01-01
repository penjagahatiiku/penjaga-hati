"use client";

/**
 * Detail tugas mitra (PR-30, Bagian 6.3). Urutan isi: status segmen,
 * pasien dan rumah sakit dan ruang, jam segmen, catatan keluarga,
 * daftar langkah, satu tombol langkah berikutnya. Hak segmen tampil
 * sejak diterima, tidak ada Rp0 selama tugas.
 */
import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { toast } from "@/utils/toast";
import { getMitraOrderDetailAction } from "../actions";
import { Button, ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState, LoadingState, Notice } from "@/components/ui/States";
import { OrderStatusBadge, SegmentStatusBadge } from "@/components/ui/StatusBadge";
import { SegmentBar } from "@/components/ui/SegmentBar";
import { OfferCountdown } from "@/components/mitra/MitraWidgets";
import { HakSegmenRincian, rincianHakSegmen } from "@/components/mitra/HakSegmenRincian";
import MitraNextStepCard from "@/components/actions/mitra/MitraNextStepCard";
import MitraReviewForm from "@/components/actions/mitra/MitraReviewForm";
import ReportProblemButton from "@/components/actions/ReportProblemButton";
import AttendanceCard from "../components/AttendanceCard";
import HandoverCheckInCard from "../components/HandoverCheckInCard";
import WorkflowPhotosHistory from "../components/WorkflowPhotosHistory";
import OrderChatPanel from "../components/OrderChatPanel";
import { formatRupiah, formatTanggalJamWib } from "@/lib/format";

type Segment = {
  id: string;
  segment_index: number;
  status: string;
  mitra_id: string | null;
  starts_at: string;
  ends_at: string;
  mitra_earning: number | null;
  customer_price_share: number | null;
  offer_expires_at: string | null;
  handover_check_in_at: string | null;
};

type DetailOrder = {
  id: string;
  order_number: string | null;
  status: string;
  created_at: string;
  patient_name: string | null;
  patient_age: number | null;
  patient_condition: string | null;
  photo_count: number | null;
  order_notes?: string | null;
  hospitals: { name: string | null; city: string | null; address: string | null; latitude: number | null; longitude: number | null } | { name: string | null; city: string | null; address: string | null; latitude: number | null; longitude: number | null }[] | null;
  service_packages: { name: string | null; duration_hours: number | null } | { name: string | null; duration_hours: number | null }[] | null;
  users: { full_name: string | null; phone: string | null } | { full_name: string | null; phone: string | null }[] | null;
  segments?: Segment[];
};

function first<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

const LANGKAH = [
  { status: "accepted", label: "Mulai Perjalanan" },
  { status: "in_transit", label: "Saya Tiba di Rumah Sakit, foto wajib" },
  { status: "arrived", label: "Mulai Pendampingan, foto wajib" },
  { status: "in_progress", label: "Serah Terima Shift atau Selesaikan Shift, foto dan catatan wajib" },
] as const;

const URUTAN_STATUS = ["waiting_mitra", "accepted", "in_transit", "arrived", "in_progress", "service_done", "completed"];

export default function MitraOrderDetailPage({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = use(paramsPromise);
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<DetailOrder | null>(null);
  const [mitra, setMitra] = useState<{ id: string; latitude: number | null; longitude: number | null } | null>(null);

  const fetchDetail = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push("/auth/login");
        return;
      }
      const { data: mitraData } = await supabase
        .from("mitras")
        .select("id, latitude, longitude")
        .eq("user_id", user.id)
        .maybeSingle();
      if (!mitraData) {
        setError("Profil mitra tidak ditemukan. Hubungi admin Penjaga Hati.");
        return;
      }
      setMitra(mitraData);
      const res = await getMitraOrderDetailAction(params.id, mitraData.id);
      if (res.success && res.data) {
        setOrder(res.data as DetailOrder);
        setError(null);
      } else {
        setError("Pesanan tidak ditemukan atau bukan tugas Anda.");
      }
    } catch {
      setError("Detail tugas gagal dimuat. Coba lagi beberapa saat.");
    } finally {
      setLoading(false);
    }
  }, [params.id, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat halaman dibuka
    void fetchDetail();
  }, [fetchDetail]);

  if (loading) return <LoadingState label="Memuat detail tugas" />;
  if (error || !order || !mitra) {
    return (
      <ErrorState
        title="Detail tugas tidak tampil"
        description={error ?? "Pesanan tidak ditemukan atau bukan tugas Anda."}
        onRetry={() => void fetchDetail()}
        action={<ButtonLink href="/mitra/pesanan" variant="secondary">Kembali ke Tawaran dan Tugas</ButtonLink>}
      />
    );
  }

  const hospital = first(order.hospitals);
  const pkg = first(order.service_packages);
  const client = first(order.users);
  const segments = order.segments ?? [];
  const mySegments = segments.filter((seg) => seg.mitra_id === mitra.id);
  const hakTercatat =
    mySegments.length > 0 &&
    mySegments.every((seg) => rincianHakSegmen(seg.customer_price_share, seg.mitra_earning));
  const hakSaya = hakTercatat
    ? mySegments.reduce((sum, seg) => sum + Number(seg.mitra_earning), 0)
    : null;
  const myMaxIndex = mySegments.reduce((max, seg) => Math.max(max, seg.segment_index), 0);
  const hasNextSegment = segments.some((seg) => seg.segment_index > myMaxIndex && seg.status !== "batal");
  const offerSegment = mySegments.find((seg) => seg.status === "ditawarkan");
  const statusIndex = URUTAN_STATUS.indexOf(order.status);
  const handoverSegment = mySegments.find(
    (seg) => seg.segment_index > 1 && !seg.handover_check_in_at && ["diterima", "berangkat", "tiba", "berlangsung"].includes(seg.status),
  );
  const waHref = client?.phone
    ? `https://wa.me/${client.phone.replace(/\D/g, "").startsWith("0") ? `62${client.phone.replace(/\D/g, "").slice(1)}` : client.phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Halo ${client.full_name ?? ""}, saya mitra pendamping dari Penjaga Hati untuk pesanan ${order.order_number ?? ""}.`)}`
    : null;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <Link href="/mitra/pesanan" className="inline-flex min-h-[44px] items-center text-base font-semibold text-brand-strong underline">
          Kembali ke Tawaran dan Tugas
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <h1 className="text-[28px] font-bold leading-[1.25] text-ink">Detail Tugas</h1>
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="mt-1 text-base text-muted">
          Nomor pesanan {order.order_number ?? order.id.slice(0, 8).toUpperCase()} · Dipesan {formatTanggalJamWib(order.created_at)}
        </p>
        {order.status === "waiting_mitra" ? (
          <p className="mt-2 text-base"><OfferCountdown expiresAt={offerSegment?.offer_expires_at} /></p>
        ) : null}
      </div>

      {handoverSegment ? (
        <HandoverCheckInCard
          orderId={order.id}
          mitraId={mitra.id}
          segmentIndex={handoverSegment.segment_index}
          segmentStartsAt={handoverSegment.starts_at}
          previousSegmentEndsAt={
            segments.find((seg) => seg.segment_index === handoverSegment.segment_index - 1)?.ends_at ?? null
          }
          onSuccess={fetchDetail}
        />
      ) : null}

      <section aria-label="Pasien dan rumah sakit" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Pasien dan Rumah Sakit</h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 text-base text-muted sm:grid-cols-2">
          <div>
            <dt className="text-sm font-semibold text-ink">Pasien</dt>
            <dd>{order.patient_name ?? "Nama pasien belum tercatat"}{order.patient_age ? `, ${order.patient_age} tahun` : ""}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-ink">Rumah sakit dan ruang</dt>
            <dd>
              {hospital?.name ?? "Rumah sakit belum tercatat"}
              {", ruang tanyakan ke keluarga atau admin bila belum diberi tahu"}
              {hospital?.address ? `. ${hospital.address}${hospital.city ? `, ${hospital.city}` : ""}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-ink">Paket</dt>
            <dd>{pkg?.name ?? "Paket belum tercatat"}{pkg?.duration_hours ? `, ${pkg.duration_hours} jam` : ""}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-ink">Hak Anda, segmen Anda</dt>
            <dd className="font-bold text-brand-strong">
              {hakSaya != null
                ? `${formatRupiah(hakSaya)} (85% dari harga segmen Anda; platform 15%. Hak masuk saldo sesudah shift selesai dan pesanan ditutup sesuai alur.)`
                : "Hak segmen belum tercatat untuk tugas ini"}
            </dd>
          </div>
        </dl>
        <div className="mt-4">
          <h3 className="text-sm font-semibold text-ink">Catatan keluarga dan kondisi pasien</h3>
          <p className="mt-1 text-base leading-relaxed text-muted">
            {order.patient_condition || order.order_notes || "Tidak ada catatan khusus dari keluarga."}
          </p>
        </div>
        {hospital ? (
          <div className="mt-4">
            <ButtonLink
              href={hospital.latitude != null && hospital.longitude != null
                ? `https://www.google.com/maps/dir/?api=1&destination=${hospital.latitude},${hospital.longitude}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([hospital.name, hospital.address, hospital.city].filter(Boolean).join(", "))}`}
              variant="secondary"
              external
            >
              Buka Rute ke Rumah Sakit
            </ButtonLink>
          </div>
        ) : null}
      </section>

      <MitraNextStepCard
        orderId={order.id}
        mitraId={mitra.id}
        status={order.status}
        mitraPoint={{ latitude: mitra.latitude, longitude: mitra.longitude }}
        hospitalPoint={{ latitude: hospital?.latitude, longitude: hospital?.longitude }}
        hasNextSegment={hasNextSegment}
        onSuccess={fetchDetail}
        onRejected={async () => router.push("/mitra/pesanan")}
      />

      <section aria-label="Shift Anda" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Shift Anda</h2>
        {mySegments.length === 0 ? (
          <p className="mt-2 text-base text-muted">Belum ada segmen atas nama Anda pada pesanan ini.</p>
        ) : (
          <>
          <div className="mt-3">
            <SegmentBar
              segments={mySegments.map((seg) => ({
                id: seg.id,
                startsAt: seg.starts_at,
                endsAt: seg.ends_at,
                mitraName: "Anda",
                status: seg.status,
              }))}
            />
          </div>
          <ul className="mt-3 flex flex-col gap-3">
            {mySegments.map((seg) => (
              <li key={seg.id} className="flex flex-wrap items-center gap-2 text-base text-muted">
                <span className="font-semibold text-ink">Shift {seg.segment_index}</span>
                <SegmentStatusBadge status={seg.status} />
                <span>{formatTanggalJamWib(seg.starts_at)} sampai {formatTanggalJamWib(seg.ends_at)}</span>
                <span>
                  Hak{" "}
                  <HakSegmenRincian customerPriceShare={seg.customer_price_share} mitraEarning={seg.mitra_earning} showTiming />
                </span>
              </li>
            ))}
          </ul>
          </>
        )}
        {segments.length > mySegments.length ? (
          <p className="mt-3 text-base text-muted">
            Pesanan ini punya {segments.length} shift. Shift lain dipegang mitra berikutnya atau masih dicarikan mitra.
          </p>
        ) : null}
      </section>

      <section aria-label="Daftar langkah tugas" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Daftar Langkah Tugas</h2>
        <ol className="mt-3 flex flex-col gap-2">
          {LANGKAH.map((langkah, index) => {
            const langkahIndex = URUTAN_STATUS.indexOf(langkah.status);
            const state = statusIndex > langkahIndex || order.status === "completed"
              ? "Selesai"
              : statusIndex === langkahIndex
                ? "Langkah berikutnya"
                : "Belum";
            return (
              <li key={langkah.status} className="flex min-h-[44px] flex-wrap items-center gap-2 text-base">
                <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${state === "Selesai" ? "bg-success-soft text-success" : state === "Langkah berikutnya" ? "bg-brand text-white" : "bg-page text-muted"}`}>
                  {index + 1}
                </span>
                <span className={state === "Belum" ? "text-muted" : "font-semibold text-ink"}>{langkah.label}</span>
                <span className="text-sm text-muted">({state})</span>
              </li>
            );
          })}
        </ol>
        {hasNextSegment && order.status === "in_progress" ? (
          <div className="mt-3">
            <Notice>
              Ada mitra shift berikutnya. Shift Anda belum tertutup sebelum mitra berikutnya konfirmasi serah terima atau admin mengambil alih.
            </Notice>
          </div>
        ) : null}
      </section>

      {order.status === "in_progress" ? <AttendanceCard orderId={order.id} mitraId={mitra.id} /> : null}
      {["arrived", "in_progress", "service_done", "completed"].includes(order.status) ? (
        <WorkflowPhotosHistory orderId={order.id} refreshKey={order.photo_count ?? 0} />
      ) : null}

      <section aria-label="Kontak pemesan" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Kontak Pemesan</h2>
        {client ? (
          <>
            <p className="mt-2 text-base text-muted">{client.full_name ?? "Pemesan"}{client.phone ? ` · ${client.phone}` : " · Nomor telepon belum tercatat"}</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              {waHref ? (
                <ButtonLink href={waHref} variant="secondary" external>Kirim WhatsApp</ButtonLink>
              ) : (
                <Button variant="secondary" onClick={() => toast.warning("Nomor WhatsApp pemesan tidak tersedia.")}>Kirim WhatsApp</Button>
              )}
              {client.phone ? (
                <ButtonLink href={`tel:${client.phone}`} variant="secondary" external>Telepon Pemesan</ButtonLink>
              ) : null}
            </div>
            <div className="mt-4 flex flex-col gap-4">
              <OrderChatPanel orderId={order.id} clientName={client.full_name ?? "Pemesan"} />
              <ReportProblemButton orderId={order.id} />
              {order.status === "completed" ? <MitraReviewForm orderId={order.id} /> : null}
            </div>
          </>
        ) : (
          <EmptyState title="Kontak pemesan belum tercatat" description="Hubungi admin bila Anda perlu menghubungi keluarga untuk tugas ini." />
        )}
      </section>
    </div>
  );
}
