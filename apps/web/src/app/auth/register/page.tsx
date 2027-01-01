"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { signup } from "../actions";
import { PASSWORD_POLICY_TEXT } from "@/lib/passwordPolicy";
import AuthCard from "@/components/auth/AuthCard";
import AuthToaster from "@/components/auth/AuthToaster";
import GoogleButton from "@/components/auth/GoogleButton";
import PasswordInput from "@/components/auth/PasswordInput";
import SubmitButton from "@/components/auth/SubmitButton";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/States";

/**
 * Buat akun customer (PR-28, Bagian 6.1): nama lengkap, email, nomor
 * WhatsApp, kata sandi, konfirmasi, checkbox persetujuan, tombol
 * utama Buat Akun. Daftar mitra jalur terpisah lewat admin, bukan
 * register customer yang diganti label.
 */
export default function RegisterPage() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [confirmError, setConfirmError] = useState("");

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    if (password !== confirmation) {
      event.preventDefault();
      setConfirmError("Konfirmasi kata sandi tidak sama. Ketik ulang kata sandi yang sama.");
      return;
    }
    setConfirmError("");
  }

  return (
    <AuthCard
      title="Buat Akun"
      intro="Buat akun untuk memesan pendamping pasien dan memantau pesanan keluarga Anda."
    >
      <Suspense fallback={null}>
        <AuthToaster />
      </Suspense>

      <form action={signup} onSubmit={handleSubmit} className="flex flex-col gap-4">
        <TextField
          id="fullName"
          name="fullName"
          label="Nama lengkap"
          type="text"
          required
          minLength={3}
          autoComplete="name"
          placeholder="Nama lengkap Anda"
        />
        <TextField
          id="email"
          name="email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          placeholder="nama@email.com"
        />
        <TextField
          id="phone"
          name="phone"
          label="Nomor WhatsApp"
          help="Nomor aktif format Indonesia, contoh 081234567890. Admin menghubungi nomor ini soal pesanan."
          type="tel"
          required
          pattern="[0-9+\-\s]{8,15}"
          autoComplete="tel"
          inputMode="tel"
          placeholder="081234567890"
        />
        <PasswordInput
          id="password"
          label="Kata sandi"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          helpText={PASSWORD_POLICY_TEXT}
          minLength={10}
        />
        <PasswordInput
          id="confirmPassword"
          label="Konfirmasi kata sandi"
          value={confirmation}
          onChange={(value) => {
            setConfirmation(value);
            if (confirmError) setConfirmError("");
          }}
          autoComplete="new-password"
          error={confirmError || undefined}
          minLength={10}
        />

        <div className="flex items-start gap-3">
          <input
            id="consentTerms"
            name="consentTerms"
            type="checkbox"
            required
            className="mt-1 h-6 w-6 shrink-0 accent-brand"
          />
          <label htmlFor="consentTerms" className="text-base leading-relaxed text-ink">
            Saya menyetujui{" "}
            <Link href="/syarat" target="_blank" className="font-semibold text-brand-strong underline">
              Syarat Layanan
            </Link>{" "}
            dan{" "}
            <Link href="/privasi" target="_blank" className="font-semibold text-brand-strong underline">
              Kebijakan Privasi
            </Link>
            . Teks kedua halaman itu masih draf menunggu tim hukum.
          </label>
        </div>

        <SubmitButton label="Buat Akun" loadingLabel="Membuat akun..." />
      </form>

      <div className="my-5 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        <span className="text-base font-bold text-muted">atau</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <p className="mb-3 text-base leading-relaxed text-ink">
        Dengan menekan tombol Daftar dengan Google, Anda menyetujui{" "}
        <Link href="/syarat" target="_blank" className="font-semibold text-brand-strong underline">
          Syarat Layanan
        </Link>{" "}
        dan{" "}
        <Link href="/privasi" target="_blank" className="font-semibold text-brand-strong underline">
          Kebijakan Privasi
        </Link>
        , sama seperti mendaftar dengan email.
      </p>
      <GoogleButton label="Daftar dengan Google" />

      <div className="mt-5">
        <Notice>
          Ingin menjadi mitra pendamping? Pendaftaran mitra jalur terpisah dengan pemeriksaan
          dokumen wajib. Hubungi admin untuk tata caranya.
        </Notice>
      </div>

      <p className="mt-5 text-base text-muted">
        Sudah punya akun?{" "}
        <Link href="/auth/login" className="font-semibold text-brand-strong underline">
          Masuk
        </Link>
      </p>
    </AuthCard>
  );
}
