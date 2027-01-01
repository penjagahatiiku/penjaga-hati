/**
 * Penanda langkah booking Arah B: langkah aktif kuning aksen
 * (satu-satunya kuning di alur ini), selesai hijau, berikutnya
 * permukaan bergaris. Selalu berlabel teks dan keadaan.
 */
const STEPS = ["Pasien dan Rumah Sakit", "Jadwal dan Paket", "Ringkasan dan Pembayaran"];

export default function BookingStepIndicator({ step }: { step: number }) {
  return (
    <div>
    <p className="mb-2 text-base font-extrabold text-ink sm:hidden">Langkah {step} dari 3: {STEPS[step-1]}</p>
    <ol aria-label="Langkah pemesanan" className="flex w-full flex-row gap-2 sm:gap-3">
      {STEPS.map((label, index) => {
        const number = index + 1;
        const state = number < step ? "Selesai" : number === step ? "Sedang diisi" : "Berikutnya";
        return (
          <li
            key={label}
            aria-current={number === step ? "step" : undefined}
            className={`flex min-w-0 flex-1 items-center gap-2 rounded-tile border px-2.5 py-2.5 sm:gap-3 sm:px-4 sm:py-3 ${
              number === step
                ? "border-accent bg-accent"
                : number < step
                  ? "border-brand-soft bg-brand-tint"
                  : "border-line bg-surface"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-8 w-8 shrink-0 sm:h-10 sm:w-10 items-center justify-center rounded-full text-base font-extrabold ${
                number < step
                  ? "bg-brand text-white"
                  : number === step
                    ? "bg-brand-deep text-white"
                    : "border-2 border-line bg-surface text-muted"
              }`}
            >
              {number < step ? "✓" : number}
            </span>
            <span>
              <span className={`hidden text-base font-extrabold sm:block ${number === step ? "text-brand-deep" : "text-ink"}`}>{label}</span>
              <span className={`hidden text-base font-semibold sm:block ${number === step ? "text-brand-deep" : "text-muted"}`}>
                Langkah {number} dari 3, {state}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
    </div>
  );
}
