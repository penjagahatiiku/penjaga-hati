"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { login } from "../actions";
import {
  LOGIN_RATE_LIMIT_KEY,
  isLoginLocked,
  loginLockRemainingSeconds,
  parseLoginRateLimit,
  recordLoginFailure,
} from "@/lib/loginRateLimit";
import AuthCard from "@/components/auth/AuthCard";
import AuthToaster from "@/components/auth/AuthToaster";
import GoogleButton from "@/components/auth/GoogleButton";
import PasswordInput from "@/components/auth/PasswordInput";
import SubmitButton from "@/components/auth/SubmitButton";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/States";

/**
 * Halaman masuk (PR-28, Bagian 6.1): judul Masuk, email, kata sandi
 * dengan tombol tampilkan, tombol utama Masuk, tautan Lupa kata
 * sandi?, pemisah, Masuk dengan Google, Belum punya akun? Daftar.
 * Error login tidak membocorkan akun ada atau tidak, batas percobaan
 * lokal dan server tetap berjalan.
 */
export default function LoginPage() {
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    try {
      let state = parseLoginRateLimit(window.localStorage.getItem(LOGIN_RATE_LIMIT_KEY));
      const params = new URLSearchParams(window.location.search);
      const pendingAt = Number(window.sessionStorage.getItem("penjaga-hati.login-pending") ?? 0);
      if (params.get("error") && pendingAt && Date.now() - pendingAt < 60_000) {
        state = recordLoginFailure(state, Date.now());
        window.localStorage.setItem(LOGIN_RATE_LIMIT_KEY, JSON.stringify(state));
      }
      window.sessionStorage.removeItem("penjaga-hati.login-pending");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron kunci lokal dari penyimpanan perangkat saat mount
      setLockSeconds(loginLockRemainingSeconds(state, Date.now()));
    } catch {
      // Penyimpanan lokal tidak tersedia, batas server tetap berlaku.
    }
  }, []);

  const loginLocked = lockSeconds > 0;
  useEffect(() => {
    if (!loginLocked) return;
    const timer = window.setInterval(() => {
      setLockSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loginLocked]);

  function handleLoginSubmit(event: React.FormEvent<HTMLFormElement>) {
    try {
      const state = parseLoginRateLimit(window.localStorage.getItem(LOGIN_RATE_LIMIT_KEY));
      if (isLoginLocked(state, Date.now())) {
        event.preventDefault();
        setLockSeconds(loginLockRemainingSeconds(state, Date.now()));
        return;
      }
      window.sessionStorage.setItem("penjaga-hati.login-pending", String(Date.now()));
    } catch {
      // Abaikan, server tetap membatasi percobaan.
    }
  }

  return (
    <AuthCard title="Masuk" intro="Masuk untuk memesan pendamping atau memantau pesanan Anda.">
      <Suspense fallback={null}>
        <AuthToaster />
      </Suspense>

      <form action={login} onSubmit={handleLoginSubmit} className="flex flex-col gap-4">
        <TextField
          id="email"
          name="email"
          label="Email"
          type="email"
          required
          autoComplete="email"
          placeholder="nama@email.com"
        />
        <div>
          <PasswordInput id="password" label="Kata sandi" autoComplete="current-password" />
          <p className="mt-2 text-right">
            <Link
              href="/auth/lupa-password"
              className="inline-flex min-h-[44px] items-center text-base font-semibold text-brand-strong underline"
            >
              Lupa kata sandi?
            </Link>
          </p>
        </div>

        {lockSeconds > 0 ? (
          <Notice tone="warning">
            Terlalu banyak percobaan masuk yang gagal di perangkat ini. Coba lagi dalam{" "}
            {Math.ceil(lockSeconds / 60)} menit, atau gunakan tautan lupa kata sandi.
          </Notice>
        ) : null}

        <SubmitButton label="Masuk" loadingLabel="Memeriksa..." />
      </form>

      <div className="my-5 flex items-center gap-3" aria-hidden="true">
        <span className="h-px flex-1 bg-line" />
        <span className="text-base font-bold text-muted">atau</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <GoogleButton label="Masuk dengan Google" />

      <p className="mt-5 text-base text-muted">
        Belum punya akun?{" "}
        <Link href="/auth/register" className="font-semibold text-brand-strong underline">
          Daftar
        </Link>
      </p>
    </AuthCard>
  );
}
