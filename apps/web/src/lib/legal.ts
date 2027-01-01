/**
 * Konten halaman legal dan identitas PT (PR-24, Rencana Finishing
 * Tugas 6.1).
 *
 * Semua teks di sini DRAF menunggu tim hukum. Halaman tidak boleh
 * diterbitkan sebagai teks final sebelum tim hukum menyetujui.
 * Alamat, NIB, email domain, dan jam layanan belum diputuskan
 * pemilik, jadi ditulis menunggu keputusan, bukan dikarang.
 *
 * Versi draf dicatat bersama persetujuan register dan booking supaya
 * jelas teks mana yang disetujui pengguna pada waktunya.
 */

export const LEGAL_DRAFT_VERSION = 'draf-2026-12-26'

export const LEGAL_DRAFT_NOTICE =
  'DRAF: teks halaman ini menunggu persetujuan tim hukum PT Penjaga Hati Indonesia dan belum berlaku sebagai ketentuan final.'

export const MENUNGGU_KEPUTUSAN = 'Menunggu keputusan pemilik'

export interface LegalSection {
  heading: string
  paragraphs: string[]
}

export interface LegalPageContent {
  slug: string
  title: string
  description: string
  sections: LegalSection[]
}

const identitasPerusahaan: LegalSection = {
  heading: 'Identitas perusahaan',
  paragraphs: [
    'Layanan Penjaga Hati diselenggarakan oleh PT Penjaga Hati Indonesia.',
    'Alamat perusahaan: Jl. Yos Sudarso, Gg. 2 0486C RT 02 / Rw 04, Desa Burikan, Kec. Kota, Kab. Kudus.',
    `Nomor Induk Berusaha (NIB): ${MENUNGGU_KEPUTUSAN}.`,
    'Email resmi perusahaan: official.penjagahati@gmail.com.',
    'Area layanan: rumah sakit wilayah Kabupaten Kudus. Dukungan pelanggan melalui WhatsApp +62 811 2889 959.',
  ],
}

export const LEGAL_PAGES: Record<string, LegalPageContent> = {
  syarat: {
    slug: 'syarat',
    title: 'Syarat Layanan',
    description:
      'Draf syarat layanan pendamping pasien Penjaga Hati oleh PT Penjaga Hati Indonesia, menunggu persetujuan tim hukum.',
    sections: [
      identitasPerusahaan,
      {
        heading: 'Layanan yang diberikan',
        paragraphs: [
          'Penjaga Hati menyediakan pendamping pasien nonmedis di rumah sakit: menemani pasien, membantu makan dan berpindah, membantu ke kamar mandi, mengingatkan jadwal obat yang sudah ditentukan tenaga medis, dan mencatat pesan dokter atau keluarga.',
          'Pendamping bukan tenaga medis. Tindakan medis, pemberian obat, dan keputusan perawatan tetap menjadi kewenangan rumah sakit dan tenaga medis yang merawat pasien.',
        ],
      },
      {
        heading: 'Paket dan pergantian shift',
        paragraphs: [
          'Paket pendampingan tersedia dalam durasi 4 jam, 8 jam, 12 jam, 24 jam, dan 7 hari kali 8 jam, dengan harga yang tampil pada halaman pemesanan sebelum Anda membayar.',
          'Paket 12 jam dikerjakan dua mitra bergantian, 8 jam lalu 4 jam. Paket 24 jam dikerjakan tiga mitra bergantian, masing-masing 8 jam. Tidak ada satu mitra yang bekerja 24 jam tanpa tidur.',
        ],
      },
      {
        heading: 'Pemesanan dan pembayaran',
        paragraphs: [
          'Pesanan dibuat melalui akun Anda. Mitra ditugaskan sesudah pembayaran terverifikasi. Nama mitra dan status pesanan dapat Anda lihat di detail pesanan.',
          'Harga yang berlaku adalah harga yang tampil pada ringkasan pesanan saat Anda membuat pesanan. Biaya lain, bila ada, tampil sebagai baris terpisah sebelum Anda membayar.',
        ],
      },
      {
        heading: 'Kewajiban pengguna',
        paragraphs: [
          'Anda wajib memberikan data pasien dan rumah sakit yang benar, dan hanya menulis kondisi umum pasien. Jangan menulis nomor rekam medis atau data sensitif lain pada catatan pesanan.',
          'Anda wajib memastikan keluarga atau penanggung jawab pasien dapat dihubungi selama pendampingan berlangsung.',
        ],
      },
      {
        heading: 'Pembatalan dan pengembalian dana',
        paragraphs: [
          'Ketentuan pembatalan dan pengembalian dana diatur pada halaman Kebijakan Refund. Teks finalnya menunggu persetujuan tim hukum.',
        ],
      },
      {
        heading: 'Perubahan syarat',
        paragraphs: [
          `Syarat ini masih draf versi ${LEGAL_DRAFT_VERSION}. Tanggal berlaku dan tata cara pemberitahuan perubahan: ${MENUNGGU_KEPUTUSAN} dan tim hukum.`,
        ],
      },
    ],
  },
  privasi: {
    slug: 'privasi',
    title: 'Kebijakan Privasi',
    description:
      'Draf kebijakan privasi Penjaga Hati oleh PT Penjaga Hati Indonesia, menunggu persetujuan tim hukum.',
    sections: [
      identitasPerusahaan,
      {
        heading: 'Data yang kami kumpulkan',
        paragraphs: [
          'Data akun: nama lengkap, email, dan nomor WhatsApp.',
          'Data pesanan: nama pasien, umur, rumah sakit, ruang atau bangsal, kondisi umum pasien, dan catatan untuk mitra. Data ini termasuk data kesehatan, sehingga persetujuan Anda diminta terpisah saat pemesanan.',
          'Data pembayaran: bukti pembayaran yang Anda unggah dan status verifikasinya.',
          'Data pendampingan: foto bukti mitra tiba, mulai, dan selesai, catatan serah terima shift, dan ulasan Anda.',
          'Data mitra: dokumen pendaftaran mitra, jadwal, dan titik lokasi terakhir saat mitra berstatus tersedia atau sedang bertugas, untuk keperluan penugasan.',
        ],
      },
      {
        heading: 'Untuk apa data dipakai',
        paragraphs: [
          'Data dipakai untuk membuat dan menjalankan pesanan, menugaskan mitra, memverifikasi pembayaran, menghubungi Anda tentang pesanan, memproses pengembalian dana, dan menangani keluhan atau sengketa.',
          'Data pasien hanya dibagikan kepada mitra yang ditugaskan pada pesanan Anda dan admin yang menangani pesanan tersebut.',
        ],
      },
      {
        heading: 'Persetujuan data kesehatan',
        paragraphs: [
          'Saat membuat pesanan, Anda diminta menyetujui secara terpisah pemrosesan data kesehatan pasien untuk keperluan pendampingan. Tanpa persetujuan itu, pesanan tidak dapat dibuat.',
          `Tata cara penarikan persetujuan dan akibatnya terhadap pesanan berjalan: ${MENUNGGU_KEPUTUSAN} dan tim hukum.`,
        ],
      },
      {
        heading: 'Penyimpanan dan keamanan',
        paragraphs: [
          'Bukti pembayaran dan dokumen mitra disimpan pada penyimpanan privat dan hanya dapat dibuka pihak yang berhak atas pesanan atau akun terkait.',
          `Jangka waktu penyimpanan tiap jenis data: ${MENUNGGU_KEPUTUSAN} dan tim hukum.`,
        ],
      },
      {
        heading: 'Hak Anda',
        paragraphs: [
          `Cara meminta akses, perbaikan, atau penghapusan data pribadi Anda: ${MENUNGGU_KEPUTUSAN} dan tim hukum, termasuk alamat email resmi untuk permintaan tersebut.`,
        ],
      },
    ],
  },
  refund: {
    slug: 'refund',
    title: 'Kebijakan Refund',
    description:
      'Draf kebijakan pengembalian dana Penjaga Hati oleh PT Penjaga Hati Indonesia, menunggu persetujuan tim hukum.',
    sections: [
      identitasPerusahaan,
      {
        heading: 'Prinsip pengembalian dana',
        paragraphs: [
          'Pengembalian dana dihitung per shift. Shift yang sudah selesai dibayar penuh, shift yang sedang berjalan dihitung proporsional terhadap jam terpakai, dan shift yang belum jalan dikembalikan penuh.',
          'Tombol Batalkan Pesanan pada detail pesanan hanya tampil sebelum mitra berangkat. Bila pendampingan sudah berjalan dan Anda perlu membatalkan, hubungi admin dari detail pesanan yang sama; admin yang memproses pembatalan dan pengembalian dananya.',
          'Status pengembalian dana tampil pada detail pesanan Anda, dari sedang diproses sampai terkirim.',
        ],
      },
      {
        heading: 'Batal sebelum pembayaran terverifikasi',
        paragraphs: [
          'Bila pesanan dibatalkan sebelum pembayaran terverifikasi, tidak ada uang yang bergerak dan pesanan dinyatakan batal.',
        ],
      },
      {
        heading: 'Batal sesudah lunas, sebelum shift pertama mulai',
        paragraphs: [
          'Harga paket dikembalikan penuh. Biaya metode pembayaran yang tidak kembali dari penyedia pembayaran, bila ada, ditampilkan apa adanya pada rincian pengembalian dana.',
        ],
      },
      {
        heading: 'Batal di tengah rangkaian shift',
        paragraphs: [
          'Pembatalan di tengah rangkaian shift diproses admin, bukan tombol mandiri: hubungi admin dari detail pesanan Anda dan sampaikan alasan pembatalan. Shift yang sudah selesai dibayar penuh. Shift yang sedang berjalan dihitung proporsional terhadap sisa waktunya. Shift yang belum jalan dikembalikan penuh.',
        ],
      },
      {
        heading: 'Mitra tidak datang',
        paragraphs: [
          'Bila mitra terbukti tidak datang, Anda dapat memilih mitra pengganti atau pengembalian dana penuh untuk shift tersebut, tanpa potongan.',
        ],
      },
      {
        heading: 'Pesanan yang sudah selesai',
        paragraphs: [
          `Pengembalian dana untuk pesanan yang sudah selesai hanya melalui pengajuan sengketa. Batas waktu pengajuan sengketa: ${MENUNGGU_KEPUTUSAN} dan tim hukum.`,
        ],
      },
      {
        heading: 'Cara dan waktu pengiriman dana',
        paragraphs: [
          `Metode pengiriman dana kembali dan jangka waktu prosesnya: ${MENUNGGU_KEPUTUSAN}. Setiap pengembalian dana yang terkirim dicatat dengan bukti transfer dan tanggal pengiriman.`,
        ],
      },
    ],
  },
  faq: {
    slug: 'faq',
    title: 'Pertanyaan yang Sering Diajukan',
    description:
      'Draf tanya jawab layanan pendamping pasien Penjaga Hati, menunggu persetujuan tim hukum.',
    sections: [
      {
        heading: 'Apa itu Penjaga Hati?',
        paragraphs: [
          'Penjaga Hati adalah layanan pendamping pasien nonmedis di rumah sakit dari PT Penjaga Hati Indonesia. Mitra menemani pasien dan membantu kebutuhan harian selama keluarga tidak dapat mendampingi.',
        ],
      },
      {
        heading: 'Berapa harganya?',
        paragraphs: [
          'Paket mulai Rp65.000 untuk 4 jam. Paket lain: 8 jam Rp119.000, 12 jam Rp175.000, 24 jam Rp340.000, dan 7 hari kali 8 jam Rp749.000. Harga final yang Anda bayar tampil pada ringkasan pesanan sebelum pembayaran.',
        ],
      },
      {
        heading: 'Apakah mitra bekerja 24 jam tanpa berganti?',
        paragraphs: [
          'Tidak. Paket 12 jam dikerjakan dua mitra bergantian, 8 jam lalu 4 jam. Paket 24 jam dikerjakan tiga mitra bergantian, masing-masing 8 jam, dengan serah terima di antara shift.',
        ],
      },
      {
        heading: 'Area dan jam layanan di mana saja?',
        paragraphs: [
          'Layanan tersedia di rumah sakit wilayah Kabupaten Kudus yang tercantum saat pemesanan. Jam mulai pendampingan Anda pilih sendiri; admin memastikan ketersediaan mitra untuk jadwal tersebut.',
        ],
      },
      {
        heading: 'Berapa lama sampai mitra datang?',
        paragraphs: [
          'Mitra ditugaskan sesudah pembayaran terverifikasi. Status pencarian mitra dan nama mitra yang bertugas tampil pada detail pesanan Anda.',
          `Janji waktu kedatangan mitra: ${MENUNGGU_KEPUTUSAN}.`,
        ],
      },
      {
        heading: 'Bagaimana bila mitra tidak datang?',
        paragraphs: [
          'Anda dapat memilih mitra pengganti atau pengembalian dana penuh untuk shift tersebut, tanpa potongan. Ketentuannya ada pada halaman Kebijakan Refund.',
        ],
      },
      {
        heading: 'Bagaimana cara membatalkan dan meminta refund?',
        paragraphs: [
          'Sebelum mitra berangkat, pembatalan dilakukan dengan tombol Batalkan Pesanan pada detail pesanan. Bila pendampingan sudah berjalan, hubungi admin dari detail pesanan yang sama untuk membatalkan di tengah shift. Besaran pengembalian dana mengikuti halaman Kebijakan Refund dan statusnya tampil pada detail pesanan.',
        ],
      },
      {
        heading: 'Pembayaran apa saja yang diterima?',
        paragraphs: [
          'Metode pembayaran yang tersedia tampil pada langkah pembayaran saat Anda memesan, beserta biayanya bila ada, sebelum Anda membayar.',
        ],
      },
      {
        heading: 'Data pasien dipakai untuk apa?',
        paragraphs: [
          'Data pasien dipakai untuk menjalankan pendampingan dan hanya dibagikan kepada mitra yang ditugaskan serta admin yang menangani pesanan. Persetujuan pemrosesan data kesehatan diminta terpisah saat pemesanan. Rinciannya ada pada halaman Kebijakan Privasi.',
        ],
      },
      {
        heading: 'Bagaimana cara menjadi mitra?',
        paragraphs: [
          `Syarat dokumen dan tata cara pendaftaran mitra: ${MENUNGGU_KEPUTUSAN}. Mitra hanya tampil sebagai terverifikasi sesudah dokumen wajibnya diperiksa satu per satu.`,
        ],
      },
    ],
  },
  tentang: {
    slug: 'tentang',
    title: 'Tentang Penjaga Hati',
    description:
      'Draf halaman tentang PT Penjaga Hati Indonesia, menunggu persetujuan tim hukum.',
    sections: [
      identitasPerusahaan,
      {
        heading: 'Tentang kami',
        paragraphs: [
          'Penjaga Hati adalah layanan pendamping pasien di rumah sakit yang diselenggarakan oleh PT Penjaga Hati Indonesia. Kami membantu keluarga yang tidak dapat mendampingi pasien sepanjang waktu, dengan mitra pendamping nonmedis yang bertugas per shift.',
          'Kami menampilkan harga paket sebelum pemesanan, nama mitra yang bertugas, dan status pesanan yang dapat dipantau keluarga dari detail pesanan.',
        ],
      },
      {
        heading: 'Batas layanan',
        paragraphs: [
          'Pendamping kami membantu kebutuhan harian pasien: menemani, membantu makan dan berpindah, membantu ke kamar mandi, mengingatkan jadwal obat, dan mencatat pesan dokter atau keluarga. Tindakan medis bukan layanan ini dan tetap menjadi kewenangan rumah sakit.',
        ],
      },
      {
        heading: 'Hubungi kami',
        paragraphs: [
          'Email official.penjagahati@gmail.com dan WhatsApp +62 811 2889 959. Kanal kontak yang sama tercantum pada bagian bawah situs ini.',
        ],
      },
    ],
  },
}

export const LEGAL_LINKS = [
  { href: '/tentang', label: 'Tentang Kami' },
  { href: '/faq', label: 'FAQ' },
  { href: '/syarat', label: 'Syarat Layanan' },
  { href: '/privasi', label: 'Kebijakan Privasi' },
  { href: '/refund', label: 'Kebijakan Refund' },
] as const
