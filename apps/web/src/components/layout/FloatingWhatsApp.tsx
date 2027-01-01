"use client";

import { usePathname } from "next/navigation";
import { waAdminHref } from "@/config/whatsapp";

/**
 * Tombol Hubungi Admin berlabel teks di halaman publik saja
 * (PR-28). Tanpa klaim jam layanan atau status online yang tidak
 * bisa ditunjuk sumbernya, tanpa popup dekoratif.
 */
const PUBLIC_PATHS = ["/", "/paket", "/cara-kerja", "/faq", "/tentang", "/syarat", "/privasi", "/refund"];

export default function FloatingWhatsApp() {
  const pathname = usePathname();
  if (!PUBLIC_PATHS.includes(pathname)) return null;

  return (
    <a
      href={waAdminHref("Halo Admin Penjaga Hati, saya ingin bertanya tentang layanan pendamping pasien.")}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 inline-flex min-h-[48px] items-center rounded-control border border-brand bg-surface px-5 text-base font-semibold text-brand-strong shadow-lg hover:bg-brand-soft"
    >
      Hubungi Admin
    </a>
  );
}
