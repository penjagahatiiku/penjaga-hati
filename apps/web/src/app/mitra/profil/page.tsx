"use client";

/**
 * Profil mitra (PR-30, Bagian 6.3): nama tampil, foto, area dan
 * keahlian, status verifikasi per dokumen, jadwal, dokumen,
 * rekening tersamar, keamanan kata sandi. Satu sumber status aktif.
 */
import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { createClient } from "@/utils/supabase/client";
import { toast } from "@/utils/toast";
import {
  getCurrentMitraFullProfileAction,
  updateBankDetailsAction,
  updateMitraAvatarAction,
  updateMitraNameAction,
  updateMitraPhoneAction,
} from "./actions";
import GeneralInfoForm from "./components/GeneralInfoForm";
import FinancialForm from "./components/FinancialForm";
import SecurityForm from "./components/SecurityForm";
import DocumentForm, { DOKUMEN_MITRA, documentStatusBadge, type MitraDocumentRow } from "./components/DocumentForm";
import AvailabilityForm from "../jadwal/AvailabilityForm";
import { getMitraDocumentsAction } from "@/features/mitra_documents/actions";
import { AvailabilityCard } from "@/components/mitra/MitraWidgets";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ErrorState, LoadingState, Notice } from "@/components/ui/States";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatTanggalJamWib, samarkanRekening } from "@/lib/format";

type MitraProfile = {
  id: string;
  user_id?: string;
  is_available?: boolean | null;
  is_verified?: boolean | null;
  bank_name?: string | null;
  bank_account_number?: string | null;
  bank_account_name?: string | null;
  specializations?: string[] | null;
  service_area?: string | null;
  password_changed_at?: string | null;
  email?: string | null;
  location_updated_at?: string | null;
  location_accuracy_meters?: number | null;
  user?: { full_name?: string | null; phone?: string | null; avatar_url?: string | null; created_at?: string | null } | null;
};

type ModalKind = "profil" | "rekening" | "jadwal" | "dokumen" | "kata-sandi" | null;

const MODAL_TITLE: Record<Exclude<ModalKind, null>, string> = {
  profil: "Ubah Profil",
  rekening: "Ubah Rekening",
  jadwal: "Jadwal Ketersediaan",
  dokumen: "Dokumen Verifikasi",
  "kata-sandi": "Ganti Kata Sandi",
};

export default function MitraProfilPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mitra, setMitra] = useState<MitraProfile | null>(null);
  const [documents, setDocuments] = useState<MitraDocumentRow[]>([]);
  const [modal, setModal] = useState<ModalKind>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    phone: "",
    bank_name: "",
    bank_account_number: "",
    bank_account_name: "",
    password: "",
    confirm_password: "",
  });

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getCurrentMitraFullProfileAction();
      if (!res.success || !res.data) {
        setError("Profil mitra gagal dimuat. Coba lagi beberapa saat.");
        return;
      }
      const data = res.data as MitraProfile;
      setMitra(data);
      setError(null);
      const docRes = await getMitraDocumentsAction(data.id);
      if (docRes.success && docRes.data) setDocuments(docRes.data as MitraDocumentRow[]);
      setForm((prev) => ({
        ...prev,
        full_name: data.user?.full_name ?? "",
        phone: data.user?.phone ?? "",
        bank_name: data.bank_name ?? "",
        bank_account_number: data.bank_account_number ?? "",
        bank_account_name: data.bank_account_name ?? "",
      }));
    } catch {
      setError("Profil mitra gagal dimuat. Coba lagi beberapa saat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data eksternal saat halaman dibuka
    void fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) setModal(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modal, submitting]);

  const submitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mitra?.user) return;
    setSubmitting(true);
    try {
      if (form.full_name !== mitra.user.full_name) {
        const res = await updateMitraNameAction(mitra.id, form.full_name);
        if (!res.success) throw new Error(res.error);
      }
      if (form.phone !== mitra.user.phone) {
        const res = await updateMitraPhoneAction(mitra.id, form.phone);
        if (!res.success) throw new Error(res.error);
      }
      toast.success("Profil tersimpan");
      setModal(null);
      await fetchProfile();
    } catch (err) {
      toast.error("Profil belum tersimpan", err instanceof Error ? err.message : "Coba lagi beberapa saat.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitBank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mitra) return;
    setSubmitting(true);
    try {
      const res = await updateBankDetailsAction(mitra.id, {
        bank_name: form.bank_name,
        bank_account_number: form.bank_account_number,
        bank_account_name: form.bank_account_name,
      });
      if (!res.success) throw new Error(res.error);
      toast.success("Rekening tersimpan", "Rekening tujuan penarikan sudah diperbarui.");
      setModal(null);
      await fetchProfile();
    } catch (err) {
      toast.error("Rekening belum tersimpan", err instanceof Error ? err.message : "Coba lagi beberapa saat.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm_password) {
      toast.error("Kata sandi belum sama", "Ulangi kata sandi baru persis sama.");
      return;
    }
    setSubmitting(true);
    try {
      const supabase = createClient();
      const { error: updateError } = await supabase.auth.updateUser({
        password: form.password,
        data: { password_changed_at: new Date().toISOString() },
      });
      if (updateError) throw updateError;
      toast.success("Kata sandi diganti");
      setForm((prev) => ({ ...prev, password: "", confirm_password: "" }));
      setModal(null);
      await fetchProfile();
    } catch {
      toast.error("Kata sandi belum diganti", "Coba lagi beberapa saat.");
    } finally {
      setSubmitting(false);
    }
  };

  const uploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!mitra || !file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      toast.error("Format foto tidak didukung", "Foto profil harus JPG atau PNG.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Foto terlalu besar", "Ukuran foto profil maksimal 5 MB.");
      return;
    }
    setUploadingAvatar(true);
    try {
      const supabase = createClient();
      const ext = file.name.split(".").pop();
      const fileName = `${mitra.user_id}/avatar-${Date.now()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("avatars").upload(fileName, file, { upsert: true });
      if (uploadError) throw uploadError;
      const { data: pub } = supabase.storage.from("avatars").getPublicUrl(fileName);
      const res = await updateMitraAvatarAction(mitra.id, pub.publicUrl);
      if (!res.success) throw new Error(res.error);
      toast.success("Foto profil tersimpan");
      await fetchProfile();
    } catch {
      toast.error("Foto profil gagal diunggah", "Coba lagi beberapa saat.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  if (loading) return <LoadingState label="Memuat profil mitra" />;
  if (error || !mitra) {
    return <ErrorState title="Profil gagal dimuat" description={error ?? "Profil mitra tidak ditemukan."} onRetry={() => void fetchProfile()} />;
  }

  const hasBank = Boolean(mitra.bank_name && mitra.bank_account_number && mitra.bank_account_name);
  const initials = (mitra.user?.full_name ?? "M").split(" ").slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Profil mitra" className="rounded-card border border-line bg-surface p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          {mitra.user?.avatar_url ? (
            <span className="relative h-24 w-24 shrink-0 overflow-hidden rounded-card">
              <Image src={mitra.user.avatar_url} alt={`Foto ${mitra.user.full_name ?? "mitra"}`} fill sizes="96px" className="object-cover" />
            </span>
          ) : (
            <span aria-hidden="true" className="flex h-24 w-24 shrink-0 items-center justify-center rounded-card bg-brand-soft text-3xl font-bold text-brand-strong">
              {initials}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-bold leading-[1.25] text-ink">{mitra.user?.full_name ?? "Mitra Penjaga Hati"}</h1>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusBadge
                label={mitra.is_verified ? "Mitra Terverifikasi" : "Menunggu Verifikasi"}
                tone={mitra.is_verified ? "success" : "warning"}
              />
              <StatusBadge label={mitra.is_available ? "Tersedia" : "Tidak Tersedia"} tone={mitra.is_available ? "brand" : "neutral"} />
            </div>
            <p className="mt-2 text-base text-muted">
              {mitra.email ?? "Email belum tercatat"} · {mitra.user?.phone ?? "Nomor telepon belum tercatat"}
            </p>
            <p className="text-base text-muted">
              Area layanan: {mitra.service_area || "belum tercatat, admin memakai jadwal dan titik GPS Anda"}
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <label className="inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-control border border-line bg-surface px-5 text-base font-semibold text-ink hover:bg-brand-soft">
            {uploadingAvatar ? "Mengunggah foto..." : "Ganti Foto Profil"}
            <input type="file" accept="image/png, image/jpeg" className="sr-only" disabled={uploadingAvatar} onChange={uploadAvatar} />
          </label>
          <Button variant="secondary" onClick={() => setModal("profil")}>Ubah Profil</Button>
        </div>
      </section>

      <AvailabilityCard
        mitraId={mitra.id}
        isAvailable={Boolean(mitra.is_available)}
        isVerified={Boolean(mitra.is_verified)}
        hasBankDetails={hasBank}
        locationUpdatedAt={mitra.location_updated_at}
        accuracyMeters={mitra.location_accuracy_meters}
      />

      <section aria-label="Verifikasi per dokumen" className="rounded-card border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-ink">Verifikasi per Dokumen</h2>
          <Button variant="secondary" onClick={() => setModal("dokumen")}>Unggah atau Ganti Dokumen</Button>
        </div>
        <p className="mt-1 text-base text-muted">
          Status tiap dokumen tampil sendiri. Mitra baru bisa tersedia sesudah dokumen wajib terverifikasi dan admin menyetujui akun.
        </p>
        <ul className="mt-3 flex flex-col gap-2">
          {DOKUMEN_MITRA.map((config) => {
            const doc = documents.find((row) => row.document_type === config.type);
            return (
              <li key={config.type} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-line px-4 py-3">
                <span className="text-base font-semibold text-ink">{config.label}</span>
                {documentStatusBadge(doc?.verification_status)}
                {doc?.verification_status === "rejected" && doc.rejection_reason ? (
                  <span className="w-full text-base text-danger">Alasan ditolak: {doc.rejection_reason}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section aria-label="Keahlian" className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-lg font-bold text-ink">Keahlian</h2>
          {mitra.specializations?.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {mitra.specializations.map((spec) => (
                <li key={spec} className="rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-strong">{spec}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-base text-muted">Keahlian belum tercatat. Admin mencatat keahlian yang terbukti dari dokumen Anda.</p>
          )}
        </section>

        <section aria-label="Rekening penarikan" className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-lg font-bold text-ink">Rekening Penarikan</h2>
          <p className="mt-2 text-lg font-bold text-ink">{samarkanRekening(mitra.bank_name, mitra.bank_account_number)}</p>
          <p className="text-base text-muted">
            {mitra.bank_account_name ? `Atas nama ${mitra.bank_account_name}.` : "Nama pemilik rekening belum tercatat."}
          </p>
          <div className="mt-3">
            <Button variant="secondary" onClick={() => setModal("rekening")}>Ubah Rekening</Button>
          </div>
        </section>

        <section aria-label="Jadwal" className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-lg font-bold text-ink">Jadwal Ketersediaan</h2>
          <p className="mt-2 text-base text-muted">Hari dan jam Anda tersedia dipakai sistem dan admin saat menawarkan tugas.</p>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/mitra/jadwal" variant="secondary">Atur Jadwal</ButtonLink>
          </div>
        </section>

        <section aria-label="Keamanan akun" className="rounded-card border border-line bg-surface p-5">
          <h2 className="text-lg font-bold text-ink">Keamanan Akun</h2>
          <p className="mt-2 text-base text-muted">
            Kata sandi terakhir diubah: {mitra.password_changed_at ? formatTanggalJamWib(mitra.password_changed_at) : "belum tercatat"}.
          </p>
          <div className="mt-3">
            <Button variant="secondary" onClick={() => setModal("kata-sandi")}>Ganti Kata Sandi</Button>
          </div>
        </section>
      </div>

      {!hasBank ? <Notice tone="warning">Rekening belum lengkap, status Tersedia belum bisa diaktifkan.</Notice> : null}

      {modal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={MODAL_TITLE[modal]}>
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-modal bg-surface p-6 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-ink">{MODAL_TITLE[modal]}</h2>
              <Button variant="secondary" onClick={() => setModal(null)} disabled={submitting}>Tutup</Button>
            </div>
            <div className="mt-4">
              {modal === "profil" ? (
                <GeneralInfoForm
                  fullName={form.full_name}
                  phone={form.phone}
                  email={mitra.email ?? ""}
                  onFullNameChange={(value) => setForm((prev) => ({ ...prev, full_name: value }))}
                  onPhoneChange={(value) => setForm((prev) => ({ ...prev, phone: value }))}
                  onSubmit={submitProfile}
                  isSubmitting={submitting}
                />
              ) : null}
              {modal === "rekening" ? (
                <FinancialForm
                  bankName={form.bank_name}
                  bankAccountNumber={form.bank_account_number}
                  bankAccountName={form.bank_account_name}
                  onBankNameChange={(value) => setForm((prev) => ({ ...prev, bank_name: value }))}
                  onBankAccountNumberChange={(value) => setForm((prev) => ({ ...prev, bank_account_number: value }))}
                  onBankAccountNameChange={(value) => setForm((prev) => ({ ...prev, bank_account_name: value }))}
                  onSubmit={submitBank}
                  isSubmitting={submitting}
                />
              ) : null}
              {modal === "jadwal" ? <AvailabilityForm onSaved={() => setModal(null)} /> : null}
              {modal === "dokumen" ? (
                <DocumentForm mitraId={mitra.id} userId={mitra.user_id ?? ""} documents={documents} onRefresh={fetchProfile} />
              ) : null}
              {modal === "kata-sandi" ? (
                <SecurityForm
                  password={form.password}
                  confirmPassword={form.confirm_password}
                  onPasswordChange={(value) => setForm((prev) => ({ ...prev, password: value }))}
                  onConfirmPasswordChange={(value) => setForm((prev) => ({ ...prev, confirm_password: value }))}
                  onSubmit={submitPassword}
                  isSubmitting={submitting}
                />
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
