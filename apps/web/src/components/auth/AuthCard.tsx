import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";

/**
 * Kerangka halaman auth Arah B: kartu radius-card bertepi hijau
 * pekat di atas, judul ExtraBold, tombol pil, label permanen.
 * Dipakai masuk, buat akun, lupa kata sandi, atur ulang, MFA.
 */
export default function AuthCard({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="flex flex-1 items-start justify-center bg-page px-4 py-10 sm:items-center">
      <div className="w-full max-w-[440px]">
        <Link
          href="/"
          className="inline-flex min-h-[48px] items-center text-xl font-extrabold text-ink"
        >
          Penjaga&nbsp;<span className="text-brand-strong">Hati</span>
        </Link>
        <div className="mt-2 min-w-0 overflow-hidden rounded-card border border-line bg-brand pt-[6px]">
          <div className="bg-surface px-5 py-6 sm:px-8">
            <h1 className="text-[28px] leading-tight font-extrabold text-ink">{title}</h1>
            <p className="mt-2 text-base leading-relaxed text-muted">{intro}</p>
            <div className="mt-6">{children}</div>
          </div>
        </div>
        <p className="mt-4 text-base text-muted">
          PT Penjaga Hati Indonesia. Jam dukungan pelanggan menunggu keputusan pemilik.
        </p>
      </div>
    </main>
  );
}

export const authInputClass = inputClass;
export const authPrimaryButtonClass = buttonClass("primary", "w-full");
export const authSecondaryButtonClass = buttonClass("secondary", "min-h-[52px] w-full");
