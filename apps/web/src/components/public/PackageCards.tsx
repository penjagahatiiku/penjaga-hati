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
 * Kartu paket dan harga utuh dari data (PR-28, Bagian 6.1): durasi
 * besar, harga customer besar, pola shift satu kalimat, yang
 * termasuk, tombol pesan paket itu dengan pilihan terbawa ke
 * booking. Bila data gagal dimuat, tampil keadaan error manusiawi,
 * bukan harga karangan atau TBA.
 */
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
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {sortPackages(packages).map((pkg) => (
        <article
          key={pkg.id}
          className="flex flex-col rounded-card border border-line bg-surface px-5 py-5"
        >
          <h3 className="text-lg font-bold text-ink">Paket {packageDurationLabel(pkg)}</h3>
          <p className="mt-2 text-[28px] leading-tight font-bold text-brand-strong">
            {packagePriceLabel(pkg)}
          </p>
          <p className="mt-1 text-sm text-muted">Harga total paket, tampil utuh sebelum Anda membayar.</p>
          <p className="mt-3 flex-1 text-base leading-relaxed text-ink">{packageShiftLabel(pkg)}</p>
          <ul className="mt-3 flex flex-col gap-1 text-sm leading-relaxed text-muted">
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
