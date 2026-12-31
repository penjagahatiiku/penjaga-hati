import { formatRupiah } from "./format";

/**
 * Tampil paket publik satu sumber (PR-28, Bagian 6.1). Harga selalu
 * dari data service_packages.customer_price, tidak pernah ditulis
 * ulang di komponen. Pola shift diterjemahkan jadi kalimat manusia:
 * 12 jam dua mitra bergantian 8 lalu 4, 24 jam tiga mitra, paket
 * harian disebut apa adanya. Pola kali ditulis jam-per-hari x hari
 * ("8x7" = 8 jam x 7 hari, sama dengan pricing.parseShiftPattern
 * dan data migrasi PR07), bukan sebaliknya.
 */
export type PublicPackage = {
  id: string;
  name?: string | null;
  customer_price?: number | null;
  shift_pattern?: string | null;
  duration_hours?: number | null;
};

export function packageDurationLabel(pkg: PublicPackage): string {
  const hours = Number(pkg.duration_hours ?? 0);
  if (pkg.shift_pattern?.includes("x") && hours > 0) {
    const [perDay, days] = pkg.shift_pattern.split("x").map((part) => Number(part.trim()));
    if (days > 0 && perDay > 0) return `${days} hari, ${perDay} jam per hari`;
  }
  if (hours > 0) return `${hours} jam`;
  return pkg.name ?? "Paket pendampingan";
}

export function packageShiftLabel(pkg: PublicPackage): string {
  const pattern = (pkg.shift_pattern ?? "").trim();
  if (!pattern) return "Satu mitra mendampingi selama paket berjalan.";
  if (pattern.includes("x")) {
    const [perDay, days] = pattern.split("x").map((part) => Number(part.trim()));
    if (days > 0 && perDay > 0) {
      return `Pendampingan ${perDay} jam setiap hari selama ${days} hari, pada jam mulai yang sama.`;
    }
  }
  const segments = pattern.split("+").map((part) => Number(part.trim())).filter((n) => n > 0);
  if (segments.length === 1) {
    return `Satu mitra mendampingi selama ${segments[0]} jam.`;
  }
  if (segments.length === 2) {
    return `${segments[0] + segments[1]} jam dikerjakan dua mitra bergantian, ${segments[0]} jam lalu ${segments[1]} jam, dengan serah terima shift.`;
  }
  if (segments.length >= 3) {
    const total = segments.reduce((sum, n) => sum + n, 0);
    return `${total} jam dikerjakan ${segments.length} mitra bergantian, masing-masing ${segments.join(", ")} jam, dengan serah terima shift.`;
  }
  return "Mitra bergantian per shift dengan serah terima.";
}

/** Tombol per kartu: "Pesan Paket 8 Jam", pilihan terbawa ke booking. */
export function packageOrderLabel(pkg: PublicPackage): string {
  return `Pesan Paket ${packageDurationLabel(pkg).replace(" jam", " Jam").replace(" hari", " Hari")}`;
}

export function packageBookingHref(pkg: PublicPackage): string {
  return `/booking?paket=${encodeURIComponent(pkg.id)}`;
}

export function packagePriceLabel(pkg: PublicPackage): string {
  return formatRupiah(pkg.customer_price);
}

/** Urut durasi naik, harga sebagai penentu seri. */
export function sortPackages<T extends PublicPackage>(packages: T[]): T[] {
  return [...packages].sort((a, b) => {
    const byDuration = Number(a.duration_hours ?? 0) - Number(b.duration_hours ?? 0);
    if (byDuration !== 0) return byDuration;
    return Number(a.customer_price ?? 0) - Number(b.customer_price ?? 0);
  });
}

/**
 * Harga mulai untuk kalimat hero: paket termurah yang benar-benar
 * dijual, bukan paket 8 jam (audit UI 31 Des: "mulai Rp119.000"
 * bertabrakan paket 4 jam Rp65.000 di halaman yang sama). Null bila
 * data belum termuat atau tidak ada harga sah, hero tidak mengarang
 * angka.
 */
export function startingPackage(packages: PublicPackage[]): PublicPackage | null {
  const priced = packages.filter((pkg) => Number(pkg.customer_price) > 0);
  if (priced.length === 0) return null;
  return [...priced].sort((a, b) => {
    const byPrice = Number(a.customer_price) - Number(b.customer_price);
    if (byPrice !== 0) return byPrice;
    return Number(a.duration_hours ?? 0) - Number(b.duration_hours ?? 0);
  })[0];
}

/**
 * Pratinjau segmen shift yang akan terjadi (Bagian 6.2 langkah 2),
 * dihitung dari pola paket dan jam mulai Asia/Jakarta, sama dengan
 * cara server membuat segmen: pola tambah berurutan, pola kali
 * harian pada jam mulai yang sama.
 */
export function segmentPreview(
  pkg: PublicPackage,
  startDate: string,
  startTime: string,
): { index: number; startsAt: Date; endsAt: Date }[] {
  if (!startDate || !startTime) return [];
  const startMs = new Date(`${startDate}T${startTime}:00+07:00`).getTime();
  if (Number.isNaN(startMs)) return [];
  const pattern = (pkg.shift_pattern ?? "").trim();
  const daily = pattern.includes("x");
  const hoursList = daily
    ? (() => {
        const [perDay, days] = pattern.split("x").map((part) => Number(part.trim()));
        return days > 0 && perDay > 0 ? Array.from({ length: days }, () => perDay) : [];
      })()
    : pattern.split("+").map((part) => Number(part.trim())).filter((n) => n > 0);
  const segments = hoursList.length > 0 ? hoursList : [Number(pkg.duration_hours ?? 0)].filter((n) => n > 0);
  let cursor = startMs;
  return segments.map((hours, i) => {
    const startsAtMs = daily ? startMs + i * 24 * 60 * 60 * 1000 : cursor;
    const endsAtMs = startsAtMs + hours * 60 * 60 * 1000;
    cursor = endsAtMs;
    return { index: i + 1, startsAt: new Date(startsAtMs), endsAt: new Date(endsAtMs) };
  });
}
