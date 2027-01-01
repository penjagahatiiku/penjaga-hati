/**
 * Penanda langkah booking Arah B: langkah aktif kuning aksen
 * (satu-satunya kuning di alur ini), selesai hijau, berikutnya
 * permukaan bergaris. Selalu berlabel teks dan keadaan.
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
            className={`flex min-w-0 flex-1 items-center gap-3 rounded-tile border px-4 py-3 ${
              number === step
                ? "border-accent bg-accent"
                : number < step
                  ? "border-brand-soft bg-brand-tint"
                  : "border-line bg-surface"
            }`}
          >
            <span
              aria-hidden="true"
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-extrabold ${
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
              <span className={`block text-base font-extrabold ${number === step ? "text-brand-deep" : "text-ink"}`}>{label}</span>
              <span className={`block text-base font-semibold ${number === step ? "text-brand-deep" : "text-muted"}`}>
                Langkah {number} dari 3, {state}
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
