"use client";

/**
 * Tautan lewati navigasi bersama (audit UI 31 Des 2026, pola E.6:
 * skip-link tidak ada di mana pun). Dipasang sekali di root layout.
 * Target dicari saat klik — #konten-utama bila ada, kalau tidak elemen
 * <main> pertama, terakhir <h1> pertama — jadi halaman yang belum
 * memberi id pada main tetap terlewati navigasinya tanpa harus
 * mengubah tiap halaman. Tersembunyi sampai menerima fokus keyboard.
 */
export function SkipLink() {
  const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
    const target =
      document.getElementById("konten-utama") ??
      document.querySelector("main") ??
      document.querySelector("h1");
    if (!target) return;
    event.preventDefault();
    if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
    target.focus({ preventScroll: true });
    target.scrollIntoView();
  };

  return (
    <a
      href="#konten-utama"
      onClick={handleClick}
      className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[60] focus:rounded-control focus:bg-brand focus:px-5 focus:py-3 focus:text-base focus:font-semibold focus:text-white"
    >
      Lewati ke konten utama
    </a>
  );
}
