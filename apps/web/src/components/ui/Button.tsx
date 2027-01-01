import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * Tombol bersama Arah B Segar Superapp.
 * Utama: pil hijau terang, teks putih, tinggi minimum 52px, satu per layar.
 * Aksen: pil kuning teks hijau pekat, hanya tombol pesan header desktop.
 * Sekunder: hijau lembut untuk kembali, batal, lihat detail, 44px.
 * Bahaya: teks dan garis danger untuk batal pesanan, tolak, suspend,
 * hapus, selalu dipasangkan konfirmasi yang menyebut akibatnya.
 * Label selalu kata kerja persis, bukan "Klik di sini".
 */
export type ButtonVariant = "primary" | "accent" | "secondary" | "danger";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary:
    "min-h-[52px] bg-brand px-6 text-white hover:bg-brand-strong disabled:bg-muted",
  accent:
    "min-h-[52px] bg-accent px-6 text-brand-deep hover:brightness-95 disabled:bg-muted",
  secondary:
    "min-h-[44px] bg-brand-tint px-5 text-brand-strong hover:bg-brand-soft",
  danger:
    "min-h-[44px] border border-danger bg-surface px-5 text-danger hover:bg-danger-soft",
};

export function buttonClass(variant: ButtonVariant = "primary", extra = "") {
  return `inline-flex items-center justify-center gap-2 rounded-full text-base font-bold active:scale-[0.98] transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60 ${VARIANT_CLASS[variant]} ${extra}`;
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
