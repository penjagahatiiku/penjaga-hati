/**
 * Format tampil bersama (PR-27): rupiah utuh tanpa singkatan K dan
 * tanggal jam Asia/Jakarta format Indonesia, contoh
 * "Sabtu, 26 Desember 2026, 09.00 WIB" (Bagian 5.5). Angka memakai
 * tabular numbers lewat globals.css.
 */
export function formatRupiah(value: number | null | undefined): string {
  const amount = Number(value ?? 0);
  return `Rp${amount.toLocaleString("id-ID")}`;
}

/**
 * Timestamp DB tanpa penanda zona (kolom TIMESTAMP lama, mis.
 * order_timeline.created_at) disimpan dalam UTC oleh Postgres.
 * `new Date(naive)` menafsirkannya sebagai zona lokal pembaca:
 * di browser WIB jam UTC tampil apa adanya lalu dilabeli WIB
 * (08.09 padahal 15.09 WIB), di server UTC kebetulan benar.
 * Samakan: naive dibaca sebagai UTC di mana pun.
 */
const NAIVE_DATETIME = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

export function parseTimestampDb(iso: string | null | undefined): Date {
  if (!iso) return new Date(Number.NaN);
  const clean = iso.trim();
  return new Date(NAIVE_DATETIME.test(clean) ? `${clean.replace(" ", "T")}Z` : clean);
}

const DATE_TIME_WIB = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const DATE_WIB = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const TIME_WIB = new Intl.DateTimeFormat("id-ID", {
  timeZone: "Asia/Jakarta",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** "Sabtu, 26 Desember 2026, 09.00 WIB" dari ISO string. */
export function formatTanggalJamWib(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = parseTimestampDb(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return `${DATE_TIME_WIB.format(date).replace(" pukul ", ", ")} WIB`;
}

export function formatTanggalWib(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = parseTimestampDb(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return DATE_WIB.format(date);
}

export function formatJamWib(iso: string | null | undefined): string {
  if (!iso) return "-";
  const date = parseTimestampDb(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return `${TIME_WIB.format(date)} WIB`;
}

/**
 * Umur waktu manusiawi untuk antrean dan titik GPS (PR-30/31):
 * "baru saja", "12 menit lalu", "3 jam lalu", "2 hari lalu".
 * Waktu masa depan tampil "baru saja", bukan negatif.
 */
export function formatUmurWaktu(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "belum tercatat";
  const then = parseTimestampDb(iso).getTime();
  if (Number.isNaN(then)) return "belum tercatat";
  const diffMs = now.getTime() - then;
  if (diffMs < 60_000) return "baru saja";
  const menit = Math.floor(diffMs / 60_000);
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.floor(jam / 24);
  return `${hari} hari lalu`;
}

/** Umur menunggu antrean: "menunggu 12 menit", "menunggu 3 jam 5 menit". */
export function formatUmurMenunggu(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "umur menunggu belum tercatat";
  const then = parseTimestampDb(iso).getTime();
  if (Number.isNaN(then)) return "umur menunggu belum tercatat";
  const diffMs = Math.max(0, now.getTime() - then);
  const totalMenit = Math.floor(diffMs / 60_000);
  if (totalMenit < 1) return "menunggu kurang dari 1 menit";
  if (totalMenit < 60) return `menunggu ${totalMenit} menit`;
  const jam = Math.floor(totalMenit / 60);
  const sisaMenit = totalMenit % 60;
  if (jam < 24) return sisaMenit ? `menunggu ${jam} jam ${sisaMenit} menit` : `menunggu ${jam} jam`;
  const hari = Math.floor(jam / 24);
  const sisaJam = jam % 24;
  return sisaJam ? `menunggu ${hari} hari ${sisaJam} jam` : `menunggu ${hari} hari`;
}

/** Sisa waktu tawaran: "sisa 12 menit 30 detik", kedaluwarsa bila lewat. */
export function formatSisaWaktu(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "batas waktu belum tercatat";
  const target = parseTimestampDb(iso).getTime();
  if (Number.isNaN(target)) return "batas waktu belum tercatat";
  const diffMs = target - now.getTime();
  if (diffMs <= 0) return "batas waktu sudah lewat";
  const totalDetik = Math.floor(diffMs / 1000);
  const jam = Math.floor(totalDetik / 3600);
  const menit = Math.floor((totalDetik % 3600) / 60);
  const detik = totalDetik % 60;
  if (jam > 0) return `sisa ${jam} jam ${menit} menit`;
  if (menit > 0) return `sisa ${menit} menit ${detik} detik`;
  return `sisa ${detik} detik`;
}

/** Rekening tersamar: "BCA ****1234", tidak pernah nomor penuh di layar ringkas. */
export function samarkanRekening(bank: string | null | undefined, nomor: string | null | undefined): string {
  const digits = (nomor ?? "").replace(/\D/g, "");
  const bankLabel = (bank ?? "").trim();
  if (!digits) return bankLabel ? `${bankLabel} belum terisi` : "Rekening belum terisi";
  const last4 = digits.slice(-4);
  return bankLabel ? `${bankLabel} ****${last4}` : `****${last4}`;
}

/** Tanggal hari ini zona WIB, contoh "Sabtu, 26 Desember 2026". */
export function formatHariIniWib(now: Date = new Date()): string {
  return DATE_WIB.format(now);
}
