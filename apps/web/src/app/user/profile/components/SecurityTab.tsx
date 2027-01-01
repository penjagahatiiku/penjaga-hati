"use client";

import { useState } from "react";
import PasswordInput from "@/components/auth/PasswordInput";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/States";
import { formatTanggalJamWib } from "@/lib/format";
import { PASSWORD_POLICY_TEXT, validatePasswordConfirmation } from "@/lib/passwordPolicy";
import { createClient } from "@/utils/supabase/client";

/**
 * Tab keamanan (PR-29): ganti kata sandi dengan verifikasi kata
 * sandi lama untuk akun email, kebijakan sama dengan register,
 * hasil tampil di halaman.
 */
export default function SecurityTab({
  isEmailUser,
  passwordChangedAt,
  onPasswordChanged,
}: {
  isEmailUser: boolean;
  passwordChangedAt: string | null;
  onPasswordChanged: (timestamp: string) => void;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleUpdatePassword() {
    setSuccess(false);
    if (isEmailUser && !current) {
      setError("Isi kata sandi lama Anda untuk verifikasi.");
      return;
    }
    const policyError = validatePasswordConfirmation(next, confirm);
    if (policyError) {
      setError(policyError);
      return;
    }
    setIsSaving(true);
    setError("");
    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Sesi masuk berakhir. Masuk lagi lalu coba lagi.");
      if (isEmailUser) {
        const { error: verifyError } = await supabase.auth.signInWithPassword({
          email: user.email || "",
          password: current,
        });
        if (verifyError) throw new Error("Kata sandi lama salah. Verifikasi gagal.");
      }
      const changedAt = new Date().toISOString();
      const { error: updateError } = await supabase.auth.updateUser({
        password: next,
        data: { password_changed_at: changedAt },
      });
      if (updateError) throw new Error("Kata sandi gagal diubah. Coba lagi.");
      onPasswordChanged(changedAt);
      setCurrent("");
      setNext("");
      setConfirm("");
      setSuccess(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kata sandi gagal diubah. Coba lagi.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section aria-labelledby="keamanan-judul" className="min-w-0 rounded-hero border border-line bg-surface px-5 py-6 sm:px-8">
      <h2 id="keamanan-judul" className="text-xl font-extrabold text-ink">
        Keamanan
      </h2>
      <p className="mt-2 text-base leading-relaxed text-muted">
        {isEmailUser
          ? "Untuk mengganti kata sandi, verifikasi kata sandi lama Anda terlebih dahulu."
          : "Akun Anda masuk dengan Google. Anda dapat menyetel kata sandi baru dari formulir ini."}
      </p>
      <p className="mt-3 text-base text-ink">
        Kata sandi terakhir diubah:{" "}
        <strong>
          {passwordChangedAt ? formatTanggalJamWib(passwordChangedAt) : "tidak diketahui"}
        </strong>
      </p>

      {success ? (
        <div className="mt-4">
          <Notice tone="success">Kata sandi berhasil diubah. Gunakan kata sandi baru saat masuk berikutnya.</Notice>
        </div>
      ) : null}
      {error ? (
        <div className="mt-4">
          <Notice tone="danger">{error}</Notice>
        </div>
      ) : null}

      <div className="mt-6 flex max-w-[480px] flex-col gap-5">
        {isEmailUser ? (
          <PasswordInput
            id="currentPassword"
            label="Kata sandi lama"
            value={current}
            onChange={setCurrent}
            autoComplete="current-password"
          />
        ) : null}
        <PasswordInput
          id="newPassword"
          label="Kata sandi baru"
          value={next}
          onChange={setNext}
          autoComplete="new-password"
          helpText={PASSWORD_POLICY_TEXT}
          minLength={10}
        />
        <PasswordInput
          id="confirmNewPassword"
          label="Konfirmasi kata sandi baru"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
          minLength={10}
        />
      </div>

      <div className="mt-8 border-t border-line pt-6">
        <Button onClick={handleUpdatePassword} disabled={isSaving || !next} className="w-full sm:w-auto">
          {isSaving ? "Mengubah kata sandi..." : "Ganti Kata Sandi"}
        </Button>
      </div>
    </section>
  );
}
