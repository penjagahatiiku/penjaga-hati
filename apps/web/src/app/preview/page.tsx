"use client";

/**
 * Route preview publik (tanpa login) untuk meninjau redesign-v2.
 * Sumber komponen: redesign-v2/web/* dan redesign-v2/web/mitra/MitraOnlineCard.tsx.
 * Semua layar memakai data contoh (data-sample), bukan data produksi.
 */
import { useState } from "react";
import DashboardPelanggan from "../../../../../redesign-v2/web/pelanggan/DashboardPelanggan";
import DashboardMitra from "../../../../../redesign-v2/web/mitra/DashboardMitra";
import DaftarPesananMitra from "../../../../../redesign-v2/web/mitra/DaftarPesananMitra";
import DashboardAdmin from "../../../../../redesign-v2/web/admin/DashboardAdmin";
import DashboardOwner from "../../../../../redesign-v2/web/owner/DashboardOwner";
import { MobilePelangganPreview, MobileMitraPreview } from "./MobilePreview";

type TabId =
  | "web-pelanggan"
  | "web-mitra"
  | "web-mitra-pesanan"
  | "web-admin"
  | "web-owner"
  | "mobile-pelanggan"
  | "mobile-mitra";

const TABS: { id: TabId; label: string }[] = [
  { id: "web-pelanggan", label: "Web · Pelanggan" },
  { id: "web-mitra", label: "Web · Mitra" },
  { id: "web-mitra-pesanan", label: "Web · Mitra Pesanan" },
  { id: "web-admin", label: "Web · Admin" },
  { id: "web-owner", label: "Web · Owner" },
  { id: "mobile-pelanggan", label: "Mobile · Pelanggan" },
  { id: "mobile-mitra", label: "Mobile · Mitra" },
];

export default function PreviewPage() {
  const [tab, setTab] = useState<TabId>("web-pelanggan");

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-2 px-4 py-3">
          <p className="mr-2 text-sm font-bold">Preview Redesign v2</p>
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-pressed={tab === t.id}
              className={`min-h-10 rounded-md px-3 text-xs font-semibold transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                tab === t.id
                  ? "bg-slate-900 text-white"
                  : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        {tab === "web-pelanggan" ? <DashboardPelanggan /> : null}
        {tab === "web-mitra" ? <DashboardMitra /> : null}
        {tab === "web-mitra-pesanan" ? <DaftarPesananMitra /> : null}
        {tab === "web-admin" ? <DashboardAdmin /> : null}
        {tab === "web-owner" ? <DashboardOwner /> : null}
        {tab === "mobile-pelanggan" ? (
          <div className="flex justify-center px-4 py-8">
            <MobilePelangganPreview />
          </div>
        ) : null}
        {tab === "mobile-mitra" ? (
          <div className="flex justify-center px-4 py-8">
            <MobileMitraPreview />
          </div>
        ) : null}
      </div>
    </div>
  );
}
