import Link from "next/link";

/**
 * Navigasi dashboard berlabel teks selalu (PR-27, Bagian 5.5), bukan
 * ikon saja. Di HP menjadi baris tautan berlabel yang bisa digulir
 * mendatar di dalam nav-nya sendiri, halaman tidak gulir horizontal.
 * Target sentuh minimum 44px, penanda aktif garis dan latar dan teks
 * tebal, bukan warna saja.
 */
export type SideNavItem = {
  href: string;
  label: string;
  active?: boolean;
};

export function SideNav({ items, ariaLabel }: { items: SideNavItem[]; ariaLabel: string }) {
  return (
    <nav aria-label={ariaLabel} className="w-full shrink-0 lg:w-56">
      <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {items.map((item) => (
          <li key={item.href} className="shrink-0 lg:shrink">
            <Link
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={`flex min-h-[44px] items-center rounded-control border-l-4 px-4 text-base whitespace-nowrap lg:whitespace-normal ${
                item.active
                  ? "border-brand bg-brand-soft font-bold text-brand-strong"
                  : "border-transparent font-medium text-ink hover:bg-brand-soft"
              }`}
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
