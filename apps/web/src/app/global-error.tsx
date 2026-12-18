"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";

// Terakhir untuk error di root layout sendiri (error.tsx tak terpasang di sana).
// ponytail: UI minimal polos — global-error harus render html/body sendiri.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error, { tags: { boundary: "global-error" } });
    console.error("Global error caught:", error);
  }, [error]);

  const isStaleAction =
    /Server Action/i.test(error.message) || Boolean(error.digest);

  return (
    <html lang="id">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
          margin: 0,
          padding: 24,
          background: "#F7FAFA",
          color: "#1A2332",
          textAlign: "center",
        }}
      >
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 12 }}>
            Terjadi Gangguan Sistem
          </h1>
          <p style={{ fontSize: 14, color: "#5b6b7c", lineHeight: 1.6, marginBottom: 24 }}>
            {isStaleAction
              ? "Halaman ini memakai versi lama setelah pembaruan situs. Muat ulang halaman untuk memakai versi terbaru, lalu coba lagi."
              : "Maaf, terjadi gangguan sementara di server kami. Silakan coba lagi atau kembali ke Beranda."}
          </p>
          <button
            onClick={() => (isStaleAction ? window.location.reload() : reset())}
            style={{
              background: "#1B6B4A",
              color: "#fff",
              border: 0,
              borderRadius: 12,
              padding: "12px 22px",
              fontWeight: 700,
              fontSize: 14,
              cursor: "pointer",
            }}
          >
            {isStaleAction ? "Muat Ulang Halaman" : "Coba Lagi"}
          </button>
        </div>
      </body>
    </html>
  );
}
