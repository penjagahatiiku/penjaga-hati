"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";

/**
 * Navigasi customer berlabel teks (PR-29, Bagian 6.2): Beranda,
 * Pesanan Saya, Profil Saya, Keluar. Di HP baris tautan berlabel,
 * di desktop kolom samping. Target sentuh minimum 44px.
 */
export default function CustomerNav() {
  const pathname = usePathname();

  const items = [
    { href: "/user/dashboard", label: "Beranda", active: pathname === "/user/dashboard" },
    {
      href: "/user/dashboard#pesanan-saya",
      label: "Pesanan Saya",
      active: pathname.startsWith("/user/orders"),
    },
    { href: "/user/profile", label: "Profil Saya", active: pathname === "/user/profile" },
  ];

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // Navigasi keras: buang RSC/cache halaman terproteksi agar
    // detail pesanan tidak tetap tampil sesudah sesi berakhir.
    window.location.replace("/auth/login");
  }

  const itemClass = (active: boolean) =>
    `flex min-h-[44px] items-center rounded-control border-l-4 px-4 text-base whitespace-nowrap lg:whitespace-normal ${
      active
        ? "border-brand bg-brand-soft font-bold text-brand-strong"
        : "border-transparent font-medium text-ink hover:bg-brand-soft"
    }`;

  return (
    <nav aria-label="Menu customer" className="w-full shrink-0 lg:w-56">
      <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {items.map((item) => (
          <li key={item.label} className="shrink-0 lg:shrink">
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={itemClass(item.active)}
            >
              {item.label}
            </Link>
          </li>
        ))}
        <li className="shrink-0 lg:shrink">
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-[44px] items-center rounded-control border-l-4 border-transparent px-4 text-base font-medium whitespace-nowrap text-danger hover:bg-danger-soft lg:w-full lg:whitespace-normal"
          >
            Keluar
          </button>
        </li>
      </ul>
    </nav>
  );
}
