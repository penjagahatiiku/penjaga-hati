"use client";

/**
 * Kerangka mitra web (PR-30, Bagian 6.3): navigasi berlabel teks
 * selalu, bukan ikon saja. Urutan menu sama dengan app mobile:
 * Beranda, Tawaran dan Tugas, Jadwal, Pendapatan, Notifikasi,
 * Riwayat, Profil. Hak akses tidak diubah.
 */
import { ReactNode, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { toast } from "@/utils/toast";
import { getMitraLayoutAuthAction } from "./layout-actions";
import { SideNav } from "@/components/ui/SideNav";
import { Button } from "@/components/ui/Button";
import { LoadingState } from "@/components/ui/States";

export default function MitraLayout({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [userData, setUserData] = useState<{
    full_name: string;
    is_verified: boolean;
    is_available?: boolean;
    avatar_url?: string | null;
  } | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/auth/login");
    router.refresh();
  };

  useEffect(() => {
    const fetchUser = async () => {
      setLoading(true);
      try {
        const res = await getMitraLayoutAuthAction();
        if (!res.success || !res.userData) {
          if (res.error === "Bukan mitra") {
            toast.error("Akses ditolak", "Halaman ini khusus untuk mitra.");
          } else if (res.error === "Profil mitra tidak ditemukan") {
            toast.error("Profil mitra tidak ditemukan", "Hubungi admin Penjaga Hati.");
          }
          router.push("/auth/login");
          return;
        }
        setUserData(res.userData);
        setPendingCount(res.pendingCount || 0);
        setAuthorized(true);
      } catch {
        router.push("/auth/login");
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, [pathname, router]);

  const menuItems = [
    { href: "/mitra/dashboard", label: "Beranda", shortLabel: "Beranda" },
    {
      href: "/mitra/pesanan",
      label: pendingCount > 0 ? `Tawaran dan Tugas (${pendingCount} tawaran)` : "Tawaran dan Tugas",
      shortLabel: "Tugas",
    },
    { href: "/mitra/jadwal", label: "Jadwal Saya", shortLabel: "Jadwal" },
    { href: "/mitra/pendapatan", label: "Pendapatan", shortLabel: "Pendapatan" },
    { href: "/mitra/notifikasi", label: "Notifikasi" },
    { href: "/mitra/riwayat", label: "Riwayat" },
    { href: "/mitra/profil", label: "Profil Saya" },
  ].map((item) => ({
    ...item,
    active: pathname === item.href || pathname.startsWith(`${item.href}/`),
  }));

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1280px] px-4 py-8 sm:px-6 lg:px-8">
        <LoadingState label="Memuat data mitra" />
      </div>
    );
  }
  if (!authorized) return null;

  const initials = (userData?.full_name ?? "M")
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/mitra/dashboard" className="flex min-h-[44px] items-center gap-3">
            <span className="relative h-11 w-11 shrink-0 rounded-tile bg-brand-soft p-1">
              <Image src="/logo.png" alt="" fill className="object-contain" />
            </span>
            <span>
              <span className="block text-base font-extrabold leading-tight">Penjaga Hati</span>
              <span className="block text-[13px] text-muted">Portal Mitra</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-3">
            {userData?.avatar_url ? (
              <span className="relative h-10 w-10 overflow-hidden rounded-full">
                <Image src={userData.avatar_url} alt="" fill sizes="40px" className="object-cover" />
              </span>
            ) : (
              <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">
                {initials}
              </span>
            )}
            <span className="hidden sm:block">
              <span className="block text-sm font-bold leading-tight">{userData?.full_name}</span>
              <span className="block text-[13px] text-muted">
                {userData?.is_verified ? "Mitra terverifikasi" : "Menunggu verifikasi"} ·{" "}
                {userData?.is_available ? "Tersedia" : "Tidak tersedia"}
              </span>
            </span>
            <Button variant="secondary" onClick={handleLogout}>Keluar</Button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 pt-5 pb-28 sm:px-6 lg:flex-row lg:px-8 lg:pb-8">
        <SideNav items={menuItems} ariaLabel="Navigasi mitra" />
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
