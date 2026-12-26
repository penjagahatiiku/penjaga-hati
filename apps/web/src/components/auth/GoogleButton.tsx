"use client";

import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";

/**
 * Masuk dengan Google (PR-28). Tujuan awal diteruskan lewat ?next=
 * agar pengguna tidak diminta masuk ulang sesudah OAuth.
 */
export default function GoogleButton({ label = "Masuk dengan Google" }: { label?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGoogle() {
    setLoading(true);
    setError("");
    try {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();
      const params = new URLSearchParams(window.location.search);
      const next = params.get("next");
      const callbackUrl = new URL(`${window.location.origin}/auth/callback`);
      if (next && next.startsWith("/") && !next.startsWith("//")) {
        callbackUrl.searchParams.set("next", next);
      }
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: callbackUrl.toString() },
      });
      if (oauthError) throw oauthError;
    } catch {
      setLoading(false);
      setError("Masuk dengan Google gagal dimulai. Coba lagi, atau masuk dengan email dan kata sandi.");
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleGoogle}
        disabled={loading}
        className={buttonClass("secondary", "min-h-[48px] w-full")}
      >
        {loading ? "Menghubungkan ke Google..." : label}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
