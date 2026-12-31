import React, { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { EmptyState, Notice } from "@/components/ui/States";
import { Timeline } from "@/components/ui/Timeline";
import { waAdminHref } from "@/config/whatsapp";
import { formatTanggalJamWib } from "@/lib/format";
import {
  packageDurationLabel,
  packagePriceLabel,
  packageShiftLabel,
  segmentPreview,
  sortPackages,
} from "@/lib/packages";
import type { BookingMitra, BookingPackage } from "./booking-props";

interface SchedulePackageStepProps {
  formData: {
    mitraGender: string;
    mitraSelectionMode: "otomatis" | "manual";
    mitraId: string;
    startDate: string;
    startTime: string;
    packageId: string;
  };
  handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  packages: BookingPackage[];
  mitras: BookingMitra[];
  handlePrev: () => void;
  handleNext: () => void;
}

/**
 * Booking langkah 2 (PR-29, Bagian 6.2): tanggal dan jam mulai,
 * pilihan paket kartu harga dan pola shift (pilihan dari beranda
 * atau halaman paket sudah terpilih), pilihan mitra otomatis/manual,
 * preferensi jenis kelamin mitra opsional (mode otomatis), ringkasan
 * segmen shift. Manual = mitra pilihan untuk shift pertama bila
 * pembayaran terverifikasi; shift berikutnya dispatch otomatis/admin.
 */
export default function SchedulePackageStep({
  formData,
  handleChange,
  packages,
  mitras,
  handlePrev,
  handleNext,
}: SchedulePackageStepProps) {
  const [showErrors, setShowErrors] = useState(false);
  const selectedPackage = packages.find((pkg) => pkg.id === formData.packageId);
  const startMs =
    formData.startDate && formData.startTime
      ? new Date(`${formData.startDate}T${formData.startTime}:00+07:00`).getTime()
      : NaN;
  const errors = {
    startDate: !formData.startDate ? "Pilih tanggal mulai pendampingan." : "",
    startTime: !formData.startTime
      ? "Pilih jam mulai pendampingan."
      : !Number.isNaN(startMs) && startMs < Date.now()
        ? "Jadwal mulai sudah lewat. Pilih tanggal dan jam yang akan datang."
        : "",
    packageId: !formData.packageId ? "Pilih satu paket pendampingan." : "",
    mitraId:
      formData.mitraSelectionMode === "manual" && !formData.mitraId
        ? mitras.length === 0
          ? "Belum ada mitra terverifikasi yang tersedia untuk dipilih. Gunakan pilihan otomatis, atau hubungi admin."
          : "Pilih satu mitra, atau gunakan pilihan otomatis."
        : "",
  };
  const hasError = Object.values(errors).some(Boolean);
  const segments = selectedPackage
    ? segmentPreview(selectedPackage, formData.startDate, formData.startTime)
    : [];

  function onNext() {
    if (hasError) {
      setShowErrors(true);
      return;
    }
    handleNext();
  }

  if (packages.length === 0) {
    return (
      <EmptyState
        title="Paket belum tersedia"
        description="Belum ada paket aktif yang dapat dipilih, atau data gagal dimuat. Hubungi admin agar pemesanan Anda dibantu."
        action={
          <ButtonLink
            href={waAdminHref("Halo Admin Penjaga Hati, saya ingin memesan pendamping tetapi daftar paket belum tampil.")}
            external
          >
            Hubungi Admin
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold text-ink">Jadwal dan Paket</h1>
      <p className="mt-2 text-base leading-relaxed text-muted">
        Pilih kapan pendampingan mulai dan paket yang keluarga butuhkan. Semua jam dalam WIB.
      </p>

      {showErrors && hasError ? (
        <div className="mt-5">
          <Notice tone="danger">
            Ada isian yang belum lengkap. Periksa pesan di bawah tiap isian, lalu lanjut lagi.
          </Notice>
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
        <TextField
          id="startDate"
          name="startDate"
          label="Tanggal mulai"
          required
          type="date"
          value={formData.startDate}
          onChange={handleChange}
          error={showErrors ? errors.startDate || undefined : undefined}
        />
        <TextField
          id="startTime"
          name="startTime"
          label="Jam mulai (WIB)"
          help="Jam layanan yang dapat dilayani diumumkan sesudah keputusan pemilik. Bila jadwal Anda di luar jam layanan, admin menghubungi Anda untuk jam terdekat."
          required
          type="time"
          value={formData.startTime}
          onChange={handleChange}
          error={showErrors ? errors.startTime || undefined : undefined}
        />
      </div>

      <fieldset className="mt-8">
        <legend className="text-base font-bold text-ink">
          Pilihan paket <span className="text-danger">(wajib)</span>
        </legend>
        {showErrors && errors.packageId ? (
          <p role="alert" className="mt-1 text-sm font-medium text-danger">
            {errors.packageId}
          </p>
        ) : null}
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          {sortPackages(packages).map((pkg) => {
            const selected = formData.packageId === pkg.id;
            return (
              <label
                key={pkg.id}
                className={`flex min-h-[44px] cursor-pointer gap-3 rounded-card border px-4 py-4 ${
                  selected ? "border-2 border-brand bg-brand-soft" : "border-line bg-surface hover:bg-brand-soft"
                }`}
              >
                <input
                  type="radio"
                  name="packageId"
                  value={pkg.id}
                  checked={selected}
                  onChange={handleChange}
                  className="mt-1 h-5 w-5 shrink-0 accent-[#0e6b5c]"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-lg font-bold text-ink">
                      Paket {packageDurationLabel(pkg)}
                      {selected ? <span className="ml-2 text-brand-strong">Terpilih ✓</span> : null}
                    </span>
                    <span className="text-lg font-bold text-brand-strong">{packagePriceLabel(pkg)}</span>
                  </span>
                  <span className="mt-1 block text-base leading-relaxed text-muted">
                    {packageShiftLabel(pkg)}
                  </span>
                  {pkg.description ? (
                    <span className="mt-1 block text-sm leading-relaxed text-muted">{pkg.description}</span>
                  ) : null}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="mt-8">
        <legend className="text-base font-bold text-ink">Pilihan mitra</legend>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <label
            className={`flex min-h-[44px] cursor-pointer gap-3 rounded-card border px-4 py-4 ${
              formData.mitraSelectionMode === "otomatis"
                ? "border-2 border-brand bg-brand-soft"
                : "border-line bg-surface hover:bg-brand-soft"
            }`}
          >
            <input
              type="radio"
              name="mitraSelectionMode"
              value="otomatis"
              checked={formData.mitraSelectionMode === "otomatis"}
              onChange={handleChange}
              className="mt-1 h-5 w-5 shrink-0 accent-[#0e6b5c]"
            />
            <span>
              <span className="block text-base font-bold text-ink">Otomatis</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">
                Sistem menugaskan mitra per shift sesudah pembayaran terverifikasi. Bila tidak
                ada kandidat, admin yang memilih dan menghubungi Anda.
              </span>
            </span>
          </label>
          <label
            className={`flex min-h-[44px] cursor-pointer gap-3 rounded-card border px-4 py-4 ${
              formData.mitraSelectionMode === "manual"
                ? "border-2 border-brand bg-brand-soft"
                : "border-line bg-surface hover:bg-brand-soft"
            }`}
          >
            <input
              type="radio"
              name="mitraSelectionMode"
              value="manual"
              checked={formData.mitraSelectionMode === "manual"}
              onChange={handleChange}
              className="mt-1 h-5 w-5 shrink-0 accent-[#0e6b5c]"
            />
            <span>
              <span className="block text-base font-bold text-ink">Pilih sendiri</span>
              <span className="mt-1 block text-sm leading-relaxed text-muted">
                Mitra pilihan Anda untuk shift pertama bila pembayaran terverifikasi. Shift
                berikutnya ditugaskan otomatis atau oleh admin. Bila mitra pilihan berhalangan,
                admin menghubungi Anda.
              </span>
            </span>
          </label>
        </div>

        {formData.mitraSelectionMode === "manual" ? (
          <div className="mt-4">
            {showErrors && errors.mitraId ? (
              <p role="alert" className="mb-2 text-sm font-medium text-danger">
                {errors.mitraId}
              </p>
            ) : null}
            {mitras.length === 0 ? (
              <Notice>
                Belum ada mitra terverifikasi yang tersedia untuk dipilih saat ini. Gunakan
                pilihan otomatis, atau hubungi admin agar dibantu.
              </Notice>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {mitras.map((mitra) => {
                  const selected = formData.mitraId === mitra.id;
                  const rating =
                    mitra.average_rating === null || mitra.average_rating === undefined
                      ? null
                      : Number(mitra.average_rating);
                  return (
                    <label
                      key={mitra.id}
                      className={`flex min-h-[44px] cursor-pointer gap-3 rounded-card border px-4 py-4 ${
                        selected
                          ? "border-2 border-brand bg-brand-soft"
                          : "border-line bg-surface hover:bg-brand-soft"
                      }`}
                    >
                      <input
                        type="radio"
                        name="mitraId"
                        value={mitra.id}
                        checked={selected}
                        onChange={handleChange}
                        className="mt-1 h-5 w-5 shrink-0 accent-[#0e6b5c]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-bold text-ink">
                          {mitra.full_name || "Mitra Pendamping"}
                          {selected ? <span className="ml-2 text-brand-strong">Terpilih ✓</span> : null}
                        </span>
                        <span className="mt-1 block text-sm leading-relaxed text-muted">
                          {[
                            mitra.gender || null,
                            mitra.specializations?.length ? mitra.specializations.join(", ") : null,
                            mitra.experience ? `Pengalaman ${mitra.experience} tahun` : null,
                            mitra.total_orders_completed
                              ? `${mitra.total_orders_completed} pesanan selesai`
                              : null,
                            rating !== null && Number.isFinite(rating)
                              ? `Rating ${rating.toFixed(1)} dari ulasan keluarga`
                              : "Belum ada ulasan",
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                        {mitra.bio ? (
                          <span className="mt-1 block text-sm leading-relaxed text-muted">
                            {mitra.bio}
                          </span>
                        ) : null}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        ) : null}
      </fieldset>

      {formData.mitraSelectionMode === "otomatis" ? (
      <fieldset className="mt-8">
        <legend className="text-base font-bold text-ink">
          Preferensi jenis kelamin mitra (opsional)
        </legend>
        <p className="mt-1 text-sm text-muted">
          Preferensi diteruskan ke admin dan sistem penugasan.
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { value: "", label: "Tidak ada preferensi" },
            { value: "Laki-laki", label: "Laki-laki" },
            { value: "Perempuan", label: "Perempuan" },
          ].map((option) => (
            <label
              key={option.label}
              className={`flex min-h-[48px] cursor-pointer items-center gap-3 rounded-control border px-4 text-base ${
                formData.mitraGender === option.value
                  ? "border-2 border-brand bg-brand-soft font-bold text-brand-strong"
                  : "border-line bg-surface text-ink"
              }`}
            >
              <input
                type="radio"
                name="mitraGender"
                value={option.value}
                checked={formData.mitraGender === option.value}
                onChange={handleChange}
                className="h-5 w-5 accent-[#0e6b5c]"
              />
              {option.label}
            </label>
          ))}
        </div>
      </fieldset>
      ) : null}

      {segments.length > 0 ? (
        <section aria-labelledby="segmen-judul" className="mt-8 rounded-card border border-line bg-page px-5 py-5">
          <h2 id="segmen-judul" className="text-lg font-bold text-ink">
            Segmen shift yang akan terjadi
          </h2>
          <div className="mt-4">
            <Timeline
              ariaLabel="Ringkasan segmen shift"
              steps={segments.map((segment) => ({
                id: String(segment.index),
                title: `Shift ${segment.index}`,
                state: "berikutnya" as const, // pratinjau: belum ada shift berjalan
                time: `${formatTanggalJamWib(segment.startsAt.toISOString())} sampai ${formatTanggalJamWib(segment.endsAt.toISOString())}`,
                description:
                  segment.index === 1 && formData.mitraSelectionMode === "manual"
                    ? "Mitra pilihan Anda untuk shift ini, berlaku bila pembayaran terverifikasi. Bila berhalangan, admin menghubungi Anda."
                    : "Mitra ditugaskan sesudah pembayaran terverifikasi.",
              }))}
            />
          </div>
        </section>
      ) : null}

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
        <Button variant="secondary" onClick={handlePrev}>
          Kembali
        </Button>
        <Button onClick={onNext} className="w-full sm:w-auto">
          Lanjut ke Ringkasan dan Pembayaran
        </Button>
      </div>
    </div>
  );
}
