import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Tombol bersama Arah A Klinik Tenang (PR-27, Bagian 5.3).
 * Utama: brand pekat, teks putih, tinggi minimum 48px, satu per layar.
 * Sekunder: garis tepi untuk kembali, batal, lihat detail, 44px.
 * Bahaya: teks dan garis danger untuk batal pesanan, tolak, suspend,
 * hapus, selalu dipasangkan konfirmasi yang menyebut akibatnya.
 * Label selalu kata kerja persis, bukan "Klik di sini".
 */
export type ButtonVariant = "primary" | "secondary" | "danger";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    "min-h-[48px] bg-brand px-6 text-white hover:bg-brand-strong disabled:bg-muted",
  secondary:
    "min-h-[44px] border border-line bg-surface px-5 text-ink hover:bg-brand-soft",
  danger:
    "min-h-[44px] border border-danger bg-surface px-5 text-danger hover:bg-danger-soft",
};

export function buttonClass(variant: ButtonVariant = "primary", extra = "") {
  return `inline-flex items-center justify-center gap-2 rounded-control text-base font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${VARIANT_CLASS[variant]} ${extra}`;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  children: ReactNode;
};

export function Button({ variant = "primary", className = "", type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass(variant, className)} {...rest} />;
}

export function ButtonLink({
  href,
  variant = "primary",
  className = "",
  children,
  external = false,
}: {
  href: string;
  variant?: ButtonVariant;
  className?: string;
  children: ReactNode;
  external?: boolean;
}) {
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={buttonClass(variant, className)}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  );
}
