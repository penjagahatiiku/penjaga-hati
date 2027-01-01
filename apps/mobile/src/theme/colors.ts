/**
 * Token desain Arah B Segar Superapp (pilihan pemilik 1 Jan 2027,
 * REFERENSI-REDESIGN-2027 Bagian 5), selaras token web di
 * apps/web/src/app/globals.css. Nilai sama persis supaya web dan
 * app tidak drift: latar #F6F8F3, hijau #0B7A3E, hijau pekat
 * #063B24, wadah #D9F2DF, kuning aksen #FFC531, teks #14231A,
 * sekunder #4E6155, bahaya #C62828.
 *
 * Kuning aksen hemat: hanya tombol pesan dan penanda langkah aktif
 * booking. Tidak pernah untuk status medis, peringatan, atau harga.
 *
 * `theme` adalah token kanonis untuk komponen baru. `colors` dan
 * `tone` nama lama dipetakan ke token yang sama agar layar yang
 * belum didesain ulang ikut palet baru, bukan dua hijau bersamaan.
 */
export const theme = {
  brand: '#0B7A3E',
  brandStrong: '#095C2F',
  brandDeep: '#063B24',
  brandSoft: '#D9F2DF',
  brandTint: '#EEFAF0',
  accent: '#FFC531',
  accentSoft: '#FFF3CF',
  ink: '#14231A',
  muted: '#4E6155',
  line: '#D7E4D8',
  surface: '#FFFFFF',
  page: '#F6F8F3',
  warning: '#8A5A00',
  warningSoft: '#FFF3D6',
  danger: '#C62828',
  dangerSoft: '#FDECEA',
  success: '#0B7A3E',
  successSoft: '#D9F2DF',
  focus: '#B7791F',
  /** Radius berjenjang: input 12, ubin 16, kartu 20, kartu besar 24, tombol pil. */
  radiusControl: 12,
  radiusTile: 16,
  radiusCard: 20,
  radiusHero: 24,
  radiusModal: 20,
  radiusPill: 999,
  /** Target sentuh minimum 44, tombol utama pil 52. */
  touchMin: 44,
  buttonPrimaryHeight: 52,
  /** Tipografi: dasar 16, judul layar 28 ExtraBold, judul bagian 20, kecil min 13. */
  fontBase: 16,
  fontTitle: 28,
  fontSection: 20,
  fontSmall: 13,
} as const;

export const colors = {
  primary: theme.brand,
  primaryDark: theme.brandDeep,
  primaryLight: theme.brandSoft,
  primaryTint: theme.brandTint,
  accent: theme.accent,
  accentSoft: theme.accentSoft,
  textDark: theme.ink,
  textLight: theme.muted,
  background: theme.page,
  white: theme.surface,
  border: theme.line,
  error: theme.danger,
  warning: theme.warning,
  gray100: theme.page,
  // Nama lama untuk ikon/placeholder redup: muted agar tetap terbaca.
  gray300: theme.muted,
};

export const tone = {
  heroDeep: theme.brandDeep,
  heroMid: theme.brand,
  mintBright: theme.brandSoft,
  mintSoft: theme.brandSoft,
  mintFaint: theme.brandTint,
  onDark: theme.surface,
  onDarkMuted: theme.brandSoft,
  star: theme.focus,
  ink: theme.ink,
  tintMint: theme.brandSoft,
  tintBlue: theme.brandSoft,
  tintPink: theme.brandSoft,
  tintAmber: theme.accentSoft,
  tintViolet: theme.brandSoft,
};
