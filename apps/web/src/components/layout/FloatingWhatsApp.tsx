"use client";

import { usePathname } from "next/navigation";
import { waAdminHref } from "@/config/whatsapp";
import { MessageCircle } from "lucide-react";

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
      aria-label="Hubungi Admin lewat WhatsApp"
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 inline-flex min-h-[52px] min-w-[52px] items-center justify-center gap-2 rounded-full border border-brand bg-surface px-4 text-base font-semibold text-brand-strong shadow-lg hover:bg-brand-soft sm:rounded-control sm:px-5"
    >
      <MessageCircle size={22} aria-hidden="true" />
      <span className="hidden sm:inline">Hubungi Admin</span>
    </a>
  );
}
