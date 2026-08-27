/**
 * Token warna PINA.
 *
 * `colors` = palet dasar (dipakai luas di seluruh app).
 * `tone`   = token semantik untuk komponen baru agar warna tidak lagi
 *            di-hardcode per-screen.
 */
export const colors = {
  primary: '#168273',       // PINA Teal
  primaryDark: '#086257',   // Deep Teal
  primaryLight: '#ECFDF5',  // Light Mint
  accent: '#0EA5A0',        // Aqua accent
  textDark: '#153B34',      // Deep Forest Slate
  textLight: '#647570',     // Muted Sage
  background: '#F2F7F5',    // Soft Mint Off-white
  white: '#FFFFFF',
  border: '#DFEAE6',        // Soft Sage Border
  error: '#EF4444',         // Red
  warning: '#F59E0B',       // Amber
  gray100: '#F0F7F4',
  gray300: '#C6D6D0',
};

export const tone = {
  /** Permukaan gelap untuk hero / kartu penting. */
  heroDeep: '#062D28',
  heroMid: '#0B4A41',
  /** Aksen terang di atas permukaan gelap. */
  mintBright: '#6EE7B7',
  mintSoft: '#A7F3D0',
  mintFaint: '#D1FAE5',
  /** Teks di atas permukaan gelap. */
  onDark: '#FFFFFF',
  onDarkMuted: '#9DC7BE',
  /** Aksesori. */
  star: '#F59E0B',
  ink: '#0F172A',
  /** Tint kartu kategori. */
  tintMint: '#ECFDF5',
  tintBlue: '#EFF6FF',
  tintPink: '#FDF2F8',
  tintAmber: '#FFFBEB',
  tintViolet: '#F5F3FF',
};
