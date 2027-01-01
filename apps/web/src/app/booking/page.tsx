"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Footer from "@/components/layout/Footer";
import Navbar from "@/components/layout/Navbar";
import { ButtonLink } from "@/components/ui/Button";
import PageLoader from "@/components/ui/PageLoader";
import { ErrorState, Notice } from "@/components/ui/States";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";
import { waAdminHref } from "@/config/whatsapp";
import { submitBookingAction } from "@/features/booking/actions";
import { createClient } from "@/utils/supabase/client";
import { compressImage } from "@/utils/imageCompression";
import { getBookingDataAction } from "./fetch-actions";
import BookingStepIndicator from "./components/BookingStepIndicator";
import BookingSummary from "./components/BookingSummary";
import PatientDetailsStep from "./components/PatientDetailsStep";
import PaymentConfirmationStep from "./components/PaymentConfirmationStep";
import SchedulePackageStep from "./components/SchedulePackageStep";
import type { BookingHospital, BookingMitra, BookingPackage } from "./components/booking-props";

type BookingFormData = {
  patientName: string;
  patientAge: string;
  patientGender: string;
  hospitalId: string;
  roomNumber: string;
  diagnosis: string;
  specialNotes: string;
  mitraGender: string;
  mitraSelectionMode: "otomatis" | "manual";
  mitraId: string;
  packageId: string;
  durationHours: string;
  startDate: string;
  startTime: string;
  paymentProof: File | null;
  consentTerms: boolean;
  consentHealthData: boolean;
};

const INITIAL_FORM: BookingFormData = {
  patientName: "",
  patientAge: "",
  patientGender: "",
  hospitalId: "",
  roomNumber: "",
  diagnosis: "",
  specialNotes: "",
  mitraGender: "",
  mitraSelectionMode: "otomatis",
  mitraId: "",
  packageId: "",
  durationHours: "",
  startDate: "",
  startTime: "",
  paymentProof: null,
  consentTerms: false,
  consentHealthData: false,
};

/**
 * Booking customer 3 langkah (PR-29, Bagian 6.2). Pilihan paket dari
 * beranda atau halaman paket terbawa lewat ?paket= dan sudah
 * terpilih di langkah 2. Pilihan mitra otomatis/manual: manual =
 * mitra pilihan customer (dari RPC aman get_available_mitras) untuk
 * segmen pertama bila pembayaran terverifikasi, segmen berikut
 * dispatch otomatis/admin; otomatis = server menugaskan per segmen
 * sesudah pembayaran terverifikasi, preferensi jenis kelamin
 * diteruskan sebagai catatan. Rumus harga dan status milik server.
 */
function BookingForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paketParam = searchParams.get("paket") ?? "";

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [created, setCreated] = useState<{
    orderId: string;
    orderNumber: string;
    mitraSelectionMode: "otomatis" | "manual";
  } | null>(null);
  const [hospitals, setHospitals] = useState<BookingHospital[]>([]);
  const [packages, setPackages] = useState<BookingPackage[]>([]);
  const [mitras, setMitras] = useState<BookingMitra[]>([]);
  const [formData, setFormData] = useState<BookingFormData>(INITIAL_FORM);

  useEffect(() => {
    let cancelled = false;
    async function fetchData() {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        const next = paketParam ? `/booking?paket=${encodeURIComponent(paketParam)}` : "/booking";
        router.push(`/auth/login?next=${encodeURIComponent(next)}`);
        return;
      }
      try {
        const bookingData = await getBookingDataAction();
        if (cancelled) return;
        if (bookingData.error) {
          setLoadError("Data pemesanan gagal dimuat. Periksa koneksi Anda, lalu coba lagi.");
        }
        setHospitals(bookingData.hospitals || []);
        setMitras(bookingData.mitras || []);
        const loadedPackages: BookingPackage[] = bookingData.packages || [];
        setPackages(loadedPackages);
        if (paketParam) {
          const chosen = loadedPackages.find((pkg) => pkg.id === paketParam);
          if (chosen) {
            setFormData((prev) => ({
              ...prev,
              packageId: chosen.id,
              durationHours: chosen.duration_hours?.toString() || "",
            }));
          }
        }
      } catch {
        if (!cancelled) {
          setLoadError("Data pemesanan gagal dimuat. Periksa koneksi Anda, lalu coba lagi.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchData();
    return () => {
      cancelled = true;
    };
  }, [router, paketParam]);

  const getPackagePrice = () => {
    const selected = packages.find((pkg) => pkg.id === formData.packageId);
    return Number(selected?.customer_price ?? 0);
  };

  const handleNext = () => {
    setStep((current) => Math.min(current + 1, 3));
    window.scrollTo({ top: 0 });
  };
  const handlePrev = () => {
    setStep((current) => Math.max(current - 1, 1));
    window.scrollTo({ top: 0 });
  };

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value } = event.target;
    const target = event.target as HTMLInputElement;
    if (target.type === "checkbox") {
      setFormData((prev) => ({ ...prev, [name]: target.checked }) as BookingFormData);
      return;
    }
    if (name === "packageId") {
      const selected = packages.find((pkg) => pkg.id === value);
      setFormData((prev) => ({
        ...prev,
        packageId: value,
        durationHours: selected?.duration_hours?.toString() || "",
      }));
      return;
    }
    setFormData((prev) => ({ ...prev, [name]: value }) as BookingFormData);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const compressed = await compressImage(file);
    setFormData((prev) => ({ ...prev, paymentProof: compressed }));
  };

  const handleSubmit = async () => {
    setSubmitError("");
    try {
      setIsSubmitting(true);
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi masuk Anda berakhir. Masuk lagi, lalu ulangi pemesanan.");
      if (!formData.hospitalId || !formData.packageId) {
        throw new Error("Data pemesanan belum lengkap. Periksa kembali langkah sebelumnya.");
      }
      if (formData.mitraSelectionMode === "manual" && !formData.mitraId) {
        throw new Error("Pilih mitra di langkah Jadwal dan Paket, atau gunakan pilihan otomatis.");
      }
      if (!formData.consentTerms || !formData.consentHealthData) {
        throw new Error("Centang kedua persetujuan sebelum membuat pesanan.");
      }
      if (!formData.paymentProof) {
        throw new Error("Unggah bukti pembayaran sebelum membuat pesanan.");
      }

      const fileExt = formData.paymentProof.name.split(".").pop();
      const fileName = `${user.id}-${Date.now()}.${fileExt}`;
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from("payment_proofs")
        .upload(fileName, formData.paymentProof);
      if (uploadError || !uploadData) {
        throw new Error("Bukti pembayaran gagal diunggah. Periksa koneksi lalu coba lagi.");
      }

      const notes = [
        formData.patientGender ? `Jenis kelamin pasien: ${formData.patientGender}` : "",
        formData.mitraSelectionMode === "otomatis" && formData.mitraGender
          ? `Preferensi jenis kelamin mitra: ${formData.mitraGender}`
          : "",
        formData.specialNotes.trim(),
      ]
        .filter(Boolean)
        .join(". ");

      const result = await submitBookingAction(
        {
          mitraSelectionMode: formData.mitraSelectionMode,
          mitraId: formData.mitraSelectionMode === "manual" ? formData.mitraId : null,
          hospitalId: formData.hospitalId,
          packageId: formData.packageId,
          patientName: formData.patientName,
          patientAge: parseInt(formData.patientAge) || 0,
          roomNumber: formData.roomNumber,
          diagnosis: formData.diagnosis,
          specialNotes: notes,
          durationHours: parseInt(formData.durationHours) || 0,
          startDate: formData.startDate,
          startTime: formData.startTime,
          consentTerms: formData.consentTerms,
          consentHealthData: formData.consentHealthData,
        },
        uploadData.path,
      );

      if (!result.success) {
        throw new Error(result.error || "Pesanan gagal dibuat. Coba lagi.");
      }
      const createdOrderId = result.orderId ?? "";
      setCreated({
        orderId: createdOrderId,
        orderNumber: result.orderNumber ?? createdOrderId,
        mitraSelectionMode: formData.mitraSelectionMode,
      });
      window.scrollTo({ top: 0 });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Pesanan gagal dibuat. Coba lagi.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="pt-16">
          <PageLoader label="Memuat data pemesanan" />
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <main className="flex-1 bg-page pt-16">
        <div className="mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-6 lg:px-8">
          {created ? (
            <section
              aria-labelledby="terkirim-judul"
              className="mx-auto max-w-[640px] rounded-hero border border-line bg-surface px-5 py-8 sm:px-8"
            >
              <OrderStatusBadge status="verifying_payment" />
              <h1 id="terkirim-judul" className="mt-4 text-[28px] leading-tight font-extrabold text-ink">
                Pembayaran Sedang Diverifikasi
              </h1>
              <p className="mt-3 text-base leading-relaxed text-muted">
                Pesanan <strong className="text-ink">#{created.orderNumber}</strong> sudah dibuat
                dan bukti pembayaran Anda diterima. Admin memeriksa pembayaran, lalu{" "}
                {created.mitraSelectionMode === "manual"
                  ? "mitra pilihan Anda bertugas pada shift pertama dan shift berikutnya ditugaskan otomatis atau oleh admin. Bila mitra pilihan berhalangan, admin menghubungi Anda."
                  : "mitra ditugaskan per shift."}{" "}
                Tenggat verifikasi mengikuti jam layanan yang diumumkan pemilik.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <ButtonLink href={`/user/orders/${created.orderNumber}`} className="flex-1">
                  Lihat Detail Pesanan
                </ButtonLink>
                <ButtonLink
                  href={waAdminHref(
                    `Halo Admin Penjaga Hati, saya baru membuat pesanan #${created.orderNumber} dan bukti pembayaran sudah saya unggah.`,
                  )}
                  variant="secondary"
                  external
                  className="flex-1"
                >
                  Hubungi Admin
                </ButtonLink>
              </div>
            </section>
          ) : loadError ? (
            <div className="mx-auto max-w-[640px]">
              <ErrorState
                title="Data pemesanan gagal dimuat"
                description={loadError}
                onRetry={() => window.location.reload()}
                action={
                  <ButtonLink
                    href={waAdminHref("Halo Admin Penjaga Hati, halaman pemesanan gagal dimuat di perangkat saya.")}
                    variant="secondary"
                    external
                  >
                    Hubungi Admin
                  </ButtonLink>
                }
              />
            </div>
          ) : (
            <>
              <BookingStepIndicator step={step} />
              <div className="mt-6 flex flex-col gap-6 lg:flex-row">
                <div className="min-w-0 flex-1 rounded-hero border border-line bg-surface px-5 py-6 sm:px-8">
                  {step === 1 ? (
                    <PatientDetailsStep
                      formData={formData}
                      handleChange={handleChange}
                      hospitals={hospitals}
                      handleNext={handleNext}
                    />
                  ) : null}
                  {step === 2 ? (
                    <SchedulePackageStep
                      formData={formData}
                      handleChange={handleChange}
                      packages={packages}
                      mitras={mitras}
                      handlePrev={handlePrev}
                      handleNext={handleNext}
                    />
                  ) : null}
                  {step === 3 ? (
                    <PaymentConfirmationStep
                      formData={formData}
                      hospitals={hospitals}
                      packages={packages}
                      mitras={mitras}
                      handleFileChange={handleFileChange}
                      handleChange={handleChange}
                      handlePrev={handlePrev}
                      handleSubmit={handleSubmit}
                      isSubmitting={isSubmitting}
                      submitError={submitError}
                    />
                  ) : null}
                </div>
                <BookingSummary
                  formData={formData}
                  hospitals={hospitals}
                  packages={packages}
                  mitras={mitras}
                  getPackagePrice={getPackagePrice}
                />
              </div>
              <div className="mt-6">
                <Notice>
                  Butuh bantuan mengisi?{" "}
                  <a
                    href={waAdminHref("Halo Admin Penjaga Hati, saya butuh bantuan mengisi pemesanan pendamping.")}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-brand-strong underline"
                  >
                    Hubungi Admin
                  </a>
                  . Admin memastikan ketersediaan mitra untuk jadwal Anda.
                </Notice>
              </div>
            </>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}

export default function BookingPage() {
  return (
    <Suspense fallback={<PageLoader label="Memuat data pemesanan" />}>
      <BookingForm />
    </Suspense>
  );
}
