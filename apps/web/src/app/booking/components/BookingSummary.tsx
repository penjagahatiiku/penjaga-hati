import { formatRupiah, formatTanggalJamWib } from "@/lib/format";
import { packageDurationLabel, packageShiftLabel } from "@/lib/packages";
import type { BookingHospital, BookingMitra, BookingPackage } from "./booking-props";

interface BookingSummaryProps {
  formData: {
    patientName: string;
    hospitalId: string;
    packageId: string;
    startDate: string;
    startTime: string;
    mitraSelectionMode: "otomatis" | "manual";
    mitraId: string;
  };
  hospitals: BookingHospital[];
  packages: BookingPackage[];
  mitras: BookingMitra[];
  getPackagePrice: () => number;
}

/** Ringkasan booking Arah B: menempel di desktop, bilah total
 * menempel di bawah layar mobile, angka tabular terbaca 360px. */
export default function BookingSummary({
  formData,
  hospitals,
  packages,
  mitras,
  getPackagePrice,
}: BookingSummaryProps) {
  const hospital = hospitals.find((h) => h.id === formData.hospitalId);
  const pkg = packages.find((p) => p.id === formData.packageId);
  const mitra = mitras.find((m) => m.id === formData.mitraId);
  const startIso =
    formData.startDate && formData.startTime
      ? new Date(`${formData.startDate}T${formData.startTime}:00+07:00`).toISOString()
      : null;

  const rows: [string, string][] = [
    ["Pasien", formData.patientName || "Belum diisi"],
    ["Rumah sakit", hospital?.name || "Belum dipilih"],
    ["Mulai", startIso ? formatTanggalJamWib(startIso) : "Belum dipilih"],
    ["Paket", pkg ? `Paket ${packageDurationLabel(pkg)}` : "Belum dipilih"],
    [
      "Mitra",
      formData.mitraSelectionMode === "manual"
        ? mitra?.full_name || "Belum dipilih"
        : "Otomatis per shift",
    ],
  ];

  return (
    <aside aria-label="Ringkasan pesanan" className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 w-full shrink-0 lg:static lg:w-80">
      <div className="rounded-card border-2 border-brand bg-surface px-4 py-3 lg:sticky lg:top-24 lg:px-5 lg:py-5">
        <h2 className="hidden text-lg font-extrabold text-ink lg:block">Ringkasan Pesanan</h2>
        <dl className="mt-2 hidden divide-y divide-line lg:block">
          {rows.map(([label, value]) => (
            <div key={label} className="flex flex-wrap justify-between gap-2 py-2">
              <dt className="text-base text-muted">{label}</dt>
              <dd className="min-w-0 text-right text-base font-bold break-words text-ink">{value}</dd>
            </div>
          ))}
        </dl>
        {pkg ? <p className="mt-3 hidden text-base leading-relaxed text-muted lg:block">{packageShiftLabel(pkg)}</p> : null}
        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-tile bg-brand-tint px-3 py-2 lg:mt-4 lg:py-3">
          <span className="text-base font-extrabold text-ink">Total</span>
          <span className="text-[24px] leading-tight font-extrabold text-brand-strong">
            {pkg ? formatRupiah(getPackagePrice()) : "Pilih paket dulu"}
          </span>
        </div>
        <p className="mt-2 hidden text-base leading-relaxed text-muted lg:block">
          {formData.mitraSelectionMode === "manual"
            ? "Mitra pilihan untuk shift pertama bila pembayaran terverifikasi; bila berhalangan, admin menghubungi Anda."
            : "Mitra ditugaskan sesudah pembayaran terverifikasi."}
        </p>
      </div>
    </aside>
  );
}
