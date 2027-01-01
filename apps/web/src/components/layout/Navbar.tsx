"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { ChevronDown, Menu, X } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { buttonClass } from "@/components/ui/Button";

/**
 * Navbar publik Arah B Segar Superapp: header putih, menu pil
 * berlabel teks, tombol Pesan kuning aksen di desktop (satu-satunya
 * kuning di header), menu mobile ubin besar berlabel. Ditutup
 * Escape, target sentuh minimum 44px. Tanpa gradasi/kaca buram.
 */
const NAV_LINKS = [
  { href: "/", label: "Beranda" },
  { href: "/paket", label: "Paket dan Harga" },
  { href: "/cara-kerja", label: "Cara Kerja" },
  { href: "/faq", label: "FAQ" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [userName, setUserName] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const supabase = createClient();
    async function loadUser() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (session?.user) {
        setUser(session.user);
        const { data } = await supabase
          .from("users")
          .select("role, full_name")
          .eq("id", session.user.id)
          .single();
        setRole(data?.role ?? null);
        setUserName(data?.full_name || session.user.email?.split("@")[0] || "Pengguna");
      }
      setLoading(false);
    }
    loadUser();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setUser(null);
        setRole(null);
        setUserName("");
      } else {
        setUser(session.user);
      }
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setAccountOpen(false);
      }
    }
    function onClick(event: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, []);

  const dashboardHref =
    role === "owner"
      ? "/owner/dashboard"
      : role === "admin"
        ? "/admin/dashboard"
        : role === "mitra"
          ? "/mitra/dashboard"
          : "/user/dashboard";
  const dashboardLabel =
    role === "owner" || role === "admin" || role === "mitra" ? "Dashboard" : "Pesanan Saya";

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    setMenuOpen(false);
    setAccountOpen(false);
    // Navigasi keras: buang RSC/cache halaman terproteksi agar
    // detail pesanan tidak tetap tampil sesudah sesi berakhir.
    window.location.replace("/auth/login");
  }

  const linkClass = (href: string) =>
    `flex min-h-[44px] items-center rounded-full px-4 text-base ${
      pathname === href
        ? "bg-brand-soft font-extrabold text-brand-strong"
        : "font-semibold text-ink hover:bg-brand-tint"
    }`;

  const mobileLinkClass = (href: string) =>
    `flex min-h-[52px] items-center rounded-tile px-4 text-base ${
      pathname === href
        ? "bg-brand-soft font-extrabold text-brand-strong"
        : "bg-page font-bold text-ink hover:bg-brand-tint"
    }`;

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 w-full max-w-[1120px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-h-[44px] min-w-0 shrink items-center gap-2">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-brand-soft">
            <Image src="/icon.png" alt="" width={32} height={32} priority />
          </span>
          <span className="truncate text-lg font-extrabold text-ink">
            Penjaga <span className="text-brand-strong">Hati</span>
          </span>
        </Link>

        <nav aria-label="Navigasi utama" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={linkClass(link.href)}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <Link href="/booking" className={buttonClass("accent", "px-5")}>
            Pesan Pendamping
          </Link>
          {loading ? (
            <span role="status" className="px-3 text-base text-muted">
              Memuat akun
            </span>
          ) : user ? (
            <div className="relative" ref={accountRef}>
              <button
                type="button"
                onClick={() => setAccountOpen((open) => !open)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                className="flex min-h-[48px] items-center gap-2 rounded-full border border-line bg-surface px-4 text-base font-bold text-ink hover:bg-brand-tint"
              >
                <span className="max-w-[140px] truncate">{userName}</span>
                <ChevronDown size={16} aria-hidden="true" />
              </button>
              {accountOpen ? (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-card border border-line bg-surface p-2"
                >
                  <p className="border-b border-line px-4 py-2 text-base text-muted">
                    Masuk sebagai
                    <span className="block truncate font-semibold text-ink">{user.email}</span>
                  </p>
                  <Link href={dashboardHref} onClick={() => setAccountOpen(false)} className={linkClass(dashboardHref)}>
                    {dashboardLabel}
                  </Link>
                  {role === "user" || !role ? (
                    <Link href="/user/profile" onClick={() => setAccountOpen(false)} className={linkClass("/user/profile")}>
                      Profil Saya
                    </Link>
                  ) : null}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-[48px] w-full items-center rounded-tile px-4 text-left text-base font-bold text-danger hover:bg-danger-soft"
                  >
                    Keluar
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              <Link href="/auth/login" className={linkClass("/auth/login")}>
                Masuk
              </Link>
              <Link href="/auth/register" className={buttonClass("secondary")}>
                Daftar
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((open) => !open)}
          aria-expanded={menuOpen}
          aria-label={menuOpen ? "Tutup menu" : "Buka menu"}
          className="flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center gap-1 rounded-full border border-line bg-surface px-4 text-base font-bold text-ink hover:bg-brand-tint lg:hidden"
        >
          {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          Menu
        </button>
      </div>

      {menuOpen ? (
        <nav aria-label="Menu" className="border-t border-line bg-surface lg:hidden">
          <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-2 px-4 py-3 sm:px-6">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={pathname === link.href ? "page" : undefined}
                onClick={() => setMenuOpen(false)}
                className={mobileLinkClass(link.href)}
              >
                {link.label}
              </Link>
            ))}
            <Link
              href="/booking"
              onClick={() => setMenuOpen(false)}
              className={buttonClass("primary", "mt-2 w-full")}
            >
              Pesan Pendamping
            </Link>
            {loading ? (
              <p role="status" className="px-3 py-2 text-base text-muted">
                Memuat akun
              </p>
            ) : user ? (
              <>
                <Link href={dashboardHref} onClick={() => setMenuOpen(false)} className={mobileLinkClass(dashboardHref)}>
                  {dashboardLabel}
                </Link>
                {role === "user" || !role ? (
                  <Link href="/user/profile" onClick={() => setMenuOpen(false)} className={mobileLinkClass("/user/profile")}>
                    Profil Saya
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-[52px] items-center rounded-tile bg-page px-4 text-left text-base font-bold text-danger hover:bg-danger-soft"
                >
                  Keluar
                </button>
              </>
            ) : (
              <div className="mt-2 flex flex-col gap-2">
                <Link href="/auth/login" onClick={() => setMenuOpen(false)} className={buttonClass("secondary", "w-full")}>
                  Masuk
                </Link>
                <Link href="/auth/register" onClick={() => setMenuOpen(false)} className={buttonClass("secondary", "w-full")}>
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
