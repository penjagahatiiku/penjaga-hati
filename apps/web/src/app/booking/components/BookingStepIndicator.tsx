/**
 * Penanda langkah booking berlabel teks (PR-29): langkah selesai,
 * berjalan, dan berikutnya dibedakan teks dan bentuk.
 */
const STEPS = ["Pasien dan Rumah Sakit", "Jadwal dan Paket", "Ringkasan dan Pembayaran"];

export default function BookingStepIndicator({ step }: { step: number }) {
  return (
    <ol aria-label="Langkah pemesanan" className="flex w-full flex-col gap-2 sm:flex-row sm:gap-3">
      {STEPS.map((label, index) => {
        const number = index + 1;
        const state = number < step ? "Selesai" : number === step ? "Sedang diisi" : "Berikutnya";
        return (
          <li
            key={label}
            aria-current={number === step ? "step" : undefined}
            className={`flex flex-1 items-center gap-3 rounded-card border px-4 py-3 ${
              number === step ? "border-brand bg-brand-soft" : "border-line bg-surface"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-base font-bold ${
                number < step
                  ? "bg-brand text-white"
                  : number === step
                    ? "border-2 border-brand bg-surface text-brand-strong"
                    : "border-2 border-line bg-surface text-muted"
              }`}
            >
              {number < step ? "✓" : number}
            </span>
            <span>
              <span className="block text-base font-bold text-ink">{label}</span>
              <span className="block text-sm text-muted">
                Langkah {number} dari 3, {state}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
