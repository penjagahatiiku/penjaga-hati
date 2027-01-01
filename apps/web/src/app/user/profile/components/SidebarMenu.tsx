/**
 * Menu profil Arah B berlabel teks: pil tab di HP, kolom ubin di
 * desktop, aktif hijau solid. Target sentuh minimum 48px.
 */
const TABS = [
  { key: "profile", label: "Profil Saya" },
  { key: "security", label: "Keamanan" },
  { key: "notifications", label: "Notifikasi" },
];

export default function SidebarMenu({
  activeTab,
  setActiveTab,
}: {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}) {
  return (
    <nav aria-label="Menu profil" className="w-full shrink-0 lg:w-56">
      <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:rounded-card lg:border lg:border-line lg:bg-surface lg:p-3 lg:pb-3">
        {TABS.map((tab) => (
          <li key={tab.key} className="shrink-0 lg:shrink">
            <button
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-current={activeTab === tab.key ? "page" : undefined}
              className={`flex min-h-[48px] w-full items-center rounded-full px-5 text-base whitespace-nowrap lg:min-h-[52px] lg:rounded-tile lg:px-4 lg:whitespace-normal ${
                activeTab === tab.key
                  ? "bg-brand font-extrabold text-white"
                  : "bg-surface font-bold text-ink hover:bg-brand-tint lg:bg-transparent"
              }`}
            >
              {tab.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
