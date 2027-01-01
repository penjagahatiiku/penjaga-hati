"use client";

/**
 * Kerangka staf bersama admin dan owner (PR-31/32): navigasi
 * berlabel teks selalu lewat SideNav PR-27, tanpa gradasi, tanpa
 * ikon saja. Hak akses tetap dijaga RoleGuard pemanggil.
 */
import { ReactNode, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { SideNav, type SideNavItem } from "@/components/ui/SideNav";
import { Button } from "@/components/ui/Button";

export default function StaffShell({
  title,
  homeHref,
  items,
  children,
}: {
  title: string;
  homeHref: string;
  items: Omit<SideNavItem, "active">[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [profile, setProfile] = useState<{ name: string; email: string; avatarUrl: string | null } | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { createClient } = await import("@/utils/supabase/client");
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user || !alive) return;
      const { data: row } = await supabase
        .from("users")
        .select("full_name, email, avatar_url")
        .eq("id", user.id)
        .maybeSingle();
      if (!alive) return;
      setProfile({
        name: row?.full_name || user.email || title,
        email: row?.email || user.email || "",
        avatarUrl: row?.avatar_url ?? null,
      });
    })();
    return () => {
      alive = false;
    };
  }, [title]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    const { createClient } = await import("@/utils/supabase/client");
    await createClient().auth.signOut();
    router.push("/auth/login");
    router.refresh();
  };

  const initials = (profile?.name ?? "PH")
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const navItems = items.map((item) => ({
    ...item,
    active: pathname === item.href || pathname.startsWith(`${item.href}/`),
  }));

  return (
    <div className="min-h-screen bg-page text-ink">
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link href={homeHref} className="flex min-h-[44px] items-center gap-3">
            <span className="relative h-11 w-11 shrink-0 rounded-tile bg-brand-soft p-1">
              <Image src="/logo.png" alt="" fill className="object-contain" />
            </span>
            <span>
              <span className="block text-base font-extrabold leading-tight">Penjaga Hati</span>
              <span className="block text-[13px] text-muted">{title}</span>
            </span>
          </Link>
          <div className="ml-auto flex items-center gap-3">
            {profile?.avatarUrl ? (
              <span className="relative h-10 w-10 overflow-hidden rounded-full">
                <Image src={profile.avatarUrl} alt="" fill sizes="40px" className="object-cover" />
              </span>
            ) : (
              <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-soft text-sm font-bold text-brand-strong">
                {initials}
              </span>
            )}
            <span className="hidden sm:block">
              <span className="block text-sm font-bold leading-tight">{profile?.name ?? title}</span>
              <span className="block text-[13px] text-muted">{profile?.email}</span>
            </span>
            <Button variant="secondary" onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? "Keluar..." : "Keluar"}
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[1280px] flex-col gap-6 px-4 pt-5 pb-28 sm:px-6 lg:flex-row lg:px-8 lg:pb-8">
        <SideNav items={navItems} ariaLabel={`Navigasi ${title.toLowerCase()}`} />
        <main id="konten-utama" tabIndex={-1} className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
