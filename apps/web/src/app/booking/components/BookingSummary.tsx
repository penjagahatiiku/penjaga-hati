import { formatRupiah, formatTanggalJamWib } from "@/lib/format";
import { packageDurationLabel, packageShiftLabel } from "@/lib/packages";
import type { BookingHospital, BookingPackage } from "./booking-props";

interface BookingSummaryProps {
  formData: {
    patientName: string;
    hospitalId: string;
    packageId: string;
    startDate: string;
    startTime: string;
  };
  hospitals: BookingHospital[];
  packages: BookingPackage[];
  getPackagePrice: () => number;
}

/** Ringkasan samping booking (PR-29), angka tabular dan terbaca 360px. */
export default function BookingSummary({
  formData,
  hospitals,
  packages,
  getPackagePrice,
}: BookingSummaryProps) {
  const hospital = hospitals.find((h) => h.id === formData.hospitalId);
  const pkg = packages.find((p) => p.id === formData.packageId);
  const startIso =
    formData.startDate && formData.startTime
      ? new Date(`${formData.startDate}T${formData.startTime}:00+07:00`).toISOString()
      : null;

  const rows: [string, string][] = [
    ["Pasien", formData.patientName || "Belum diisi"],
    ["Rumah sakit", hospital?.name || "Belum dipilih"],
    ["Mulai", startIso ? formatTanggalJamWib(startIso) : "Belum dipilih"],
    ["Paket", pkg ? `Paket ${packageDurationLabel(pkg)}` : "Belum dipilih"],
  ];

  return (
    <aside aria-label="Ringkasan pesanan" className="w-full shrink-0 lg:w-80">
      <div className="rounded-card border border-line bg-surface px-5 py-5 lg:sticky lg:top-24">
        <h2 className="text-lg font-bold text-ink">Ringkasan Pesanan</h2>
        <dl className="mt-2 divide-y divide-line">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap justify-between gap-2 py-2">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="text-right text-sm font-semibold text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        {pkg ? <p className="mt-3 text-sm leading-relaxed text-muted">{packageShiftLabel(pkg)}</p> : null}
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-3">
          <span className="text-base font-bold text-ink">Total</span>
          <span className="text-xl font-bold text-brand-strong">
            {pkg ? formatRupiah(getPackagePrice()) : "Pilih paket dulu"}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Mitra ditugaskan sesudah pembayaran terverifikasi.
        </p>
      </div>
    </aside>
  );
}
