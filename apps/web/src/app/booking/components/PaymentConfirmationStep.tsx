import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";
import { Timeline } from "@/components/ui/Timeline";
import { formatRupiah, formatTanggalJamWib } from "@/lib/format";
import { packageDurationLabel, packageShiftLabel, segmentPreview } from "@/lib/packages";
import type { BookingHospital, BookingMitra, BookingPackage } from "./booking-props";

interface PaymentConfirmationStepProps {
  formData: {
    patientName: string;
    patientAge: string;
    patientGender: string;
    hospitalId: string;
    roomNumber: string;
    diagnosis: string;
    mitraGender: string;
    mitraSelectionMode: "otomatis" | "manual";
    mitraId: string;
    packageId: string;
    startDate: string;
    startTime: string;
    paymentProof: File | null;
    consentTerms: boolean;
    consentHealthData: boolean;
  };
  hospitals: BookingHospital[];
  packages: BookingPackage[];
  mitras: BookingMitra[];
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handleChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handlePrev: () => void;
  handleSubmit: () => Promise<void>;
  isSubmitting: boolean;
  submitError: string;
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 py-2">
      <dt className="text-base text-muted">{label}</dt>
      <dd className="min-w-0 text-right text-base font-bold break-words text-ink">{value}</dd>
    </div>
  );
}

/**
 * Booking langkah 3 (PR-29, Bagian 6.2): ringkasan pasien, RS,
 * jadwal, segmen, rincian harga baris per baris, metode pembayaran,
 * unggah bukti, persetujuan. Urutan uang jujur (audit UI 31 Des T1):
 * customer transfer dulu, lalu tombol "Kirim Bukti, Buat Pesanan"
 * membuat pesanan; nomor rekening dan berita transfer bisa disalin
 * agar admin dapat mencocokkan pengirim di antara nominal yang sama.
 */

const BANK_ACCOUNT_NUMBER = "8830192844";
const BANK_ACCOUNT_DISPLAY = "BCA 8830 1928 44";
const BANK_ACCOUNT_NAME = "PT Penjaga Hati Indonesia";
export default function PaymentConfirmationStep({
  formData,
  hospitals,
  packages,
  mitras,
  handleFileChange,
  handleChange,
  handlePrev,
  handleSubmit,
  isSubmitting,
  submitError,
}: PaymentConfirmationStepProps) {
  const selectedHospital = hospitals.find((h) => h.id === formData.hospitalId);
  const selectedPackage = packages.find((p) => p.id === formData.packageId);
  const selectedMitra = mitras.find((m) => m.id === formData.mitraId);
  const total = Number(selectedPackage?.customer_price ?? 0);
  const segments = selectedPackage
    ? segmentPreview(selectedPackage, formData.startDate, formData.startTime)
    : [];
  const startIso =
    formData.startDate && formData.startTime
      ? new Date(`${formData.startDate}T${formData.startTime}:00+07:00`).toISOString()
      : null;

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState("");
  const [copied, setCopied] = useState<"rekening" | "berita" | "gagal" | null>(null);
  const transferNote = `Penjaga Hati - ${formData.patientName.trim() || "nama pasien"}`;

  async function copyText(kind: "rekening" | "berita", text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(kind);
    } catch {
      setCopied("gagal");
    }
  }
  const isImage = formData.paymentProof?.type.startsWith("image/");

  useEffect(() => {
    if (formData.paymentProof && isImage) {
      const url = URL.createObjectURL(formData.paymentProof);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- pratinjau berkas lokal
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [formData.paymentProof, isImage]);

  function onFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const allowed = ["image/png", "image/jpeg", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setFileError("Berkas harus gambar PNG atau JPG, atau PDF. Pilih berkas lain.");
      event.target.value = "";
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError("Ukuran berkas melebihi 5 MB. Perkecil berkas lalu unggah lagi.");
      event.target.value = "";
      return;
    }
    setFileError("");
    handleFileChange(event);
  }

  const missing: string[] = [];
  if (formData.mitraSelectionMode === "manual" && !formData.mitraId)
    missing.push("pilih mitra di langkah sebelumnya, atau gunakan pilihan otomatis");
  if (!formData.paymentProof) missing.push("unggah bukti pembayaran");
  if (!formData.consentTerms) missing.push("centang persetujuan syarat dan privasi");
  if (!formData.consentHealthData) missing.push("centang persetujuan data kesehatan");
  const canSubmit = missing.length === 0 && !isSubmitting && total > 0;

  return (
    <div>
      <h1 className="text-[28px] leading-tight font-extrabold text-ink">Ringkasan dan Pembayaran</h1>
      <p className="mt-1 text-base font-bold text-brand-strong">Langkah 3 dari 3</p>
      <p className="mt-2 text-base leading-relaxed text-muted">
        Periksa ringkasan ini sebelum membayar. Total tidak berubah sesudah bukti pembayaran
        diunggah.
      </p>

      {submitError ? (
        <div className="mt-5">
          <Notice tone="danger">{submitError}</Notice>
        </div>
      ) : null}

      <section aria-labelledby="ringkasan-judul" className="mt-6 rounded-card bg-brand-tint px-5 py-5">
        <h2 id="ringkasan-judul" className="text-xl font-extrabold text-ink">
          Ringkasan pesanan
        </h2>
        <dl className="mt-2 divide-y divide-line">
          <SummaryRow
            label="Pasien"
            value={`${formData.patientName || "-"}, ${formData.patientAge || "-"} tahun${formData.patientGender ? `, ${formData.patientGender}` : ""}`}
          />
          <SummaryRow
            label="Rumah sakit"
            value={`${selectedHospital?.name || "-"}${formData.roomNumber ? `, ${formData.roomNumber}` : ""}`}
          />
          <SummaryRow label="Kondisi umum" value={formData.diagnosis || "-"} />
          <SummaryRow label="Mulai" value={startIso ? formatTanggalJamWib(startIso) : "-"} />
          <SummaryRow
            label="Paket"
            value={selectedPackage ? `Paket ${packageDurationLabel(selectedPackage)}` : "-"}
          />
          <SummaryRow
            label="Pilihan mitra"
            value={
              formData.mitraSelectionMode === "manual"
                ? `Pilih sendiri: ${selectedMitra?.full_name || "belum dipilih"} (shift pertama)`
                : "Otomatis per shift"
            }
          />
          {formData.mitraSelectionMode === "otomatis" && formData.mitraGender ? (
            <SummaryRow label="Preferensi mitra" value={formData.mitraGender} />
          ) : null}
        </dl>
        {selectedPackage ? (
          <p className="mt-3 text-base leading-relaxed text-muted">{packageShiftLabel(selectedPackage)}</p>
        ) : null}
        {segments.length > 0 ? (
          <div className="mt-4">
            <Timeline
              ariaLabel="Segmen shift pesanan"
              steps={segments.map((segment) => ({
                id: String(segment.index),
                title: `Shift ${segment.index}`,
                state: "berikutnya" as const, // pratinjau: belum ada shift berjalan
                time: `${formatTanggalJamWib(segment.startsAt.toISOString())} sampai ${formatTanggalJamWib(segment.endsAt.toISOString())}`,
              }))}
            />
          </div>
        ) : null}
        <p className="mt-4 text-base leading-relaxed text-ink">
          {formData.mitraSelectionMode === "manual"
            ? `Mitra pilihan Anda${selectedMitra?.full_name ? ` (${selectedMitra.full_name})` : ""} untuk shift pertama bila pembayaran terverifikasi; shift berikutnya ditugaskan otomatis atau oleh admin. Bila mitra pilihan berhalangan, admin menghubungi Anda.`
            : "Mitra ditugaskan sesudah pembayaran terverifikasi. Anda bisa melihat nama mitra dan statusnya di detail pesanan."}
        </p>
      </section>

      <section aria-labelledby="rincian-judul" className="mt-6 rounded-card border border-line bg-surface px-5 py-5">
        <h2 id="rincian-judul" className="text-xl font-extrabold text-ink">
          Rincian harga
        </h2>
        <dl className="mt-2">
          <div className="flex flex-wrap justify-between gap-2 py-2">
            <dt className="text-base text-muted">
              Harga paket {selectedPackage ? packageDurationLabel(selectedPackage) : ""}
            </dt>
            <dd className="text-base font-semibold text-ink">{formatRupiah(total)}</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 py-2">
            <dt className="text-base text-muted">Biaya layanan</dt>
            <dd className="text-base font-semibold text-ink">Sudah termasuk dalam harga paket</dd>
          </div>
          <div className="flex flex-wrap justify-between gap-2 py-2">
            <dt className="text-base text-muted">Biaya metode pembayaran</dt>
            <dd className="text-base font-semibold text-ink">
              Transfer bank manual, tanpa biaya tambahan dari Penjaga Hati
            </dd>
          </div>
          <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2 rounded-tile bg-brand-tint px-3 py-3">
            <dt className="text-lg font-extrabold text-ink">Total yang dibayar</dt>
            <dd className="text-[28px] leading-tight font-extrabold text-brand-strong">{formatRupiah(total)}</dd>
          </div>
        </dl>
      </section>

      <section aria-labelledby="bayar-judul" className="mt-6 rounded-card border border-line bg-surface px-5 py-5">
        <h2 id="bayar-judul" className="text-xl font-extrabold text-ink">
          Transfer bank dan unggah bukti
        </h2>
        <p className="mt-3 text-base leading-relaxed text-muted">
          Transfer sebesar <strong className="text-ink">{formatRupiah(total)}</strong> ke rekening
          resmi Penjaga Hati. Pesanan baru dibuat sesudah Anda mengunggah bukti dan menekan tombol
          di bawah, lalu admin mencocokkan bukti dan berita transfer Anda.
        </p>
        <div className="mt-3 rounded-tile bg-brand-tint px-4 py-4">
          <p className="text-[24px] leading-tight font-extrabold break-all text-ink">
            {BANK_ACCOUNT_DISPLAY}
            <span className="block text-base font-semibold text-brand-strong">
              atas nama {BANK_ACCOUNT_NAME}
            </span>
          </p>
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() => copyText("rekening", BANK_ACCOUNT_NUMBER)}
          >
            {copied === "rekening" ? "Nomor Rekening Tersalin" : "Salin Nomor Rekening"}
          </Button>
        </div>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-base leading-relaxed text-ink">
          <li>
            Sebelum mengirim, pastikan nama penerima yang tampil di aplikasi bank Anda adalah{" "}
            <strong>{BANK_ACCOUNT_NAME}</strong>. Jangan transfer bila namanya berbeda.
          </li>
          <li>
            Isi berita atau keterangan transfer dengan{" "}
            <strong>&ldquo;{transferNote}&rdquo;</strong> agar pembayaran Anda mudah dikenali
            admin, karena nominal banyak pesanan sama.
            <span className="mt-2 block">
              <Button variant="secondary" onClick={() => copyText("berita", transferNote)}>
                {copied === "berita" ? "Berita Transfer Tersalin" : "Salin Berita Transfer"}
              </Button>
            </span>
          </li>
          <li>Unggah bukti transfer di bawah ini, lalu kirim untuk membuat pesanan.</li>
        </ol>
        <p aria-live="polite" className="mt-2 text-base font-medium text-muted">
          {copied === "gagal"
            ? "Penyalinan otomatis gagal di perangkat ini. Salin nomor rekening dan berita transfer secara manual dari teks di atas."
            : copied
              ? "Tersalin. Tempel pada aplikasi bank Anda."
              : ""}
        </p>

        <div className="mt-5">
          <label htmlFor="paymentProof" className="mb-1 block text-base font-bold text-ink">
            Bukti pembayaran <span className="text-danger">(wajib)</span>
          </label>
          <p id="paymentProof-bantuan" className="mb-2 text-base text-muted">
            Gambar PNG atau JPG, atau PDF, maksimum 5 MB. Berkas dapat diganti sebelum pesanan
            dibuat.
          </p>
          <label
            className={`flex min-h-[120px] cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed px-4 py-5 text-center focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-focus ${
              formData.paymentProof ? "border-brand bg-brand-soft" : "border-line bg-page hover:bg-brand-soft"
            }`}
          >
            {formData.paymentProof ? (
              <>
                {isImage && previewUrl ? (
                  <Image
                    src={previewUrl}
                    alt="Pratinjau bukti pembayaran yang dipilih"
                    width={120}
                    height={120}
                    className="mb-3 h-28 w-28 rounded-tile border border-line object-cover"
                  />
                ) : null}
                <span className="max-w-full truncate text-base font-semibold text-ink">
                  {formData.paymentProof.name}
                </span>
                <span className="mt-1 text-base text-muted">Ketuk untuk mengganti berkas</span>
              </>
            ) : (
              <>
                <span className="text-base font-semibold text-brand-strong">Pilih berkas bukti pembayaran</span>
                <span className="mt-1 text-base text-muted">PNG, JPG, atau PDF, maksimum 5 MB</span>
              </>
            )}
            <input
              id="paymentProof"
              type="file"
              accept="image/png,image/jpeg,application/pdf"
              onChange={onFileChange}
              aria-describedby="paymentProof-bantuan"
              aria-invalid={fileError ? true : undefined}
              className="sr-only"
            />
          </label>
          {fileError ? (
            <p role="alert" className="mt-2 text-base font-medium text-danger">
              {fileError}
            </p>
          ) : null}
        </div>
      </section>

      <fieldset className="mt-6 rounded-card border border-line bg-surface px-5 py-5">
        <legend className="px-1 text-lg font-extrabold text-ink">Persetujuan</legend>
        <div className="flex items-start gap-3">
          <input
            id="consentTerms"
            name="consentTerms"
            type="checkbox"
            required
            checked={formData.consentTerms}
            onChange={handleChange}
            className="mt-1 h-6 w-6 shrink-0 accent-brand"
          />
          <label htmlFor="consentTerms" className="text-base leading-relaxed text-ink">
            Saya menyetujui{" "}
            <Link href="/syarat" target="_blank" className="font-semibold text-brand-strong underline">
              Syarat Layanan
            </Link>
            ,{" "}
            <Link href="/privasi" target="_blank" className="font-semibold text-brand-strong underline">
              Kebijakan Privasi
            </Link>
            , dan{" "}
            <Link href="/refund" target="_blank" className="font-semibold text-brand-strong underline">
              Kebijakan Refund
            </Link>{" "}
            PT Penjaga Hati Indonesia. Teks ketiga halaman itu masih draf menunggu tim hukum.
          </label>
        </div>
        <div className="mt-4 flex items-start gap-3">
          <input
            id="consentHealthData"
            name="consentHealthData"
            type="checkbox"
            required
            checked={formData.consentHealthData}
            onChange={handleChange}
            className="mt-1 h-6 w-6 shrink-0 accent-brand"
          />
          <label htmlFor="consentHealthData" className="text-base leading-relaxed text-ink">
            Saya menyetujui pemrosesan data kesehatan pasien yang saya isi pada pesanan ini untuk
            keperluan pendampingan, termasuk dibagikan kepada mitra yang ditugaskan dan admin yang
            menangani pesanan. Rinciannya ada pada{" "}
            <Link href="/privasi" target="_blank" className="font-semibold text-brand-strong underline">
              Kebijakan Privasi
            </Link>
            .
          </label>
        </div>
      </fieldset>

      <div className="mt-8 border-t border-line pt-6">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
          <Button variant="secondary" onClick={handlePrev} disabled={isSubmitting}>
            Ubah Jadwal atau Paket
          </Button>
          <Button onClick={handleSubmit} disabled={!canSubmit} className="w-full sm:w-auto">
            {isSubmitting
              ? "Membuat pesanan..."
              : `Kirim Bukti, Buat Pesanan ${formatRupiah(total)}`}
          </Button>
        </div>
        {missing.length > 0 ? (
          <p className="mt-3 text-right text-base text-muted">
            Sebelum membuat pesanan: {missing.join(", ")}.
          </p>
        ) : null}
      </div>
    </div>
  );
}
