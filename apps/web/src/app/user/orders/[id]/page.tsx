import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  deriveSegmentDisplayStatus,
  isCancellableOrderStatus,
  normalizeSegmentStatus,
  orderStatusLabel,
  segmentTimelineState,
} from "@penjaga-hati/utils";
import CancelOrderButton from "@/components/actions/user/CancelOrderButton";
import ConfirmCompletionButton from "@/components/actions/user/ConfirmCompletionButton";
import RescheduleButton from "@/components/actions/user/RescheduleButton";
import ReviewForm from "@/components/actions/user/ReviewForm";
import ReportProblemButton from "@/components/actions/ReportProblemButton";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Notice } from "@/components/ui/States";
import {
  OrderStatusBadge,
  PaymentStatusBadge,
  RefundStatusBadge,
  SegmentStatusBadge,
} from "@/components/ui/StatusBadge";
import { Timeline, type TimelineStep } from "@/components/ui/Timeline";
import { SegmentBar } from "@/components/ui/SegmentBar";
import CustomerNav from "@/components/user/CustomerNav";
import { waAdminHref } from "@/config/whatsapp";
import { formatRupiah, formatTanggalJamWib, formatTanggalWib } from "@/lib/format";
import { distanceKmBetween } from "@/utils/geo/distance";
import { describeMitraLocation } from "@/utils/geo/locationTransparency";
import { signOrderPhotoRows } from "@/utils/server/orderPhotos";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";
import { getMitraReviewSummary } from "@/utils/server/mitraRating";

// Data pesanan tidak boleh tersaji dari cache sesudah sesi berakhir.
export const dynamic = "force-dynamic";
export const revalidate = 0;

function first<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

type SegmentRow = {
  id: string;
  segment_index: number;
  status: string;
  starts_at: string;
  ends_at: string;
  mitra_id: string | null;
  assignment_source: string | null;
  customer_price_share: number | null;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 py-2">
      <dt className="text-base text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-base font-bold break-words text-ink">{value}</dd>
    </div>
  );
}

/**
 * Detail pesanan customer (PR-29, Bagian 6.2): satu layar menjawab
 * siapa menjaga, sampai kapan, apa berikutnya, uang bagaimana.
 * Status besar label kamus, timeline segmen nama mitra tiap segmen
 * dan siapa berikutnya, GPS mitra berjalan bila ada, rincian harga
 * dan status pembayaran atau refund, foto bukti, Hubungi Admin
 * selalu ada, Konfirmasi Selesai saat menunggu konfirmasi,
 * Batalkan Pesanan dengan akibat refund, Ajukan Sengketa, ulasan.
 */
export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const admin = createAdminClient();
  const { id: orderKey } = await params;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?next=/user/dashboard");

  const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(orderKey);
  const { data: order, error } = await admin
    .from("orders")
    .select(
      `id, order_number, user_id, mitra_id, patient_name, patient_age, patient_condition,
       status, total_amount, package_name_snapshot, customer_price_snapshot,
       start_datetime, order_notes, created_at,
       hospitals:hospital_id (name, city, latitude, longitude),
       mitras:mitra_id (id, average_rating, latitude, longitude, location_accuracy_meters,
         location_updated_at, users!mitras_user_id_fkey (full_name, phone)),
       service_packages:package_id (name, duration_hours),
       payments (id, status, proof_of_transfer_url, amount, created_at),
       reviews (id, rating, comment, admin_response, admin_response_at, created_at)`,
    )
    .eq(isUUID ? "id" : "order_number", orderKey)
    .single();

  if (error || !order || order.user_id !== user.id) {
    notFound();
  }

  const payment = first(order.payments);
  const hasProof = Boolean(payment?.proof_of_transfer_url);
  const displayStatus =
    order.status === "pending_payment" && hasProof ? "verifying_payment" : order.status;
  const paymentVerified = payment?.status === "verified";
  const hospital = first(order.hospitals);
  const pkg = first(order.service_packages);
  const orderMitra = first(order.mitras);
  const orderMitraUser = orderMitra ? first(orderMitra.users) : null;
  const review = first(order.reviews);
  const totalPrice = Number(order.total_amount ?? order.customer_price_snapshot ?? payment?.amount ?? 0);

  const [{ data: segmentData }, { data: cancellation }, { data: photoData }] = await Promise.all([
    admin
      .from("order_segments")
      .select("id, segment_index, status, starts_at, ends_at, mitra_id, assignment_source, customer_price_share")
      .eq("order_id", order.id)
      .order("segment_index", { ascending: true }),
    admin
      .from("order_cancellations")
      .select("reason, refund_status, refund_amount, cancelled_at, refund_processed_at, refund_proof_path")
      .eq("order_id", order.id)
      .maybeSingle(),
    admin
      .from("order_photos")
      .select("id, photo_url, step, notes, created_at")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true }),
  ]);
  const segments: SegmentRow[] = (segmentData ?? []) as SegmentRow[];
  const photos = await signOrderPhotoRows(photoData ?? []);

  const mitraIds = [...new Set(segments.map((s) => s.mitra_id).filter(Boolean))] as string[];
  const mitraNames = new Map<string, string>();
  if (mitraIds.length > 0) {
    const { data: mitraRows } = await admin
      .from("mitras")
      .select("id, users!mitras_user_id_fkey (full_name)")
      .in("id", mitraIds);
    for (const row of mitraRows ?? []) {
      const mitraUser = first(
        (row as { users?: { full_name: string | null } | { full_name: string | null }[] | null }).users,
      );
      if (mitraUser?.full_name) mitraNames.set(row.id as string, mitraUser.full_name);
    }
  }

  // Label segmen diturunkan: pesanan selesai menimpa status segmen
  // tertinggal, segmen masa depan adalah berikutnya bukan berjalan.
  const displayStatusOf = (segment: SegmentRow) =>
    deriveSegmentDisplayStatus({
      segmentStatus: segment.status,
      orderStatus: order.status,
      startsAt: segment.starts_at,
    });
  const runningSegment = segments.find((segment) =>
    ["diterima", "berangkat", "tiba", "berlangsung", "serah_terima"].includes(displayStatusOf(segment)),
  );
  const nextSegment = segments.find(
    (segment) =>
      segment.segment_index > (runningSegment?.segment_index ?? 0) &&
      !["selesai", "batal", "tidak_datang"].includes(displayStatusOf(segment)),
  );
  const reviewMitraId =
    order.mitra_id ??
    segments.find((segment) => normalizeSegmentStatus(segment.status) === "selesai" && segment.mitra_id)
      ?.mitra_id ??
    segments.find((segment) => segment.mitra_id)?.mitra_id ??
    null;

  // Rating sama seperti kartu pilihan manual (RPC get_available_mitras):
  // diturunkan live dari reviews terpublikasi, bukan cache average_rating.
  const orderMitraRating = orderMitra?.id
    ? await getMitraReviewSummary(admin, orderMitra.id)
    : null;

  const mitraLocation =
    orderMitra && ["accepted", "in_transit", "arrived", "in_progress", "service_done"].includes(order.status)
      ? describeMitraLocation({
          distanceKm: distanceKmBetween(
            { latitude: orderMitra.latitude, longitude: orderMitra.longitude },
            { latitude: hospital?.latitude, longitude: hospital?.longitude },
          ),
          accuracyMeters: orderMitra.location_accuracy_meters,
          locationUpdatedAt: orderMitra.location_updated_at,
          now: new Date(),
          hospitalName: hospital?.name,
        })
      : null;

  const timelineSteps: TimelineStep[] = segments.map((segment) => {
    const status = displayStatusOf(segment);
    const mitraName = segment.mitra_id ? mitraNames.get(segment.mitra_id) : null;
    const isNext = nextSegment?.id === segment.id && runningSegment;
    return {
      id: segment.id,
      title: `Shift ${segment.segment_index}${isNext ? " (mitra berikutnya)" : ""}`,
      state: segmentTimelineState(status),
      time: `${formatTanggalJamWib(segment.starts_at)} sampai ${formatTanggalJamWib(segment.ends_at)}`,
      actor: mitraName ? `Mitra ${mitraName}` : "Belum ada mitra",
      description:
        status === "menunggu_pembayaran"
          ? "Menunggu verifikasi pembayaran. Mitra pilihan Anda belum menerima tugas ini."
          : status === "ditawarkan"
            ? "Tawaran terkirim, mitra belum menerima. Ini berbeda dari mitra menerima."
          : status === "menunggu_mitra"
            ? "Menunggu penugasan mitra untuk shift ini."
            : status === "berikutnya"
              ? "Mitra sudah menerima, shift belum mulai."
              : undefined,
      badge: <SegmentStatusBadge status={status} />,
    };
  });

  const canCancel = isCancellableOrderStatus(order.status);
  const adminHref = waAdminHref(
    `Halo Admin Penjaga Hati, saya bertanya soal pesanan #${order.order_number}.`,
  );

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
          <CustomerNav />
          <div className="min-w-0 flex-1">
            <p>
              <Link
                href="/user/dashboard"
                className="inline-flex min-h-[44px] items-center text-base font-semibold text-brand-strong underline"
              >
                Kembali ke Beranda
              </Link>
            </p>

            <div className="mt-2 flex flex-col gap-3">
              <h1 className="text-[32px] leading-[1.15] font-extrabold text-ink">
                Pesanan #{order.order_number}
              </h1>
              <p className="flex flex-wrap items-center gap-3 text-xl font-extrabold text-ink">
                {orderStatusLabel(displayStatus)}
                <OrderStatusBadge status={displayStatus} />
              </p>
              <p className="text-base leading-relaxed text-muted">
                {displayStatus === "verifying_payment"
                  ? "Bukti pembayaran diterima dan admin sedang memeriksanya. Mitra ditugaskan sesudah pembayaran terverifikasi."
                  : displayStatus === "waiting_mitra"
                    ? "Pembayaran terverifikasi. Mencari Mitra untuk shift Anda, nama mitra tampil di timeline di bawah begitu ditugaskan."
                    : displayStatus === "service_done"
                      ? "Mitra menyatakan pendampingan selesai. Konfirmasi selesai bila layanan memang sudah selesai."
                      : displayStatus === "cancelled"
                        ? "Pesanan dibatalkan. Status refund tampil pada bagian pembayaran dan refund."
                        : "Nama mitra, shift berjalan, shift berikutnya, dan status uang tampil di halaman ini."}
              </p>
            </div>

            {/* Di HP panel Tindakan tampil tepat di bawah ringkasan status
                (order-1), bukan terkubur di dasar halaman (audit UI 31 Des
                T4); di layar lebar ia tetap kolom kanan di bawah pembayaran. */}
            <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[repeat(3,minmax(0,1fr))]">
              <div className="order-2 flex flex-col gap-6 xl:order-none xl:col-span-2 xl:row-span-2">
                <section aria-labelledby="pasien-judul" className="min-w-0 rounded-card border border-line bg-surface px-5 py-5">
                  <h2 id="pasien-judul" className="text-xl font-extrabold text-ink">
                    Pasien, rumah sakit, dan jadwal
                  </h2>
                  <dl className="mt-2 divide-y divide-line">
                    <Row
                      label="Pasien"
                      value={`${order.patient_name || "-"}${order.patient_age ? `, ${order.patient_age} tahun` : ""}`}
                    />
                    <Row label="Rumah sakit" value={hospital?.name || "-"} />
                    {hospital?.city ? <Row label="Kota" value={hospital.city} /> : null}
                    <Row
                      label="Mulai pendampingan"
                      value={order.start_datetime ? formatTanggalJamWib(order.start_datetime) : "-"}
                    />
                    <Row
                      label="Paket"
                      value={
                        order.package_name_snapshot ||
                        pkg?.name ||
                        (pkg?.duration_hours ? `Paket ${pkg.duration_hours} jam` : "-")
                      }
                    />
                    <Row label="Pesanan dibuat" value={formatTanggalJamWib(order.created_at)} />
                  </dl>
                  {order.patient_condition ? (
                    <p className="mt-3 text-base leading-relaxed text-muted">
                      Kondisi dan catatan: {order.patient_condition}
                    </p>
                  ) : null}
                  {order.order_notes ? (
                    <p className="mt-2 text-base leading-relaxed text-muted">
                      Catatan pesanan: {order.order_notes}
                    </p>
                  ) : null}
                </section>

                <section aria-labelledby="shift-judul" className="min-w-0 rounded-hero border-2 border-brand bg-surface px-5 py-5">
                  <h2 id="shift-judul" className="text-xl font-extrabold text-ink">
                    Timeline shift dan mitra
                  </h2>
                  {segments.length > 0 ? (
                    <div className="mt-4">
                      <SegmentBar
                        segments={segments.map((segment) => ({
                          id: segment.id,
                          startsAt: segment.starts_at,
                          endsAt: segment.ends_at,
                          mitraName: segment.mitra_id
                            ? mitraNames.get(segment.mitra_id) ?? null
                            : null,
                          status: displayStatusOf(segment),
                        }))}
                      />
                    </div>
                  ) : null}
                  {segments.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="Shift belum tercatat"
                        description="Rincian shift pesanan ini belum tersedia. Hubungi admin bila pendampingan seharusnya sudah berjalan."
                        action={
                          <ButtonLink href={adminHref} variant="secondary" external>
                            Hubungi Admin
                          </ButtonLink>
                        }
                      />
                    </div>
                  ) : (
                    <div className="mt-4">
                      <Timeline steps={timelineSteps} ariaLabel="Timeline segmen shift pesanan" />
                    </div>
                  )}
                  {runningSegment ? (
                    <p className="mt-4 text-base leading-relaxed text-ink">
                      Sedang bertugas: Shift {runningSegment.segment_index}
                      {runningSegment.mitra_id && mitraNames.get(runningSegment.mitra_id)
                        ? ` oleh mitra ${mitraNames.get(runningSegment.mitra_id)}`
                        : ""}
                      , sampai {formatTanggalJamWib(runningSegment.ends_at)}.
                      {nextSegment
                        ? ` Mitra berikutnya Shift ${nextSegment.segment_index}${
                            nextSegment.mitra_id && mitraNames.get(nextSegment.mitra_id)
                              ? ` adalah ${mitraNames.get(nextSegment.mitra_id)}`
                              : " belum ditugaskan"
                          }, mulai ${formatTanggalJamWib(nextSegment.starts_at)}.`
                        : " Tidak ada shift berikutnya sesudah shift ini."}
                    </p>
                  ) : null}
                  {orderMitraUser?.full_name ? (
                    <p className="mt-3 text-base leading-relaxed text-muted">
                      Mitra pesanan: {orderMitraUser.full_name}
                      {orderMitraRating && orderMitraRating.totalReviews > 0
                        ? `, rating ${Number(orderMitraRating.averageRating).toFixed(1)} (${orderMitraRating.totalReviews} ulasan)`
                        : ", belum ada ulasan tercatat"}
                      .
                    </p>
                  ) : null}
                  {mitraLocation ? (
                    <div className="mt-4">
                      <Notice tone={mitraLocation.stale ? "warning" : "info"}>
                        <strong>{mitraLocation.headline}.</strong>
                        {mitraLocation.detail ? <> {mitraLocation.detail}.</> : null}
                        {mitraLocation.radiusFlag ? <> {mitraLocation.radiusFlag}</> : null}
                      </Notice>
                    </div>
                  ) : null}
                </section>

                {photos.length > 0 ? (
                  <section aria-labelledby="foto-judul" className="min-w-0 rounded-card border border-line bg-surface px-5 py-5">
                    <h2 id="foto-judul" className="text-xl font-extrabold text-ink">
                      Foto bukti pendampingan
                    </h2>
                    <ul className="mt-4 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))]">
                      {photos.map((photo) =>
                        photo.photo_url ? (
                          <li key={photo.id}>
                            <a href={photo.photo_url} target="_blank" rel="noreferrer" className="block">
                              <Image
                                src={photo.photo_url}
                                alt={`Foto bukti ${photo.step || "pendampingan"}${photo.created_at ? `, ${formatTanggalJamWib(photo.created_at)}` : ""}`}
                                width={320}
                                height={240}
                                className="h-36 w-full rounded-tile border border-line object-cover"
                                unoptimized
                              />
                            </a>
                            <p className="mt-1 text-base text-muted">
                              {photo.step || "Foto bukti"}
                              {photo.created_at ? ` · ${formatTanggalJamWib(photo.created_at)}` : ""}
                            </p>
                            {photo.notes ? <p className="text-base text-muted">{photo.notes}</p> : null}
                          </li>
                        ) : null,
                      )}
                    </ul>
                  </section>
                ) : null}

                {order.status === "completed" ? (
                  <section aria-labelledby="ulasan-judul" className="min-w-0 rounded-card border border-line bg-surface px-5 py-5">
                    <h2 id="ulasan-judul" className="text-xl font-extrabold text-ink">
                      Ulasan
                    </h2>
                    {review ? (
                      <div className="mt-3">
                        <p className="text-base font-semibold text-ink">
                          <span aria-hidden="true" className="text-brand-strong">
                            {"★".repeat(review.rating)}
                            {"☆".repeat(Math.max(0, 5 - review.rating))}
                          </span>{" "}
                          {review.rating} dari 5 bintang
                        </p>
                        {review.comment ? (
                          <p className="mt-2 text-base leading-relaxed text-ink">{review.comment}</p>
                        ) : null}
                        <p className="mt-2 text-base text-muted">
                          Dikirim {formatTanggalWib(review.created_at)}
                        </p>
                        {review.admin_response ? (
                          <div className="mt-4 rounded-tile bg-brand-tint px-4 py-3">
                            <p className="text-base font-extrabold text-brand-strong">Tanggapan Admin</p>
                            <p className="mt-1 text-base leading-relaxed text-ink">{review.admin_response}</p>
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <div className="mt-3">
                        <ReviewForm orderId={order.id} mitraId={reviewMitraId} />
                      </div>
                    )}
                  </section>
                ) : null}
              </div>

              <section aria-labelledby="uang-judul" className="order-3 min-w-0 self-start rounded-card border border-line bg-surface px-5 py-5 xl:order-none">
                <h2 id="uang-judul" className="text-xl font-extrabold text-ink">
                  Pembayaran dan refund
                </h2>
                <dl className="mt-2">
                  <div className="flex flex-wrap justify-between gap-2 py-2">
                    <dt className="text-base text-muted">Harga paket</dt>
                    <dd className="text-base font-semibold text-ink">{formatRupiah(totalPrice)}</dd>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 py-2">
                    <dt className="text-base text-muted">Biaya layanan</dt>
                    <dd className="text-base font-semibold text-ink">Sudah termasuk harga paket</dd>
                  </div>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2 rounded-tile bg-brand-tint px-3 py-3">
                    <dt className="text-base font-extrabold text-ink">Total</dt>
                    <dd className="text-[24px] leading-tight font-extrabold text-brand-strong">{formatRupiah(totalPrice)}</dd>
                  </div>
                </dl>
                <div className="mt-4 flex flex-col gap-3">
                  {payment ? (
                    <p className="flex flex-wrap items-center gap-2 text-base text-ink">
                      Status pembayaran <PaymentStatusBadge status={payment.status} />
                    </p>
                  ) : (
                    <Notice tone="warning">
                      Belum ada catatan pembayaran untuk pesanan ini. Hubungi admin bila Anda
                      sudah membayar.
                    </Notice>
                  )}
                  {payment?.proof_of_transfer_url ? (
                    <p>
                      <a
                        href={`/api/payments/${payment.id}/proof`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] items-center text-base font-semibold text-brand-strong underline"
                      >
                        Lihat Bukti Pembayaran
                      </a>
                    </p>
                  ) : null}
                  {cancellation ? (
                    <div className="rounded-tile bg-brand-tint px-4 py-3">
                      <p className="flex flex-wrap items-center gap-2 text-base text-ink">
                        Status refund{" "}
                        <RefundStatusBadge status={cancellation.refund_status} />
                      </p>
                      <p className="mt-2 text-base text-ink">
                        Nominal refund:{" "}
                        <strong>{formatRupiah(cancellation.refund_amount)}</strong>
                      </p>
                      {cancellation.cancelled_at ? (
                        <p className="mt-1 text-base text-muted">
                          Dibatalkan {formatTanggalJamWib(cancellation.cancelled_at)}
                          {cancellation.refund_processed_at
                            ? `, refund terkirim ${formatTanggalJamWib(cancellation.refund_processed_at)}`
                            : ""}
                          .
                        </p>
                      ) : null}
                      {cancellation.reason ? (
                        <p className="mt-1 text-base text-muted">Alasan: {cancellation.reason}</p>
                      ) : null}
                      {cancellation.refund_proof_path ? (
                        <p className="mt-1 text-base text-muted break-all">Referensi bukti refund: {cancellation.refund_proof_path}</p>
                      ) : null}
                    </div>
                  ) : order.status === "cancelled" ? (
                    <p className="text-base text-muted">
                      Tidak ada catatan refund untuk pembatalan ini, karena pembayaran belum
                      terverifikasi atau tidak ada uang yang bergerak.
                    </p>
                  ) : null}
                </div>
              </section>

              <section aria-labelledby="tindakan-judul" className="order-1 min-w-0 self-start rounded-card border border-line bg-surface px-5 py-5 xl:order-none">
                <h2 id="tindakan-judul" className="text-xl font-extrabold text-ink">
                  Tindakan
                </h2>
                <div className="mt-4 flex flex-col gap-3">
                  {order.status === "service_done" ? (
                    <ConfirmCompletionButton orderId={order.id} />
                  ) : null}
                  <ButtonLink href={adminHref} variant="secondary" external className="w-full">
                    Hubungi Admin
                  </ButtonLink>
                  {canCancel ? (
                    <>
                      <RescheduleButton orderId={order.id} currentStart={order.start_datetime} />
                      <CancelOrderButton
                        orderId={order.id}
                        orderNumber={order.order_number ?? order.id}
                        paymentVerified={paymentVerified}
                      />
                    </>
                  ) : null}
                  {/* Batal mandiri hanya sebelum mitra berangkat (server
                      menolak status berjalan); tengah shift lewat admin
                      dengan refund proporsional, selaras Kebijakan Refund. */}
                  {["in_transit", "arrived", "in_progress"].includes(order.status) ? (
                    <Notice tone="warning">
                      Pendampingan sudah berjalan, jadi pembatalan tidak lagi lewat tombol
                      mandiri. Untuk membatalkan di tengah shift, hubungi admin lewat tombol di
                      atas; admin memprosesnya dengan refund proporsional terhadap sisa shift,
                      dan shift yang belum jalan dikembalikan penuh.
                    </Notice>
                  ) : null}
                  {order.status === "completed" || order.status === "in_progress" || order.status === "service_done" ? (
                    <ReportProblemButton orderId={order.id} />
                  ) : null}
                  <p className="text-base leading-relaxed text-muted">
                    Jam layanan dan jam dukungan pelanggan menunggu keputusan pemilik.
                  </p>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>
      <div className="bg-brand-deep pb-28 lg:pb-0">
        <Footer />
      </div>
    </>
  );
}
