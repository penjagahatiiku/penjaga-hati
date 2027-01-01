import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import { createAdminClient } from "@/utils/supabase/admin";
import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, ErrorState, Notice } from "@/components/ui/States";
import { OrderStatusBadge, SegmentStatusBadge } from "@/components/ui/StatusBadge";
import { AvailabilityCard, OfferActions, OfferCountdown } from "@/components/mitra/MitraWidgets";
import { HakSegmenRincian, rincianHakSegmen } from "@/components/mitra/HakSegmenRincian";
import { formatHariIniWib, formatRupiah, formatTanggalJamWib } from "@/lib/format";
import { distanceKmBetween, formatDistanceKm } from "@/utils/geo/distance";
import { deriveSegmentDisplayStatus } from "@penjaga-hati/utils";

/**
 * Beranda mitra (PR-30, Bagian 6.3). Urutan isi persis rencana:
 * status ketersediaan, GPS dan umur titik, tawaran masuk dengan
 * hitung mundur, tugas berjalan atau berikutnya, pendapatan hari
 * ini dan saldo dari ledger, tanggal hari ini zona WIB.
 * Angka uang dari hak segmen dan ledger, bukan harga paket.
 */

type SegmentRow = {
  id: string;
  order_id: string;
  segment_index: number;
  status: string;
  starts_at: string;
  ends_at: string;
  mitra_earning: number | null;
  customer_price_share: number | null;
  offer_expires_at: string | null;
};

type OrderRow = {
  id: string;
  order_number: string | null;
  patient_name: string | null;
  patient_age: number | null;
  patient_condition: string | null;
  status: string;
  hospitals: { name: string | null; latitude: number | null; longitude: number | null } | { name: string | null; latitude: number | null; longitude: number | null }[] | null;
};

function first<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** Awal hari ini zona Asia/Jakarta sebagai ISO UTC. */
function awalHariWib(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return new Date(`${parts}T00:00:00+07:00`).toISOString();
}

export default async function MitraDashboardPage() {
  const supabase = await createClient();
  const admin = createAdminClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) redirect("/auth/login");

  const { data: mitra, error: mitraError } = await admin
    .from("mitras")
    .select(
      "id, is_available, is_verified, balance, average_rating, latitude, longitude, location_updated_at, location_accuracy_meters, bank_name, bank_account_number, bank_account_name, users!mitras_user_id_fkey (full_name)",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (mitraError) {
    return (
      <ErrorState
        title="Data mitra gagal dimuat"
        description="Beranda mitra tidak dapat diambil dari server saat ini. Muat ulang halaman, atau hubungi admin bila ada tugas berjalan."
        action={<ButtonLink href="/mitra/dashboard" variant="secondary">Muat Ulang</ButtonLink>}
      />
    );
  }
  if (!mitra) {
    return (
      <EmptyState
        title="Profil mitra tidak ditemukan"
        description="Akun ini belum terhubung ke data mitra Penjaga Hati. Hubungi admin untuk memeriksa pendaftaran Anda."
        action={<ButtonLink href="/" variant="secondary">Kembali ke Beranda</ButtonLink>}
      />
    );
  }

  const mitraUser = first(mitra.users as { full_name: string | null } | { full_name: string | null }[] | null);
  const firstName = mitraUser?.full_name?.split(" ")[0] ?? "Mitra";
  const now = new Date();

  const [
    { data: segmentData, error: segmentError },
    { data: ledgerToday, error: ledgerError },
  ] = await Promise.all([
    admin
      .from("order_segments")
      .select("id, order_id, segment_index, status, starts_at, ends_at, mitra_earning, customer_price_share, offer_expires_at")
      .eq("mitra_id", mitra.id)
      .in("status", ["ditawarkan", "diterima", "berangkat", "tiba", "berlangsung", "serah_terima"])
      .order("starts_at", { ascending: true }),
    admin
      .from("mitra_ledger")
      .select("amount, entry_type")
      .eq("mitra_id", mitra.id)
      .eq("entry_type", "earning")
      .gte("created_at", awalHariWib(now)),
  ]);

  if (segmentError || ledgerError) {
    return (
      <ErrorState
        title="Tawaran dan pendapatan gagal dimuat"
        description="Data tugas atau ledger tidak dapat diambil dari server saat ini, jadi angka tidak ditampilkan sebagai kosong. Muat ulang halaman, atau hubungi admin bila ada tugas berjalan."
        action={<ButtonLink href="/mitra/dashboard" variant="secondary">Muat Ulang</ButtonLink>}
      />
    );
  }
  const segments = (segmentData ?? []) as SegmentRow[];
  const orderIds = [...new Set(segments.map((seg) => seg.order_id))];
  const { data: orderData, error: orderError } = orderIds.length
    ? await admin
        .from("orders")
        .select("id, order_number, patient_name, patient_age, patient_condition, status, hospitals:hospital_id (name, latitude, longitude)")
        .in("id", orderIds)
    : { data: [] as OrderRow[], error: null };
  if (orderError) {
    return (
      <ErrorState
        title="Detail tugas gagal dimuat"
        description="Pesanan untuk tawaran dan tugas Anda tidak dapat diambil dari server saat ini. Muat ulang halaman."
        action={<ButtonLink href="/mitra/dashboard" variant="secondary">Muat Ulang</ButtonLink>}
      />
    );
  }
  const orders = new Map(((orderData ?? []) as OrderRow[]).map((order) => [order.id, order]));

  const shownStatus = (seg: SegmentRow) =>
    deriveSegmentDisplayStatus({
      segmentStatus: seg.status,
      orderStatus: orders.get(seg.order_id)?.status,
      startsAt: seg.starts_at,
      now,
    });
  const offers = segments.filter((seg) => shownStatus(seg) === "ditawarkan" && orders.get(seg.order_id)?.status === "waiting_mitra");
  const running = segments.filter((seg) =>
    ["berangkat", "tiba", "berlangsung", "serah_terima", "diterima"].includes(shownStatus(seg)),
  );
  const upcoming = segments.filter((seg) => shownStatus(seg) === "berikutnya");
  const focusSegment = running[0] ?? upcoming[0] ?? null;
  const pendapatanHariIni = (ledgerToday ?? []).reduce((sum, row) => sum + Number(row.amount ?? 0), 0);
  const hasBank = Boolean(mitra.bank_name?.trim() && mitra.bank_account_number?.trim() && mitra.bank_account_name?.trim());

  function segmentCard(seg: SegmentRow, withActions: boolean) {
    const order = orders.get(seg.order_id);
    const hospital = first(order?.hospitals);
    const jarak = formatDistanceKm(
      distanceKmBetween(
        { latitude: mitra!.latitude, longitude: mitra!.longitude },
        { latitude: hospital?.latitude, longitude: hospital?.longitude },
      ),
    );
    return (
      <article key={seg.id} className="rounded-hero border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-extrabold text-ink">
            {hospital?.name ?? "Rumah sakit belum tercatat"} · Shift {seg.segment_index}
          </h3>
          <SegmentStatusBadge status={shownStatus(seg)} />
          {order ? <OrderStatusBadge status={order.status} /> : null}
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-3 text-base text-muted sm:grid-cols-2">
          <div className="rounded-tile bg-brand-tint p-4">
            <dt className="text-sm font-bold text-brand-strong">Jadwal shift</dt>
            <dd className="mt-1 text-lg font-extrabold leading-snug text-ink">{formatTanggalJamWib(seg.starts_at)} sampai {formatTanggalJamWib(seg.ends_at)}</dd>
          </div>
          <div className="rounded-tile border border-line bg-surface p-4">
            <dt className="text-sm font-bold text-ink">Hak Anda segmen ini</dt>
            <dd className="mt-1">
              <HakSegmenRincian customerPriceShare={seg.customer_price_share} mitraEarning={seg.mitra_earning} showTiming />
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-ink">Pasien</dt>
            <dd>
              {order?.patient_name ?? "Nama pasien belum tercatat"}
              {order?.patient_age ? `, ${order.patient_age} tahun` : ""}
              {order?.patient_condition ? `. Kebutuhan: ${order.patient_condition}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-ink">Jarak garis lurus</dt>
            <dd>{jarak ? `${jarak} dari titik GPS terakhir Anda` : "Belum bisa dihitung, titik GPS atau koordinat rumah sakit belum ada"}</dd>
          </div>
        </dl>
        {withActions ? (
          <div className="mt-3">
            <p className="text-base"><OfferCountdown expiresAt={seg.offer_expires_at} /></p>
            <p className="mt-1 text-sm text-muted">Menolak tawaran tidak dikenai catatan pelanggaran. Lewat batas tanpa respons dicatat sistem.</p>
            {!rincianHakSegmen(seg.customer_price_share, seg.mitra_earning) ? (
              <p className="mt-1 text-sm font-semibold text-warning">
                Terima dinonaktifkan sampai hak segmen tercatat dan tampil. Hubungi admin bila ini berlanjut.
              </p>
            ) : null}
            <OfferActions
              orderId={seg.order_id}
              mitraId={mitra!.id}
              acceptDisabled={
                !rincianHakSegmen(seg.customer_price_share, seg.mitra_earning) ||
                (seg.offer_expires_at != null && new Date(seg.offer_expires_at).getTime() <= now.getTime())
              }
            />
          </div>
        ) : (
          <div className="mt-4">
            <ButtonLink href={`/mitra/pesanan/${seg.order_id}`}>Buka Tugas</ButtonLink>
          </div>
        )}
      </article>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-[1.25] text-ink">Halo, {firstName}</h1>
        <p className="mt-1 text-base text-muted">
          {formatHariIniWib(now)} (WIB).{" "}
          {Number(mitra.average_rating ?? 0) > 0
            ? `Ulasan Anda ${Number(mitra.average_rating).toFixed(1)} dari ulasan nyata keluarga.`
            : "Belum ada ulasan dari keluarga."}
        </p>
      </div>

      <AvailabilityCard
        mitraId={mitra.id}
        isAvailable={Boolean(mitra.is_available)}
        isVerified={Boolean(mitra.is_verified)}
        hasBankDetails={hasBank}
        locationUpdatedAt={mitra.location_updated_at}
        accuracyMeters={mitra.location_accuracy_meters}
      />

      <section aria-label="Tawaran masuk" className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">Tawaran Masuk</h2>
        {offers.length === 0 ? (
          <EmptyState
            title="Belum ada tawaran"
            description="Belum ada tawaran. Pastikan status Anda Tersedia dan jadwal Anda terisi."
            action={<ButtonLink href="/mitra/jadwal" variant="secondary">Periksa Jadwal Saya</ButtonLink>}
          />
        ) : (
          offers.map((seg) => segmentCard(seg, true))
        )}
      </section>

      <section aria-label="Tugas berjalan atau berikutnya" className="flex flex-col gap-3">
        <h2 className="text-lg font-bold text-ink">{running.length ? "Tugas Berjalan" : "Tugas Berikutnya"}</h2>
        {focusSegment ? (
          segmentCard(focusSegment, false)
        ) : (
          <EmptyState
            title="Belum ada tugas berjalan atau berikutnya"
            description="Tugas yang Anda terima akan tampil di sini dengan langkah berikutnya."
            action={<ButtonLink href="/mitra/pesanan" variant="secondary">Lihat Tawaran dan Tugas</ButtonLink>}
          />
        )}
        {upcoming.length > 1 || running.length > 1 ? (
          <p className="text-base text-muted">
            Ada {running.length + upcoming.length} shift aktif atau mendatang.{" "}
            <Link href="/mitra/pesanan" className="min-h-[44px] inline-flex items-center font-semibold text-brand-strong underline">Lihat semua tugas</Link>
          </p>
        ) : null}
      </section>

      <section aria-label="Pendapatan dan saldo" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Pendapatan dan Saldo</h2>
        <dl className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm font-semibold text-muted">Pendapatan hari ini, dari ledger segmen selesai</dt>
            <dd className="mt-1 text-2xl font-bold text-ink">{formatRupiah(pendapatanHariIni)}</dd>
          </div>
          <div>
            <dt className="text-sm font-semibold text-muted">Saldo bisa ditarik, dari ledger saldo mitra</dt>
            <dd className="mt-1 text-2xl font-bold text-brand-strong">
              {mitra.balance == null ? "Saldo belum tercatat" : formatRupiah(mitra.balance)}
            </dd>
          </div>
        </dl>
        <p className="mt-3 text-base text-muted">
          Hak Anda 85% dari harga tiap segmen, platform 15%. Rincian persis per segmen tampil di kartu
          tawaran dan tugas dari snapshot saat pesanan dibuat.
        </p>
        <div className="mt-4">
          <ButtonLink href="/mitra/pendapatan" variant="secondary">Lihat Pendapatan dan Tarik Saldo</ButtonLink>
        </div>
      </section>

      {!mitra.is_verified ? (
        <Notice tone="warning">
          Akun Anda menunggu verifikasi dokumen. Status per dokumen dan alasan penolakan tampil di Profil Saya.
        </Notice>
      ) : null}
    </div>
  );
}
