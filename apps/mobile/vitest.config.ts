import path from 'path'

// Konfigurasi test mobile (PR-23). Runner memakai vitest yang sudah
// terpasang di apps/web, jadi tidak ada dependensi baru di mobile.
// File ini sengaja tidak mengimpor 'vitest/config' karena vitest bukan
// dependensi langsung mobile; ekspor objek polos dibaca vitest apa adanya.
export default {
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
  resolve: {
    alias: [
      {
        find: /^@penjaga-hati\/utils\/status$/,
        replacement: path.resolve(__dirname, '../../packages/utils/src/status.ts'),
      },
      {
        find: /^@penjaga-hati\/utils$/,
        replacement: path.resolve(__dirname, '../../packages/utils/src/index.ts'),
      },
    ],
  },
}
