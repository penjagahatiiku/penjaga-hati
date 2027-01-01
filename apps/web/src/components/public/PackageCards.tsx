import { ButtonLink } from "@/components/ui/Button";
import { EmptyState, Notice } from "@/components/ui/States";
import { waAdminHref } from "@/config/whatsapp";
import {
  packageBookingHref,
  packageDurationLabel,
  packageOrderLabel,
  packagePriceLabel,
  packageShiftLabel,
  sortPackages,
  type PublicPackage,
} from "@/lib/packages";

/**
 * Kartu paket Arah B Segar Superapp: harga sangat besar dari data,
 * segmen shift tampil sebagai chip berurutan (mis. 8 jam lalu 4 jam)
 * di atas kalimat pola shift, tombol pesan paket itu dengan pilihan
 * terbawa ke booking. Bila data gagal dimuat, tampil keadaan error
 * manusiawi, bukan harga karangan atau TBA.
 */

/** Chip segmen dari pola data apa adanya: "8+4" jadi ["8 jam","4 jam"]. */
function segmentChips(pkg: PublicPackage): string[] {
  const pattern = (pkg.shift_pattern ?? "").trim();
  if (pattern.includes("x")) {
    const [perDay, days] = pattern.split("x").map((part) => Number(part.trim()));
    if (days > 0 && perDay > 0) return [`${perDay} jam per hari`, `${days} hari`];
    return [];
  }
  const segments = pattern
    .split("+")
    .map((part) => Number(part.trim()))
    .filter((n) => n > 0);
  if (segments.length > 0) return segments.map((hours) => `${hours} jam`);
  const hours = Number(pkg.duration_hours ?? 0);
  return hours > 0 ? [`${hours} jam`] : [];
}

export default function PackageCards({
  packages,
  loadFailed = false,
}: {
  packages: PublicPackage[];
  loadFailed?: boolean;
}) {
  if (loadFailed || packages.length === 0) {
    return (
      <EmptyState
        title="Harga paket belum dapat dimuat"
        description="Daftar paket sedang tidak dapat diambil dari server. Coba muat ulang halaman ini, atau tanyakan harga paket yang Anda butuhkan ke admin."
        action={
          <ButtonLink
            href={waAdminHref("Halo Admin Penjaga Hati, saya ingin bertanya harga paket pendamping pasien.")}
            external
          >
            Hubungi Admin
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-[repeat(2,minmax(0,1fr))] lg:grid-cols-[repeat(3,minmax(0,1fr))]">
      {sortPackages(packages).map((pkg) => (
        <article
          key={pkg.id}
          className="flex min-w-0 flex-col rounded-card border border-line bg-surface px-5 py-5"
        >
          <h3 className="text-xl font-extrabold text-ink">Paket {packageDurationLabel(pkg)}</h3>
          <p className="mt-3 text-[36px] leading-none font-extrabold break-words text-brand-strong">
            {packagePriceLabel(pkg)}
          </p>
          <p className="mt-2 text-base font-semibold text-muted">
            Harga total paket, tampil utuh sebelum Anda membayar.
          </p>
          {segmentChips(pkg).length > 0 ? (
            <ol aria-label="Segmen shift" className="mt-4 flex flex-wrap items-center gap-1.5">
              {segmentChips(pkg).map((chip, index) => (
                <li key={`${chip}-${index}`} className="flex items-center gap-1.5">
                  {index > 0 ? (
                    <span aria-hidden="true" className="text-base font-extrabold text-muted">
                      →
                    </span>
                  ) : null}
                  <span className="inline-flex min-h-[36px] items-center rounded-full bg-brand-soft px-3 text-base font-extrabold text-brand-strong">
                    {chip}
                  </span>
                </li>
              ))}
            </ol>
          ) : null}
          <p className="mt-3 flex-1 text-base leading-relaxed text-ink">{packageShiftLabel(pkg)}</p>
          <ul className="mt-3 flex flex-col gap-1 text-base leading-relaxed text-muted">
            <li>Termasuk: pendampingan nonmedis, serah terima shift, status pesanan yang dapat dipantau.</li>
            <li>Tidak termasuk: tindakan medis, obat, dan biaya rumah sakit.</li>
          </ul>
          <ButtonLink href={packageBookingHref(pkg)} className="mt-5 w-full">
            {packageOrderLabel(pkg)}
          </ButtonLink>
        </article>
      ))}
    </div>
  );
}

export function PaymentNote() {
  return (
    <Notice>
      Pembayaran dilakukan pada langkah terakhir pemesanan. Metode pembayaran yang tersedia dan
      biayanya bila ada tampil pada ringkasan sebelum Anda membayar, dan total tidak berubah
      sesudah bukti pembayaran diunggah. Ketentuan pengembalian dana ada pada{" "}
      <a href="/refund" className="font-semibold text-brand-strong underline">
        Kebijakan Refund
      </a>
      .
    </Notice>
  );
}
