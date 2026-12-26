"use client";

import { useEffect } from "react";
import * as Sentry from "@sentry/nextjs";
import { Button, ButtonLink } from "@/components/ui/Button";

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function Error({ error, reset }: ErrorProps) {
  useEffect(() => {
    // Error pengguna dilaporkan ke Sentry, tidak hanya console.
    Sentry.captureException(error, { tags: { boundary: "app-error" } });
    console.error("Global app error caught:", error);
  }, [error]);

  // Skew build: klien lama mengirim Server Action ID ke build baru.
  // reset() tidak cukup, halaman harus dimuat ulang penuh dari server.
  const isStaleAction = /Server Action/i.test(error.message) || Boolean(error.digest);

  return (
    <main className="flex flex-1 items-start justify-center bg-page px-4 py-16">
      <div className="w-full max-w-[640px] rounded-card border border-line bg-surface px-5 py-8 sm:px-8">
        <h1 className="text-2xl font-bold text-ink">Terjadi Gangguan</h1>
        <p className="mt-3 text-base leading-relaxed text-muted">
          {isStaleAction
            ? "Halaman ini memakai versi lama setelah pembaruan situs. Muat ulang halaman untuk memakai versi terbaru, lalu coba lagi."
            : "Ada gangguan sementara di server kami. Coba lagi, atau kembali ke beranda. Bila pesanan Anda sedang berjalan, statusnya tidak berubah oleh gangguan ini."}
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Button
            className="flex-1"
            onClick={() => (isStaleAction ? window.location.reload() : reset())}
          >
            {isStaleAction ? "Muat Ulang Halaman" : "Coba Lagi"}
          </Button>
          <ButtonLink href="/" variant="secondary" className="flex-1">
            Kembali ke Beranda
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
