/**
 * Menu profil berlabel teks (PR-29): Profil Saya, Keamanan,
 * Notifikasi. Target sentuh minimum 44px.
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
      <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
        {TABS.map((tab) => (
          <li key={tab.key} className="shrink-0 lg:shrink">
            <button
              type="button"
              onClick={() => setActiveTab(tab.key)}
              aria-current={activeTab === tab.key ? "page" : undefined}
              className={`flex min-h-[44px] w-full items-center rounded-control border-l-4 px-4 text-base whitespace-nowrap lg:whitespace-normal ${
                activeTab === tab.key
                  ? "border-brand bg-brand-soft font-bold text-brand-strong"
                  : "border-transparent font-medium text-ink hover:bg-brand-soft"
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
