/**
 * Primitif bersama redesign-v2 (hanya dipakai route preview /preview).
 * Token warna memakai @theme produksi: navy #1E3A5F, evergreen #16A34A, alpine #CA8A04.
 */
import type { ReactNode } from "react";

export function SampleNote() {
  return (
    <p
      data-sample="true"
      className="rounded-md border border-amber-300/70 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-900"
    >
      Contoh data — bukan data produksi. Ganti sebelum peluncuran.
    </p>
  );
}

export function Badge({
  children,
  tone = "slate",
}: {
  children: ReactNode;
  tone?: "slate" | "green" | "amber" | "red" | "blue";
}) {
  const map = {
    slate: "bg-slate-100 text-slate-700",
    green: "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-600/20",
    amber: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20",
    red: "bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20",
    blue: "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/20",
  } as const;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-semibold tabular-nums ${map[tone]}`}
    >
      {children}
    </span>
  );
}

export function Kpi({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <article
      className={`rounded-lg border p-5 ${
        accent
          ? "border-emerald-700/20 bg-emerald-50"
          : "border-slate-200 bg-white"
      }`}
    >
      <p className="text-sm font-medium text-slate-600">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-slate-600">{hint}</p> : null}
    </article>
  );
}
