"use client";

/**
 * Navigasi staf dan mitra Arah B Segar Superapp.
 * Desktop: sidebar putih, item aktif wadah brand-soft dengan batang
 * hijau terang dan teks brand-strong tebal, bukan warna saja.
 * Mobile: tab bar bawah berlabel teks, maksimal 5 slot. Menu selebihnya
 * masuk tombol "Lainnya" yang membuka lembar daftar menu, mengganti
 * strip geser horizontal lama yang menyembunyikan menu.
 * Semua menu existing dipertahankan; label pendek tab lewat shortLabel,
 * angka antrean di label tampil sebagai chip hitungan.
 */
import { useEffect, useState } from "react";
import Link from "next/link";

export type SideNavItem = {
  href: string;
  label: string;
  shortLabel?: string;
  active?: boolean;
};

function countOf(label: string): string | null {
  const match = label.match(/\((\d+)/);
  return match ? match[1] : null;
}

function shortOf(item: SideNavItem): string {
  if (item.shortLabel) return item.shortLabel;
  return item.label.replace(/\s*\(.*\)\s*$/, "").split(" ")[0];
}

function CountChip({ label, active }: { label: string; active?: boolean }) {
  const count = countOf(label);
  if (!count) return null;
  const urgent = /mendesak|tanpa mitra/.test(label);
  return (
    <span
      aria-label={`${count} menunggu`}
      className={`inline-flex min-h-[22px] min-w-[22px] items-center justify-center rounded-full px-1.5 text-[13px] font-extrabold ${
        urgent ? "bg-danger text-white" : active ? "bg-brand text-white" : "bg-brand-soft text-brand-strong"
      }`}
    >
      {count}
    </span>
  );
}

export function SideNav({ items, ariaLabel }: { items: SideNavItem[]; ariaLabel: string }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const hasMore = items.length > 5;
  const tabItems = hasMore ? items.slice(0, 4) : items;
  const moreItems = hasMore ? items.slice(4) : [];
  const moreActive = moreItems.some((item) => item.active);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  return (
    <>
      {/* Sidebar desktop */}
      <nav aria-label={ariaLabel} className="hidden w-60 shrink-0 lg:block">
        <div className="sticky top-6 rounded-card border border-line bg-surface p-3">
          <ul className="flex flex-col gap-1">
            {items.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={item.active ? "page" : undefined}
                  className={`relative flex min-h-[48px] items-center gap-2 rounded-tile py-2 pr-3 pl-4 text-base transition-colors ${
                    item.active
                      ? "bg-brand-soft font-extrabold text-brand-strong"
                      : "font-semibold text-ink hover:bg-brand-tint"
                  }`}
                >
                  {item.active ? (
                    <span aria-hidden="true" className="absolute top-2 bottom-2 left-1.5 w-1.5 rounded-full bg-brand" />
                  ) : null}
                  <span className="min-w-0 flex-1 leading-snug">{item.label.replace(/\s*\(.*\)\s*$/, "")}</span>
                  <CountChip label={item.label} active={item.active} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {/* Lembar menu Lainnya, mobile */}
      {moreOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Tutup daftar menu"
            className="absolute inset-0 h-full w-full bg-ink/40"
            onClick={() => setMoreOpen(false)}
          />
          <nav
            aria-label={`${ariaLabel}, menu lainnya`}
            className="absolute inset-x-3 bottom-24 max-h-[70dvh] overflow-y-auto rounded-card border border-line bg-surface p-3"
          >
            <p className="px-2 pt-1 pb-2 text-base font-extrabold text-ink">Menu Lainnya</p>
            <ul className="grid grid-cols-2 gap-2">
              {moreItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={item.active ? "page" : undefined}
                    onClick={() => setMoreOpen(false)}
                    className={`flex min-h-[52px] items-center gap-2 rounded-tile px-3 py-2 text-base leading-snug transition-colors ${
                      item.active
                        ? "bg-brand-soft font-extrabold text-brand-strong"
                        : "bg-page font-semibold text-ink hover:bg-brand-tint"
                    }`}
                  >
                    <span className="min-w-0 flex-1">{item.label.replace(/\s*\(.*\)\s*$/, "")}</span>
                    <CountChip label={item.label} active={item.active} />
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      ) : null}

      {/* Tab bar bawah mobile, berlabel, maksimal 5 slot */}
      <nav
        aria-label={ariaLabel}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul
          className="mx-auto grid max-w-[560px]"
          style={{ gridTemplateColumns: `repeat(${tabItems.length + (hasMore ? 1 : 0)}, minmax(0, 1fr))` }}
        >
          {tabItems.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={`relative flex min-h-[60px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center transition-colors ${
                  item.active ? "font-extrabold text-brand-strong" : "font-semibold text-muted hover:text-ink"
                }`}
              >
                {item.active ? (
                  <span aria-hidden="true" className="absolute top-0 h-1 w-10 rounded-b-full bg-brand" />
                ) : null}
                <span className="flex items-center gap-1 text-[13px] leading-tight">
                  {shortOf(item)}
                  <CountChip label={item.label} active={item.active} />
                </span>
              </Link>
            </li>
          ))}
          {hasMore ? (
            <li>
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((open) => !open)}
                className={`relative flex min-h-[60px] w-full flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-center transition-colors ${
                  moreActive || moreOpen ? "font-extrabold text-brand-strong" : "font-semibold text-muted hover:text-ink"
                }`}
              >
                {moreActive ? (
                  <span aria-hidden="true" className="absolute top-0 h-1 w-10 rounded-b-full bg-brand" />
                ) : null}
                <span aria-hidden="true" className="flex gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                </span>
                <span className="text-[13px] leading-tight">Lainnya</span>
              </button>
            </li>
          ) : null}
        </ul>
      </nav>
    </>
  );
}
