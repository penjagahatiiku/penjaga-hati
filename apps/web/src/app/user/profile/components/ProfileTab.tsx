import React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { TextAreaField, TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/States";

export type ProfileData = {
  full_name: string;
  email: string;
  phone: string;
  address: string;
  emergency_contact: string;
};

/**
 * Tab profil (PR-29, Bagian 6.2): nama, email, WhatsApp, alamat,
 * kontak darurat, tombol simpan nyata, keadaan tersimpan tampil di
 * halaman.
 */
export default function ProfileTab({
  profileData,
  handleChange,
  handleSaveProfile,
  isSaving,
  saveSuccess,
  saveError,
  avatarUrl,
  handleAvatarClick,
  isUploading,
  fileInputRef,
  handleAvatarChange,
}: {
  profileData: ProfileData;
  handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  handleSaveProfile: () => Promise<void>;
  isSaving: boolean;
  saveSuccess: boolean;
  saveError: string;
  avatarUrl: string | null;
  handleAvatarClick: () => void;
  isUploading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
}) {
  return (
    <section aria-labelledby="profil-judul" className="min-w-0 rounded-hero border border-line bg-surface px-5 py-6 sm:px-8">
      <h2 id="profil-judul" className="text-xl font-extrabold text-ink">
        Profil Saya
      </h2>

      {saveSuccess ? (
        <div className="mt-4">
          <Notice tone="success">Profil tersimpan. Perubahan Anda sudah tercatat.</Notice>
        </div>
      ) : null}
      {saveError ? (
        <div className="mt-4">
          <Notice tone="danger">{saveError}</Notice>
        </div>
      ) : null}

      <div className="mt-6 flex flex-wrap items-center gap-5">
        {avatarUrl ? (
          <Image
            src={avatarUrl}
            alt="Foto profil Anda"
            width={96}
            height={96}
            className="h-24 w-24 rounded-full border border-line object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-brand text-3xl font-extrabold text-white"
          >
            {profileData.full_name ? profileData.full_name.charAt(0).toUpperCase() : "P"}
          </span>
        )}
        <div>
          <p className="text-base font-extrabold text-ink">Foto profil</p>
          <p className="mt-1 text-base text-muted">JPG, PNG, atau GIF, maksimum 2 MB.</p>
          <Button variant="secondary" onClick={handleAvatarClick} disabled={isUploading} className="mt-3">
            {isUploading ? "Mengunggah foto..." : "Ganti Foto Profil"}
          </Button>
          {/* Kontrol keyboard adalah tombol Ganti Foto Profil di atas;
              input berkas tersembunyi tidak ikut urutan Tab agar fokus
              tidak hilang pada elemen tak terlihat (audit UI 31 Des T7). */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleAvatarChange}
            className="sr-only"
            accept="image/png,image/jpeg,image/gif"
            tabIndex={-1}
            aria-hidden="true"
          />
        </div>
      </div>

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-[repeat(2,minmax(0,1fr))]">
        <TextField
          id="full_name"
          name="full_name"
          label="Nama lengkap"
          required
          value={profileData.full_name}
          onChange={handleChange}
          autoComplete="name"
        />
        <TextField
          id="email"
          name="email"
          label="Email"
          help="Email akun tidak dapat diubah dari halaman ini. Hubungi admin bila email Anda berubah."
          type="email"
          value={profileData.email}
          readOnly
          autoComplete="email"
        />
        <TextField
          id="phone"
          name="phone"
          label="Nomor WhatsApp"
          help="Nomor aktif format Indonesia, contoh 081234567890."
          type="tel"
          required
          pattern="[0-9+\-\s]{8,15}"
          inputMode="tel"
          value={profileData.phone}
          onChange={handleChange}
          autoComplete="tel"
        />
        <TextField
          id="emergency_contact"
          name="emergency_contact"
          label="Kontak darurat (opsional)"
          help="Nama dan nomor keluarga yang dapat dihubungi admin bila Anda tidak terjangkau."
          value={profileData.emergency_contact}
          onChange={handleChange}
          placeholder="Contoh: Ibu Sari, 081234567890"
        />
        <div className="md:col-span-2">
          <TextAreaField
            id="address"
            name="address"
            label="Alamat (opsional)"
            value={profileData.address}
            onChange={handleChange}
            maxLength={300}
          />
        </div>
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <Button onClick={handleSaveProfile} disabled={isSaving} className="w-full sm:w-auto">
          {isSaving ? "Menyimpan profil..." : "Simpan Profil"}
        </Button>
      </div>
    </section>
  );
}
