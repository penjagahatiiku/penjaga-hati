import React, { useState } from "react";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { SelectField, TextAreaField, TextField } from "@/components/ui/Field";
import { EmptyState, Notice } from "@/components/ui/States";
import { waAdminHref } from "@/config/whatsapp";
import type { BookingHospital } from "./booking-props";

interface PatientDetailsStepProps {
  formData: {
    patientName: string;
    patientAge: string;
    patientGender: string;
    hospitalId: string;
    roomNumber: string;
    diagnosis: string;
    specialNotes: string;
  };
  handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  hospitals: BookingHospital[];
  handleNext: () => void;
}

/**
 * Booking langkah 1 (PR-29, Bagian 6.2): pasien dan rumah sakit,
 * label bantuan data sensitif persis rencana, tombol bawah
 * "Lanjut ke Jadwal dan Paket" dan sekunder "Kembali".
 */
export default function PatientDetailsStep({
  formData,
  handleChange,
  hospitals,
  handleNext,
}: PatientDetailsStepProps) {
  const [showErrors, setShowErrors] = useState(false);
  const age = Number(formData.patientAge);
  const errors = {
    patientName: formData.patientName.trim().length < 2 ? "Isi nama pasien, minimal 2 karakter." : "",
    patientAge:
      formData.patientAge === "" || Number.isNaN(age) || age < 0 || age > 120
        ? "Isi umur pasien dengan angka 0 sampai 120."
        : "",
    hospitalId: !formData.hospitalId ? "Pilih rumah sakit tempat pasien dirawat." : "",
    diagnosis:
      formData.diagnosis.trim().length < 3
        ? "Tulis kondisi umum pasien secara singkat, minimal 3 karakter."
        : "",
  };
  const hasError = Object.values(errors).some(Boolean);

  function onNext() {
    if (hasError) {
      setShowErrors(true);
      return;
    }
    handleNext();
  }

  if (hospitals.length === 0) {
    return (
      <EmptyState
        title="Daftar rumah sakit belum tersedia"
        description="Belum ada rumah sakit aktif yang dapat dipilih, atau data gagal dimuat. Hubungi admin agar pemesanan Anda dibantu."
        action={
          <ButtonLink
            href={waAdminHref("Halo Admin Penjaga Hati, saya ingin memesan pendamping tetapi daftar rumah sakit belum tampil.")}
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
      <h1 className="text-[28px] leading-tight font-extrabold text-ink">Pasien dan Rumah Sakit</h1>
      <p className="mt-1 text-base font-bold text-brand-strong">Langkah 1 dari 3</p>
      <p className="mt-2 text-base leading-relaxed text-muted">
        Isi data keluarga yang akan didampingi. Data ini hanya dibagikan kepada mitra yang
        ditugaskan dan admin yang menangani pesanan.
      </p>

      {showErrors && hasError ? (
        <div className="mt-5">
          <Notice tone="danger">
            Ada isian yang belum lengkap. Periksa pesan di bawah tiap isian, lalu lanjut lagi.
          </Notice>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col gap-5">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[repeat(2,minmax(0,1fr))]">
          <TextField
            id="patientName"
            name="patientName"
            label="Nama pasien"
            required
            value={formData.patientName}
            onChange={handleChange}
            autoComplete="off"
            placeholder="Nama lengkap pasien"
            error={showErrors ? errors.patientName || undefined : undefined}
          />
          <TextField
            id="patientAge"
            name="patientAge"
            label="Umur pasien (tahun)"
            required
            type="text" pattern="[0-9]*"
            min={0}
            max={120}
            inputMode="numeric"
            value={formData.patientAge}
            onChange={handleChange}
            placeholder="Contoh: 65"
            error={showErrors ? errors.patientAge || undefined : undefined}
          />
        </div>

        <fieldset>
          <legend className="mb-2 text-base font-bold text-ink">Jenis kelamin pasien</legend>
          <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3">
            {["Laki-laki", "Perempuan"].map((gender) => (
              <label
                key={gender}
                className={`flex min-h-[56px] min-w-0 cursor-pointer items-center gap-3 rounded-tile border px-4 text-base ${
                  formData.patientGender === gender
                    ? "border-2 border-brand bg-brand-soft font-extrabold text-brand-strong"
                    : "border-line bg-surface font-semibold text-ink hover:bg-brand-tint"
                }`}
              >
                <input
                  type="radio"
                  name="patientGender"
                  value={gender}
                  checked={formData.patientGender === gender}
                  onChange={handleChange}
                  className="h-6 w-6 shrink-0 accent-brand"
                />
                <span className="truncate">{gender}</span>
                {formData.patientGender === gender ? <span aria-hidden="true">✓</span> : null}
              </label>
            ))}
          </div>
        </fieldset>

        <SelectField
          id="hospitalId"
          name="hospitalId"
          label="Rumah sakit"
          required
          value={formData.hospitalId}
          onChange={handleChange}
          error={showErrors ? errors.hospitalId || undefined : undefined}
        >
          <option value="" disabled>
            Pilih rumah sakit
          </option>
          {hospitals.map((rs) => (
            <option key={rs.id} value={rs.id}>
              {rs.name}
              {rs.city ? ` (${rs.city})` : ""}
            </option>
          ))}
        </SelectField>

        <TextField
          id="roomNumber"
          name="roomNumber"
          label="Ruang atau bangsal (opsional)"
          value={formData.roomNumber}
          onChange={handleChange}
          placeholder="Contoh: Lantai 3, Kamar 302"
        />

        <TextField
          id="diagnosis"
          name="diagnosis"
          label="Kondisi umum pasien"
          help="Tulis kondisi umum saja. Jangan tulis nomor rekam medis atau data sensitif lain."
          required
          value={formData.diagnosis}
          onChange={handleChange}
          placeholder="Contoh: pemulihan pascaoperasi, perlu bantuan berpindah"
          error={showErrors ? errors.diagnosis || undefined : undefined}
        />

        <TextAreaField
          id="specialNotes"
          name="specialNotes"
          label="Catatan untuk mitra (opsional)"
          help="Contoh: ingatkan jadwal obat dari rumah sakit, pasien perlu bantuan ke kamar mandi."
          value={formData.specialNotes}
          onChange={handleChange}
          maxLength={500}
        />
      </div>

      <div className="mt-8 flex flex-col-reverse gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center justify-center rounded-full bg-brand-tint px-5 text-base font-bold text-brand-strong hover:bg-brand-soft"
        >
          Kembali
        </Link>
        <Button onClick={onNext} className="w-full sm:w-auto">
          Lanjut ke Jadwal dan Paket
        </Button>
      </div>
    </div>
  );
}
