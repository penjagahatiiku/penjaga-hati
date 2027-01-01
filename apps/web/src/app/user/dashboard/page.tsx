import { redirect } from "next/navigation";
import { deriveSegmentDisplayStatus, isActiveOrderStatus, segmentStatusLabel } from "@penjaga-hati/utils";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { SegmentBar } from "@/components/ui/SegmentBar";
import CustomerNav from "@/components/user/CustomerNav";
import { MessageCircle, Wallet } from "lucide-react";
import { waAdminHref } from "@/config/whatsapp";
import { formatRupiah, formatTanggalJamWib } from "@/lib/format";
import { createAdminClient } from "@/utils/supabase/admin";
import { createClient } from "@/utils/supabase/server";

type DashboardOrder = {
  id: string;
  order_number: string | null;
  patient_name: string | null;
  patient_age: number | null;
  status: string | null;
  total_amount: number | null;
  start_datetime: string | null;
  created_at: string | null;
  hospitals: { name: string | null } | { name: string | null }[] | null;
  service_packages:
    | { name: string | null; duration_hours: number | null }
    | { name: string | null; duration_hours: number | null }[]
    | null;
  payments:
    | { id: string; status: string | null; proof_of_transfer_url: string | null }
    | { id: string; status: string | null; proof_of_transfer_url: string | null }[]
    | null;
};

type SegmentRow = {
  order_id: string;
  segment_index: number;
  status: string;
  starts_at: string;
  ends_at: string;
  mitra_id: string | null;
};

function first<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

/** Status tampil diturunkan dari order dan bukti bayar, label kamus. */
function displayStatus(order: DashboardOrder): string {
  const payment = first(order.payments);
  if (order.status === "pending_payment" && payment?.proof_of_transfer_url) {
    return "verifying_payment";
  }
  return order.status ?? "";
}

function nextStepText(order: DashboardOrder): string {
  switch (displayStatus(order)) {
    case "pending_payment":
      return "Selesaikan pembayaran dan unggah buktinya dari detail pesanan.";
    case "verifying_payment":
      return "Admin memeriksa bukti pembayaran Anda. Mitra ditugaskan sesudah pembayaran terverifikasi.";
    case "waiting_mitra":
      return "Pembayaran terverifikasi. Sistem sedang menugaskan mitra per shift.";
    case "service_done":
      return "Mitra menyatakan pendampingan selesai. Konfirmasi selesai dari detail pesanan.";
    case "completed":
      return "Pendampingan selesai dan tercatat. Anda dapat memberi ulasan dari detail pesanan.";
    case "cancelled":
      return "Pesanan dibatalkan. Status refund tampil pada detail pesanan.";
    case "disputed":
      return "Laporan masalah Anda sedang diproses admin.";
    default:
      return "Pantau nama mitra, shift berjalan, dan shift berikutnya pada detail pesanan.";
  }
}

/**
 * Dashboard customer Arah B bento tidak seragam: pesanan aktif
 * besar (status kamus, bilah segmen shift nama mitra, langkah
 * berikutnya), ubin kecil pembayaran dan bantuan admin, ringkasan
 * jumlah pesanan nyata. Keadaan kosong dan error tampil apa adanya.
 */
export default async function UserDashboard({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    redirect("/auth/login?next=/user/dashboard");
  }

  const { data: profile } = await supabase
    .from("users")
    .select("full_name")
    .eq("id", user.id)
    .single();

  // Pesanan milik sendiri saja, dibatasi user_id sesudah cek sesi.
  const admin = createAdminClient();
  const { data: orders, error: ordersError } = await admin
    .from("orders")
    .select(
      `id, order_number, patient_name, patient_age, status, total_amount,
       start_datetime, created_at,
       hospitals:hospital_id (name),
       service_packages:package_id (name, duration_hours),
       payments (id, status, proof_of_transfer_url)`,
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const allOrders: DashboardOrder[] = (orders ?? []) as DashboardOrder[];
  const orderIds = allOrders.map((order) => order.id);
  const { data: segmentData } =
    orderIds.length > 0
      ? await admin
          .from("order_segments")
          .select("order_id, segment_index, status, starts_at, ends_at, mitra_id")
          .in("order_id", orderIds)
          .order("segment_index", { ascending: true })
      : { data: [] as SegmentRow[] };
  const segments: SegmentRow[] = (segmentData ?? []) as SegmentRow[];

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

  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const visibleOrders = q
    ? allOrders.filter((order) =>
        [order.order_number, order.patient_name, first(order.hospitals)?.name]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(q),
      )
    : allOrders;

  const activeOrders = allOrders.filter((order) => isActiveOrderStatus(displayStatus(order)));
  const completedCount = allOrders.filter((order) => order.status === "completed").length;
  const firstName = profile?.full_name?.split(" ")[0] || "Keluarga";

  function segmentSummary(order: DashboardOrder): string | null {
    const own = segments.filter((segment) => segment.order_id === order.id);
    if (own.length === 0) return null;
    const shown = own.map((segment) => ({
      segment,
      status: deriveSegmentDisplayStatus({
        segmentStatus: segment.status,
        orderStatus: order.status,
        startsAt: segment.starts_at,
      }),
    }));
    const running = shown.find(({ status }) =>
      ["berlangsung", "berangkat", "tiba", "serah_terima", "diterima"].includes(status),
    );
    const next = shown.find(({ status }) =>
      ["menunggu_mitra", "ditawarkan", "berikutnya", "menunggu_pembayaran"].includes(status),
    );
    const picked = running ?? next;
    if (!picked) return null;
    const focus = picked.segment;
    const mitraName = focus.mitra_id ? mitraNames.get(focus.mitra_id) : null;
    const label = running ? "Shift berjalan" : "Shift berikutnya";
    return `${label}: Shift ${focus.segment_index}, ${segmentStatusLabel(picked.status)}${
      mitraName ? `, mitra ${mitraName}` : ", belum ada mitra"
    }, ${formatTanggalJamWib(focus.starts_at)} sampai ${formatTanggalJamWib(focus.ends_at)}.`;
  }

  function segmentBarItems(order: DashboardOrder) {
    return segments
      .filter((segment) => segment.order_id === order.id)
      .map((segment) => ({
        id: `${order.id}-${segment.segment_index}`,
        startsAt: segment.starts_at,
        endsAt: segment.ends_at,
        mitraName: segment.mitra_id ? mitraNames.get(segment.mitra_id) ?? null : null,
        status: deriveSegmentDisplayStatus({
          segmentStatus: segment.status,
          orderStatus: order.status,
          startsAt: segment.starts_at,
        }),
      }));
  }

  const firstActive = activeOrders[0] ?? null;

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
          <CustomerNav />
          <div className="min-w-0 flex-1">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h1 className="text-[32px] leading-[1.15] font-extrabold text-ink">
                  Halo, {firstName}
                </h1>
                <p className="mt-1 text-base text-muted">
                  Pesanan berjalan dan langkah berikutnya tampil di sini.
                </p>
              </div>
              <ButtonLink href="/booking" className="w-full shrink-0 sm:w-auto">
                Pesan Pendamping Baru
              </ButtonLink>
            </div>

            {ordersError ? (
              <div className="mt-6">
                <ErrorState
                  title="Data pesanan gagal dimuat"
                  description="Pesanan Anda tidak dapat diambil dari server saat ini. Muat ulang halaman, atau hubungi admin bila pesanan sedang berjalan."
                  action={
                    <ButtonLink
                      href={waAdminHref("Halo Admin Penjaga Hati, dashboard pesanan saya gagal dimuat.")}
                      variant="secondary"
                      external
                    >
                      Hubungi Admin
                    </ButtonLink>
                  }
                />
              </div>
            ) : allOrders.length === 0 ? (
              <div className="mt-6">
                <EmptyState
                  title="Belum ada pesanan"
                  description="Belum ada pesanan. Pesan pendamping pertama Anda untuk keluarga di rumah sakit."
                  action={<ButtonLink href="/booking">Pesan Pendamping</ButtonLink>}
                />
              </div>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[repeat(3,minmax(0,1fr))]">
                  <section aria-labelledby="aktif-judul" className="min-w-0 lg:col-span-2">
                    <h2 id="aktif-judul" className="text-xl font-extrabold text-ink">
                      Pesanan aktif
                    </h2>
                    {activeOrders.length > 0 ? (
                      <div className="mt-3 flex flex-col gap-4">
                        {activeOrders.map((order) => (
                          <article key={order.id} className="min-w-0 rounded-hero border-2 border-brand bg-surface px-5 py-6 sm:px-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <h3 className="min-w-0 text-xl font-extrabold break-words text-ink">
                                Pesanan #{order.order_number} untuk {order.patient_name || "pasien"}
                              </h3>
                              <OrderStatusBadge status={displayStatus(order)} />
                            </div>
                            <p className="mt-2 text-base leading-relaxed text-muted">
                              {first(order.hospitals)?.name || "Rumah sakit belum tercatat"}
                              {order.start_datetime
                                ? `, mulai ${formatTanggalJamWib(order.start_datetime)}`
                                : ""}
                              {first(order.service_packages)?.duration_hours
                                ? `, paket ${first(order.service_packages)?.duration_hours} jam`
                                : ""}
                              .
                            </p>
                            {segmentBarItems(order).length > 0 ? (
                              <div className="mt-4">
                                <SegmentBar segments={segmentBarItems(order)} />
                              </div>
                            ) : null}
                            {segmentSummary(order) ? (
                              <p className="mt-3 rounded-tile bg-brand-tint px-4 py-3 text-base leading-relaxed font-semibold text-ink">{segmentSummary(order)}</p>
                            ) : null}
                            <p className="mt-3 text-base leading-relaxed text-muted">{nextStepText(order)}</p>
                            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                              <ButtonLink href={`/user/orders/${order.order_number}`} className="w-full sm:w-auto">
                                {displayStatus(order) === "service_done"
                                  ? "Konfirmasi Selesai"
                                  : "Lihat Detail Pesanan"}
                              </ButtonLink>
                              <ButtonLink
                                href={waAdminHref(
                                  `Halo Admin Penjaga Hati, saya bertanya soal pesanan #${order.order_number}.`,
                                )}
                                variant="secondary"
                                external
                                className="w-full sm:w-auto"
                              >
                                Hubungi Admin
                              </ButtonLink>
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <div className="mt-3 rounded-hero border border-line bg-surface px-5 py-6">
                        <p className="text-lg font-extrabold text-ink">Tidak ada pesanan aktif</p>
                        <p className="mt-2 text-base leading-relaxed text-muted">
                          Pesanan yang sedang berjalan tampil besar di sini beserta nama mitra
                          dan segmen shiftnya.
                        </p>
                        <p className="mt-4">
                          <ButtonLink href="/booking" className="w-full sm:w-auto">
                            Pesan Pendamping
                          </ButtonLink>
                        </p>
                      </div>
                    )}
                  </section>

                  <div className="flex min-w-0 flex-col gap-4 lg:mt-9">
                    <section aria-labelledby="bayar-judul" className="min-w-0 rounded-card border border-line bg-surface px-5 py-5">
                      <p className="flex h-12 w-12 items-center justify-center rounded-tile bg-brand-soft text-brand-strong">
                        <Wallet size={24} strokeWidth={2} aria-hidden="true" />
                      </p>
                      <h2 id="bayar-judul" className="mt-3 text-lg font-extrabold text-ink">
                        Pembayaran
                      </h2>
                      {firstActive ? (
                        <>
                          <p className="mt-2 flex flex-wrap items-center gap-2 text-base text-ink">
                            Pesanan #{firstActive.order_number}
                            <OrderStatusBadge status={displayStatus(firstActive)} />
                          </p>
                          {firstActive.total_amount ? (
                            <p className="mt-2 text-[24px] leading-tight font-extrabold text-brand-strong">
                              {formatRupiah(firstActive.total_amount)}
                            </p>
                          ) : null}
                          <p className="mt-2 text-base leading-relaxed text-muted">
                            Rincian harga, status pembayaran, dan refund ada di detail pesanan.
                          </p>
                          <p className="mt-3">
                            <ButtonLink
                              href={`/user/orders/${firstActive.order_number}`}
                              variant="secondary"
                              className="w-full"
                            >
                              Lihat Pembayaran
                            </ButtonLink>
                          </p>
                        </>
                      ) : (
                        <p className="mt-2 text-base leading-relaxed text-muted">
                          Belum ada pembayaran berjalan. Harga paket tampil utuh sebelum Anda
                          membayar.
                        </p>
                      )}
                    </section>

                    <a
                      href={waAdminHref("Halo Admin Penjaga Hati, saya butuh bantuan soal pesanan pendamping.")}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="tile-press min-w-0 rounded-card border border-line bg-surface px-5 py-5"
                    >
                      <span className="flex h-12 w-12 items-center justify-center rounded-tile bg-accent-soft text-brand-deep">
                        <MessageCircle size={24} strokeWidth={2} aria-hidden="true" />
                      </span>
                      <span className="mt-3 block text-lg font-extrabold text-ink">Bantuan Admin</span>
                      <span className="mt-1 block text-base leading-relaxed text-muted">
                        Tanya lewat WhatsApp soal pesanan, pembayaran, atau mitra.
                      </span>
                    </a>

                    <section aria-label="Ringkasan jumlah pesanan" className="min-w-0 rounded-card bg-brand-tint px-5 py-5">
                      <dl className="grid grid-cols-[repeat(3,minmax(0,1fr))] gap-3">
                        {[
                          { label: "Pesanan aktif", value: activeOrders.length },
                          { label: "Total pesanan", value: allOrders.length },
                          { label: "Pesanan selesai", value: completedCount },
                        ].map((card) => (
                          <div key={card.label} className="flex min-w-0 flex-col-reverse">
                            <dt className="text-base leading-snug font-semibold text-muted">{card.label}</dt>
                            <dd className="text-[28px] leading-tight font-extrabold text-brand-strong">{card.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  </div>
                </div>

                <section aria-labelledby="pesanan-saya" className="mt-8">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <h2 id="pesanan-saya" className="scroll-mt-24 text-xl font-extrabold text-ink">
                      Pesanan Saya
                    </h2>
                    <form method="get" action="/user/dashboard" className="flex gap-2">
                      <label htmlFor="cari-pesanan" className="sr-only">
                        Cari pesanan
                      </label>
                      <input
                        id="cari-pesanan"
                        name="q"
                        type="search" enterKeyHint="search" autoComplete="off"
                        defaultValue={q}
                        placeholder="Cari nomor, pasien, rumah sakit"
                        className="min-h-[48px] w-full min-w-0 rounded-control border border-line bg-surface px-3 text-base text-ink placeholder:text-muted sm:w-64"
                      />
                      <button
                        type="submit"
                        className="min-h-[48px] shrink-0 rounded-full bg-brand-tint px-5 text-base font-bold text-brand-strong hover:bg-brand-soft"
                      >
                        Cari
                      </button>
                    </form>
                  </div>

                  {visibleOrders.length === 0 ? (
                    <div className="mt-4">
                      <EmptyState
                        title="Tidak ada pesanan yang cocok"
                        description={`Tidak ada pesanan dengan kata "${q}". Periksa ejaannya atau tampilkan semua pesanan.`}
                        action={
                          <ButtonLink href="/user/dashboard" variant="secondary">
                            Tampilkan Semua Pesanan
                          </ButtonLink>
                        }
                      />
                    </div>
                  ) : (
                    <ul className="mt-4 flex flex-col gap-3">
                      {visibleOrders.map((order) => (
                        <li key={order.id} className="min-w-0 rounded-tile border border-line bg-surface px-5 py-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <p className="min-w-0 text-base font-extrabold break-words text-ink">
                              #{order.order_number} · {order.patient_name || "Pasien"}
                              {order.patient_age ? `, ${order.patient_age} tahun` : ""}
                            </p>
                            <OrderStatusBadge status={displayStatus(order)} />
                          </div>
                          <p className="mt-1 text-base text-muted">
                            {first(order.hospitals)?.name || "Rumah sakit belum tercatat"}
                            {order.start_datetime
                              ? ` · ${formatTanggalJamWib(order.start_datetime)}`
                              : ""}
                            {order.total_amount ? ` · ${formatRupiah(order.total_amount)}` : ""}
                          </p>
                          <p className="mt-3">
                            <ButtonLink
                              href={`/user/orders/${order.order_number}`}
                              variant="secondary"
                              className="w-full sm:w-auto"
                            >
                              Lihat Detail Pesanan
                            </ButtonLink>
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      </main>
      <div className="bg-brand-deep">
        <Footer />
      </div>
    </>
  );
}
