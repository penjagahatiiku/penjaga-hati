import { getAiSettingsAction, type AiSettingsView } from "./actions";
import AiSettingsClient from "./AiSettingsClient";

export const revalidate = 0; // Selalu tampilkan konfigurasi terkini.

const EMPTY: AiSettingsView = {
  configured: false,
  providerName: "",
  baseUrl: "",
  model: "gpt-4o-mini",
  systemPrompt: "",
  isEnabled: true,
  maskedKey: "",
  updatedAt: null,
};

export default async function OwnerAiSettingsPage() {
  const res = await getAiSettingsAction();

  return (
    <div className="p-6 lg:p-8 flex flex-col gap-8 max-w-3xl mx-auto">
      <div>
        <h1 className="text-3xl font-black text-brand-navy tracking-tight">Pengaturan AI</h1>
        <p className="text-slate-500 text-sm mt-1">
          Atur penyedia AI untuk asisten <strong>PINA Care</strong> di aplikasi mobile.
        </p>
      </div>

      <AiSettingsClient
        initial={res.success ? res.data : EMPTY}
        loadError={res.success ? undefined : res.error}
      />
    </div>
  );
}
