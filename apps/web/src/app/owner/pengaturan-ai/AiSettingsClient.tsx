"use client";

import { useState, useTransition } from "react";
import { Bot, Save, Plug, Eye, EyeOff, ShieldCheck, Loader2, AlertTriangle } from "lucide-react";
import { toast } from "@/utils/toast";
import { saveAiSettingsAction, testAiConnectionAction, type AiSettingsView } from "./actions";

interface Props {
  initial: AiSettingsView;
  loadError?: string;
}

const PRESETS = [
  { label: "OpenAI", url: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { label: "Groq", url: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
  { label: "OpenRouter", url: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini" },
];

export default function AiSettingsClient({ initial, loadError }: Props) {
  const [providerName, setProviderName] = useState(initial.providerName);
  const [baseUrl, setBaseUrl] = useState(initial.baseUrl);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState(initial.model);
  const [systemPrompt, setSystemPrompt] = useState(initial.systemPrompt);
  const [isEnabled, setIsEnabled] = useState(initial.isEnabled);
  const [configured, setConfigured] = useState(initial.configured);
  const [maskedKey, setMaskedKey] = useState(initial.maskedKey);

  const [saving, startSaving] = useTransition();
  const [testing, setTesting] = useState(false);

  const handleSave = () => {
    startSaving(async () => {
      const res = await saveAiSettingsAction({
        providerName,
        baseUrl,
        apiKey,
        model,
        systemPrompt,
        isEnabled,
      });
      if (res.success) {
        toast.success("Tersimpan", res.message);
        if (apiKey) {
          setConfigured(true);
          setMaskedKey(`${apiKey.slice(0, 3)}…${apiKey.slice(-4)}`);
          setApiKey("");
        }
      } else {
        toast.error("Gagal menyimpan", res.error);
      }
    });
  };

  const handleTest = async () => {
    setTesting(true);
    const res = await testAiConnectionAction();
    setTesting(false);
    if (res.success) toast.success("Koneksi berhasil", res.message);
    else toast.error("Koneksi gagal", res.error);
  };

  if (loadError) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 flex gap-4">
        <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
        <div>
          <h2 className="font-bold text-amber-900">Konfigurasi belum bisa dimuat</h2>
          <p className="text-sm text-amber-800 mt-1">{loadError}</p>
          <p className="text-xs text-amber-700 mt-3 font-mono bg-amber-100 rounded-lg px-3 py-2 inline-block">
            supabase db push
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Penjelasan keamanan */}
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 flex gap-4">
        <ShieldCheck className="w-6 h-6 text-emerald-700 shrink-0" />
        <div className="text-sm text-emerald-900 leading-relaxed">
          <p className="font-bold">API key disimpan aman di server</p>
          <p className="mt-1 text-emerald-800">
            Kunci hanya dipakai oleh Edge Function <code className="font-mono text-xs">pina-care</code> saat
            memanggil penyedia AI. Aplikasi mobile tidak pernah menerima kunci ini, dan halaman ini pun hanya
            menampilkannya dalam bentuk bertopeng.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col gap-5">
        {/* Status */}
        <div className="flex items-center justify-between pb-5 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-slate-900 flex items-center justify-center">
              <Bot className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="font-bold text-slate-900">PINA Care</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {configured ? (
                  <>
                    Kunci tersimpan: <span className="font-mono">{maskedKey}</span>
                  </>
                ) : (
                  "Belum dikonfigurasi"
                )}
              </p>
            </div>
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <span className="text-sm font-semibold text-slate-700">
              {isEnabled ? "Aktif" : "Nonaktif"}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={isEnabled}
              aria-label="Aktifkan asisten PINA Care"
              onClick={() => setIsEnabled((v) => !v)}
              className={`relative w-12 h-6.5 rounded-full transition-colors ${
                isEnabled ? "bg-emerald-500" : "bg-slate-300"
              }`}
              style={{ height: 26 }}
            >
              <span
                className={`absolute top-1 w-5 h-5 rounded-full bg-white shadow transition-all ${
                  isEnabled ? "left-6" : "left-1"
                }`}
              />
            </button>
          </label>
        </div>

        {/* Preset cepat */}
        <div>
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Preset cepat</p>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => {
                  setBaseUrl(p.url);
                  setModel(p.model);
                  setProviderName(p.label);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <Field label="Nama penyedia (opsional)" hint="Label untuk memudahkan Anda mengenali konfigurasi.">
          <input
            id="ai-provider"
            value={providerName}
            onChange={(e) => setProviderName(e.target.value)}
            placeholder="mis. AI Internal PINA"
            className="input"
          />
        </Field>

        <Field label="Base URL" hint="Endpoint kompatibel OpenAI, tanpa /chat/completions. Wajib HTTPS.">
          <input
            id="ai-base-url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="https://api.penyedia-ai.com/v1"
            className="input font-mono text-sm"
          />
        </Field>

        <Field
          label="API Key"
          hint={configured ? "Biarkan kosong bila tidak ingin mengganti kunci yang tersimpan." : "Wajib diisi."}
        >
          <div className="relative">
            <input
              id="ai-api-key"
              type={showKey ? "text" : "password"}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={configured ? "••••••••  (tidak diubah)" : "sk-..."}
              autoComplete="off"
              className="input font-mono text-sm pr-11"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              aria-label={showKey ? "Sembunyikan API key" : "Tampilkan API key"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </Field>

        <Field label="Model" hint="Nama model sesuai penyedia.">
          <input
            id="ai-model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder="gpt-4o-mini"
            className="input font-mono text-sm"
          />
        </Field>

        <Field
          label="System prompt (opsional)"
          hint="Kosongkan untuk memakai prompt bawaan yang sudah memuat pengaman medis (bukan diagnosis, arahkan ke 119 saat darurat)."
        >
          <textarea
            id="ai-system-prompt"
            value={systemPrompt}
            onChange={(e) => setSystemPrompt(e.target.value)}
            rows={6}
            placeholder="Biarkan kosong untuk memakai prompt bawaan."
            className="input text-sm leading-relaxed"
          />
        </Field>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white font-bold text-sm hover:bg-slate-800 disabled:opacity-60 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Simpan Konfigurasi
          </button>

          <button
            type="button"
            onClick={handleTest}
            disabled={testing || !configured}
            title={!configured ? "Simpan konfigurasi terlebih dahulu" : undefined}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 text-slate-800 font-bold text-sm hover:bg-slate-50 disabled:opacity-50 transition-colors"
          >
            {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plug className="w-4 h-4" />}
            Tes Koneksi
          </button>
        </div>
      </div>

      <style jsx>{`
        .input {
          width: 100%;
          border-radius: 0.75rem;
          border: 1px solid #e2e8f0;
          padding: 0.7rem 0.9rem;
          color: #0f172a;
          outline: none;
          transition: border-color 0.15s, box-shadow 0.15s;
        }
        .input:focus {
          border-color: #10b981;
          box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.15);
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-sm font-bold text-slate-800">{label}</label>
      {children}
      {hint && <p className="text-xs text-slate-500 leading-relaxed">{hint}</p>}
    </div>
  );
}
