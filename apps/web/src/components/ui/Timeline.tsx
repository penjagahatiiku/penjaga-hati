import type { ReactNode } from "react";

/**
 * Timeline transparan (PR-27, Bagian 5.3): titik, garis, waktu,
 * pelaku, keterangan. Langkah selesai, berjalan, dan berikutnya
 * dibedakan teks dan bentuk, bukan warna saja.
 */
export type TimelineStepState = "selesai" | "berjalan" | "berikutnya" | "gagal";

export type TimelineStep = {
  id: string;
  title: string;
  state: TimelineStepState;
  /** Waktu tampil, sudah diformat Asia/Jakarta oleh pemanggil. */
  time?: string;
  /** Pelaku: nama mitra, admin, atau customer. */
  actor?: string;
  description?: string;
  badge?: ReactNode;
};

const STATE_LABEL: Record<TimelineStepState, string> = {
  selesai: "Selesai",
  berjalan: "Sedang berjalan",
  berikutnya: "Berikutnya",
  gagal: "Tidak terlaksana",
};

function StepMark({ state }: { state: TimelineStepState }) {
  if (state === "selesai") {
    return (
      <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-white">
        <svg viewBox="0 0 12 12" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M2 6.5 4.8 9 10 3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  if (state === "berjalan") {
    return (
      <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-brand bg-brand-soft">
        <span className="h-2.5 w-2.5 rounded-full bg-brand" />
      </span>
    );
  }
  if (state === "gagal") {
    return (
      <span aria-hidden="true" className="flex h-7 w-7 items-center justify-center rounded-full bg-danger-soft text-danger">
        <svg viewBox="0 0 12 12" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M3 3l6 6M9 3l-6 6" strokeLinecap="round" />
        </svg>
      </span>
    );
  }
  return <span aria-hidden="true" className="block h-7 w-7 rounded-full border-2 border-line bg-surface" />;
}

export function Timeline({ steps, ariaLabel }: { steps: TimelineStep[]; ariaLabel: string }) {
  return (
    <ol aria-label={ariaLabel} className="flex flex-col">
      {steps.map((step, index) => (
        <li key={step.id} className="relative flex gap-3 pb-5 last:pb-0">
          {index < steps.length - 1 ? (
            <span aria-hidden="true" className="absolute top-8 left-[13px] h-[calc(100%-28px)] w-0.5 rounded-full bg-line" />
          ) : null}
          <span className="relative z-10 shrink-0">
            <StepMark state={step.state} />
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <p className="flex flex-wrap items-center gap-2 text-base font-bold text-ink">
              {step.title}
              {step.badge}
            </p>
            <p className="mt-0.5 text-sm text-muted">
              <span className="font-medium">{STATE_LABEL[step.state]}</span>
              {step.time ? <> · {step.time}</> : null}
              {step.actor ? <> · {step.actor}</> : null}
            </p>
            {step.description ? <p className="mt-1 text-[15px] leading-relaxed text-muted">{step.description}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
