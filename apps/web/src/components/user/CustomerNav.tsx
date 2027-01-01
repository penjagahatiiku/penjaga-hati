"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Home, LogOut, Plus, User } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

/**
 * Navigasi customer Arah B Segar Superapp: di HP tab bar bawah
 * melayang 5 tab berlabel teks dengan tombol tengah lingkaran hijau
 * Pesan (label tetap tampil, bukan ikon saja); di desktop kolom
 * samping kartu putih, item aktif hijau solid, tombol Pesan pil
 * hijau. Target sentuh minimum 48px.
 */
export default function CustomerNav() {
  const pathname = usePathname();

  const items = [
    { href: "/user/dashboard", label: "Beranda", icon: Home, active: pathname === "/user/dashboard" },
    {
      href: "/user/dashboard#pesanan-saya",
      label: "Pesanan",
      icon: ClipboardList,
      active: pathname.startsWith("/user/orders"),
    },
    { href: "/user/profile", label: "Profil", icon: User, active: pathname === "/user/profile" },
  ];

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // Navigasi keras: buang RSC/cache halaman terproteksi agar
    // detail pesanan tidak tetap tampil sesudah sesi berakhir.
    window.location.replace("/auth/login");
  }

  const tabClass = (active: boolean) =>
    `flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 rounded-tile px-1 text-sm font-bold lg:min-h-[52px] lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-base ${
      active
        ? "bg-brand-soft text-brand-strong lg:bg-brand lg:text-white"
        : "text-muted hover:bg-brand-tint hover:text-ink"
    }`;

  return (
    <nav
      aria-label="Menu customer"
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 shrink-0 lg:static lg:w-60"
    >
      <ul className="grid grid-cols-[repeat(5,minmax(0,1fr))] items-end gap-1 rounded-hero border border-line bg-surface p-1.5 shadow-[0_2px_12px_rgb(6_59_36/0.14)] lg:flex lg:flex-col lg:items-stretch lg:gap-1 lg:rounded-card lg:p-3 lg:shadow-none">
        <li className="min-w-0 lg:order-1">
          <Link
            href={items[0].href}
            aria-current={items[0].active ? "page" : undefined}
            className={tabClass(items[0].active)}
          >
            <Home size={22} strokeWidth={2} aria-hidden="true" />
            <span className="max-w-full truncate">{items[0].label}</span>
          </Link>
        </li>
        <li className="min-w-0 lg:order-2">
          <Link
            href={items[1].href}
            aria-current={items[1].active ? "page" : undefined}
            className={tabClass(items[1].active)}
          >
            <ClipboardList size={22} strokeWidth={2} aria-hidden="true" />
            <span className="max-w-full truncate">{items[1].label}</span>
          </Link>
        </li>
        <li className="min-w-0 lg:order-5 lg:mt-2">
          <Link
            href="/booking"
            className="flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 rounded-tile px-1 text-sm font-extrabold text-brand-strong lg:min-h-[52px] lg:flex-row lg:gap-2 lg:rounded-full lg:bg-brand lg:px-5 lg:text-base lg:text-white lg:hover:bg-brand-strong"
          >
            <span className="flex h-11 w-11 -translate-y-3 items-center justify-center rounded-full bg-brand text-white lg:h-auto lg:w-auto lg:translate-y-0 lg:bg-transparent">
              <Plus size={24} strokeWidth={2.5} aria-hidden="true" />
            </span>
            <span className="-mt-3 max-w-full truncate lg:mt-0">Pesan</span>
          </Link>
        </li>
        <li className="min-w-0 lg:order-3">
          <Link
            href={items[2].href}
            aria-current={items[2].active ? "page" : undefined}
            className={tabClass(items[2].active)}
          >
            <User size={22} strokeWidth={2} aria-hidden="true" />
            <span className="max-w-full truncate">{items[2].label}</span>
          </Link>
        </li>
        <li className="min-w-0 lg:order-4">
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 rounded-tile px-1 text-sm font-bold text-danger hover:bg-danger-soft lg:min-h-[52px] lg:flex-row lg:justify-start lg:gap-3 lg:px-4 lg:text-base"
          >
            <LogOut size={22} strokeWidth={2} aria-hidden="true" />
            <span className="max-w-full truncate">Keluar</span>
          </button>
        </li>
      </ul>
    </nav>
  );
}
