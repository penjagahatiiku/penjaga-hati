/**
 * Token desain bersama Arah A Klinik Tenang (PR-27), selaras token
 * web di apps/web/src/app/globals.css. Nilai yang sama persis supaya
 * web dan app tidak drift: brand #0E6B5C, brand-strong #0B5A4E,
 * brand-soft #E6F2EF, ink #17201D, muted #4B5A55, line #D8E0DC,
 * surface #FFFFFF, page #F7F9F8, warning #9A5B00 di #FFF4E0,
 * danger #B42318 di #FDECEA, success #146C43 di #E7F4EC,
 * focus #B7791F. Kontras terhitung ada di globals.css web.
 *
 * `theme` adalah token kanonis untuk komponen baru. `colors` dan
 * `tone` nama lama dipetakan ke token yang sama agar layar yang
 * belum didesain ulang ikut palet baru, bukan dua hijau bersamaan.
 */
export const theme = {
  brand: '#0E6B5C',
  brandStrong: '#0B5A4E',
  brandSoft: '#E6F2EF',
  ink: '#17201D',
  muted: '#4B5A55',
  line: '#D8E0DC',
  surface: '#FFFFFF',
  page: '#F7F9F8',
  warning: '#9A5B00',
  warningSoft: '#FFF4E0',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  success: '#146C43',
  successSoft: '#E7F4EC',
  focus: '#B7791F',
  /** Radius: input dan tombol 8, kartu 12, modal 16. */
  radiusControl: 8,
  radiusCard: 12,
  radiusModal: 16,
  /** Target sentuh minimum 44, tombol utama 48. */
  touchMin: 44,
  buttonPrimaryHeight: 48,
  /** Tipografi: dasar 16, judul layar 24-28, judul bagian 18, kecil min 13. */
  fontBase: 16,
  fontTitle: 24,
  fontSection: 18,
  fontSmall: 13,
} as const;

export const colors = {
  primary: theme.brand,
  primaryDark: theme.brandStrong,
  primaryLight: theme.brandSoft,
  accent: theme.brand,
  textDark: theme.ink,
  textLight: theme.muted,
  background: theme.page,
  white: theme.surface,
  border: theme.line,
  error: theme.danger,
  warning: theme.warning,
  gray100: theme.page,
  gray300: theme.line,
};

export const tone = {
  heroDeep: theme.brandStrong,
  heroMid: theme.brand,
  mintBright: theme.brandSoft,
  mintSoft: theme.brandSoft,
  mintFaint: theme.brandSoft,
  onDark: theme.surface,
  onDarkMuted: theme.brandSoft,
  star: theme.focus,
  ink: theme.ink,
  tintMint: theme.brandSoft,
  tintBlue: theme.brandSoft,
  tintPink: theme.dangerSoft,
  tintAmber: theme.warningSoft,
  tintViolet: theme.brandSoft,
};
