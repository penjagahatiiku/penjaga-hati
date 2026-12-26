import Link from "next/link";
import type { ReactNode } from "react";
import { buttonClass } from "@/components/ui/Button";
import { inputClass } from "@/components/ui/Field";

/**
 * Kerangka halaman auth (PR-28 memakai token PR-27): satu kolom,
 * satu tombol utama, label permanen. Dipakai masuk, buat akun, lupa
 * kata sandi, atur ulang kata sandi, dan MFA.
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
          className="inline-flex min-h-[44px] items-center text-lg font-bold text-brand-strong"
        >
          Penjaga Hati
        </Link>
        <div className="mt-2 rounded-card border border-line bg-surface px-5 py-6 sm:px-8">
          <h1 className="text-2xl font-bold text-ink">{title}</h1>
          <p className="mt-2 text-base leading-relaxed text-muted">{intro}</p>
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-4 text-sm text-muted">
          PT Penjaga Hati Indonesia. Jam dukungan pelanggan menunggu keputusan pemilik.
        </p>
      </div>
    </main>
  );
}

export const authInputClass = inputClass;
export const authPrimaryButtonClass = buttonClass("primary", "w-full");
export const authSecondaryButtonClass = buttonClass("secondary", "min-h-[48px] w-full");
