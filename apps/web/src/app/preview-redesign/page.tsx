"use client";

export const dynamic = "force-dynamic";

import React, { useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  HeartHandshake,
  Clock,
  ArrowRight,
  PhoneCall,
  CheckCircle2,
  Users,
  Building2,
  Calendar,
  AlertCircle,
  Activity,
  FileCheck2,
  Award,
  ChevronRight,
  Sparkles,
  MapPin,
  ClipboardList,
  Lock,
  Stethoscope,
  ChevronDown
} from "lucide-react";

export default function PreviewLandingRedesign() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (idx: number) => {
    setOpenFaq(openFaq === idx ? null : idx);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans antialiased selection:bg-[#0F172A] selection:text-white">
      {/* ================= COMPACT CLINICAL TOPBAR ================= */}
      <div className="bg-[#0F172A] text-slate-300 text-xs py-2 px-4 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-medium tracking-wide">
              Layanan Pendamping Pasien Resmi Berpayung Hukum PT Penjaga Hati Indonesia
            </span>
          </div>
          <div className="hidden md:flex items-center gap-4 text-slate-400 text-[11px]">
            <span>Siaga RS 24/7 Semarang & Sekitarnya</span>
            <span>•</span>
            <a
              href="https://wa.me/628112889959?text=Halo%20CS%20Penjaga%20Hati,%20saya%20butuh%20info%20pendamping%20RS"
              className="text-emerald-400 hover:underline font-semibold"
            >
              Call Center Hotline: 0812-3456-789
            </a>
          </div>
        </div>
      </div>

      {/* ================= INSTITUTIONAL NAVIGATION ================= */}
      <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#0F172A] flex items-center justify-center text-white shadow-sm">
              <HeartHandshake size={24} className="text-emerald-400" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-[#0F172A] block leading-none">
                PENJAGA HATI
              </span>
              <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                Hospital Companion & Caregiver Service
              </span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-semibold text-slate-600">
            <a href="#masalah" className="hover:text-[#0F172A] transition-colors">
              Mengapa Kami
            </a>
            <a href="#sop" className="hover:text-[#0F172A] transition-colors">
              Standar Medis & SOP
            </a>
            <a href="#shift" className="hover:text-[#0F172A] transition-colors">
              Pilihan Shift 12/24 Jam
            </a>
            <a href="#transparansi" className="hover:text-[#0F172A] transition-colors">
              Tarif & Keamanan
            </a>
            <a href="#faq" className="hover:text-[#0F172A] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/auth/login"
              className="text-xs font-bold text-slate-700 hover:text-[#0F172A] px-3.5 py-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              Masuk Akun
            </Link>
            <Link
              href="/preview-redesign/booking"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 transition-all shadow-sm"
            >
              <span>Booking Cepat</span>
              <ArrowRight size={14} className="text-emerald-400" />
            </Link>
          </div>
        </div>
      </header>

      {/* ================= EDITORIAL HERO SECTION ================= */}
      <section className="pt-12 pb-16 md:pt-20 md:pb-24 border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="max-w-3xl mb-12">
            <div className="inline-flex items-center gap-2 rounded border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700 mb-6">
              <ShieldCheck size={14} className="text-emerald-600" />
              <span>Bukan Calo / Bukan Jasa Liar Tanpa Izin Resmi</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0F172A] leading-[1.15]">
              Pendamping profesional <br className="hidden sm:block" />
              di samping tempat tidur pasien.
            </h1>

            <p className="mt-6 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
              Ketika tugas kantor atau tanggung jawab keluarga tidak memungkinkan Anda menunggui pasien di rumah sakit 24 jam penuh, Penjaga Hati menyediakan perawat terverifikasi dengan legalitas jelas, sistem absensi GPS, dan serah terima digital antar-shift.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/preview-redesign/booking"
                className="inline-flex items-center justify-center gap-2.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-sm px-6 py-3.5 shadow-sm transition-all"
              >
                <span>Pesan Pendampingan Sekarang</span>
                <ArrowRight size={16} className="text-emerald-400" />
              </Link>
              <a
                href="https://wa.me/628112889959?text=Halo%20CS%20Penjaga%20Hati,%20saya%20ingin%20tanya%20layanan%20pendamping%20RS"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-sm px-5 py-3.5 transition-colors"
              >
                <PhoneCall size={16} className="text-emerald-600" />
                <span>Konsultasi Diagnosa Pasien (WA)</span>
              </a>
            </div>
          </div>

          {/* ================= EDITORIAL 3-COLUMN METRIC STRIP ================= */}
          <div className="grid grid-cols-1 md:grid-cols-3 border-t border-slate-200 pt-8 gap-8">
            <div className="border-l-2 border-[#0F172A] pl-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Transparansi Legal
              </span>
              <p className="text-xl font-bold text-[#0F172A] mt-1">100% Kontrak Berbadan Hukum</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Mitra melewati verifikasi SKCK Polri, STR (Surat Tanda Registrasi) Keperawatan, dan verifikasi identitas resmi.
              </p>
            </div>

            <div className="border-l-2 border-emerald-600 pl-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Keselamatan Pasien
              </span>
              <p className="text-xl font-bold text-[#0F172A] mt-1">Maksimal 12 Jam per Shift</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Menghapus risiko kelalaian akibat kelelahan. Penjagaan 24 jam wajib menggunakan sistem 2 shift bergiliran.
              </p>
            </div>

            <div className="border-l-2 border-slate-300 pl-4">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Akurasi Informasi
              </span>
              <p className="text-xl font-bold text-[#0F172A] mt-1">Catatan Harian Real-Time</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Jadwal obat dokter, asupan nutrisi, tensi berkala, dan dokumentasi langsung terlihat di portal keluarga.
              </p>
            </div>
          </div>

        </div>
      </section>

      {/* ================= REAL COMPARISON: DILEMA KELUARGA (PAIN POINT) ================= */}
      <section id="masalah" className="py-16 md:py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="max-w-2xl mb-12">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
              Masalah Nyata di Rumah Sakit
            </h2>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
              Menunggu pasien sendirian itu melelahkan, mencari penunggu liar itu berisiko.
            </h3>
            <p className="text-slate-600 text-sm mt-3">
              Keluarga seringkali terjebak antara rasa bersalah meninggalkan orang tua di RS dan tuntutan pekerjaan kantor yang tidak bisa ditinggalkan.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            
            {/* Kartu Risiko Jasa Liar / Informal */}
            <div className="bg-white rounded-xl border border-red-200 p-6 sm:p-8 space-y-4">
              <div className="flex items-center gap-3 text-red-600">
                <AlertCircle size={22} />
                <h4 className="text-lg font-bold text-slate-900">Mencari Penunggu Liar / Informal</h4>
              </div>
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold">✕</span>
                  <span><strong>Identitas Tidak Jelas:</strong> Tanpa kontrak kerja, tanpa verifikasi latar belakang kriminal (SKCK).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold">✕</span>
                  <span><strong>Kelelahan Ekstrem:</strong> Memaksa 1 orang berjaga 24–48 jam tanpa tidur, berakibat perawat tertidur saat pasien butuh bantuan darurat.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold">✕</span>
                  <span><strong>Tarif Tidak Pasti:</strong> Sering ada pungutan tambahan di luar kesepakatan (makan, rokok, transport mendadak).</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="text-red-500 font-bold">✕</span>
                  <span><strong>Lepas Tanggung Jawab:</strong> Jika terjadi masalah atau barang hilang di kamar rawat, tidak ada entitas berbadan hukum yang bertanggung jawab.</span>
                </li>
              </ul>
            </div>

            {/* Standar Resmi Penjaga Hati */}
            <div className="bg-white rounded-xl border border-emerald-300 p-6 sm:p-8 space-y-4 shadow-sm">
              <div className="flex items-center gap-3 text-emerald-700">
                <ShieldCheck size={22} />
                <h4 className="text-lg font-bold text-slate-900">Standar PT Penjaga Hati Indonesia</h4>
              </div>
              <ul className="space-y-3 text-sm text-slate-600">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Tersaring Ketat:</strong> Lulus uji kompetensi medis dasar, pelatihan etika komunikasi rumah sakit, dan SKCK aktif.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Manajemen Shift Sehat:</strong> Pembagian shift 12 jam (Siang & Malam) dengan form checklist serah terima estafet digital.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Tarif Transparan Tanpa Tip Tersembunyi:</strong> Semua biaya tercantum resmi di sistem dan dibayar melalui kanal resmi PT.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  <span><strong>Supervisi & Garansi Penggantian:</strong> Jika mitra berhalangan atau sakit, kantor dispatcher langsung mengirim pengganti setara tanpa biaya tambahan.</span>
                </li>
              </ul>
            </div>

          </div>

        </div>
      </section>

      {/* ================= SOP & TANGGUNG JAWAB MITRA ================= */}
      <section id="sop" className="py-16 md:py-20 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
                Batasan & Ruang Lingkup
              </h2>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                Apa yang kami lakukan dan tidak kami lakukan.
              </h3>
            </div>
            <p className="text-xs text-slate-500 max-w-md">
              Pemisahan tugas yang tegas demi keselamatan medis pasien dan kepatuhan hukum Permenkes RI.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            
            {/* Tugas 1: ADL (Activities of Daily Living) */}
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm mb-4">
                01
              </div>
              <h4 className="font-bold text-[#0F172A] text-base mb-2">Bantuan Fisik & Mobilitas</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Membantu memposisikan tidur miring berkala untuk mencegah luka dekubitus, mendampingi ke toilet, menyeka/mandi di tempat tidur, dan mengganti popok dewasa dengan higienis.
              </p>
            </div>

            {/* Tugas 2: Asupan Nutrisi & Obat */}
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm mb-4">
                02
              </div>
              <h4 className="font-bold text-[#0F172A] text-base mb-2">Pengawasan Jadwal & Nutrisi</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Menyuapi makanan sesuai diet RS, memastikan hidrasi cukup, dan mengingatkan tepat waktu saat jam minum obat dokter.
              </p>
            </div>

            {/* Tugas 3: Komunikasi & Administrasi */}
            <div className="p-6 rounded-xl border border-slate-200 bg-slate-50/50">
              <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm mb-4">
                03
              </div>
              <h4 className="font-bold text-[#0F172A] text-base mb-2">Penghubung Dokter & Farmasi</h4>
              <p className="text-xs text-slate-600 leading-relaxed">
                Menekan bel perawat RS saat infus habis atau alarm monitor berbunyi, menebus resep obat di apotek RS, dan mencatat instruksi visit dokter spesialis untuk keluarga.
              </p>
            </div>

          </div>

          {/* Batasan Medis Kritis */}
          <div className="mt-8 p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
            <AlertCircle size={18} className="text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Batasan Medis Invasif:</strong> Mitra pendamping Penjaga Hati <em>tidak diizinkan</em> melakukan tindakan medis invasif mandiri yang merupakan wewenang mutlak perawat jaga RS (misal: menyuntikkan obat IV langsung ke pembuluh darah, memasang selang NGT/Kateter tanpa instruksi tertulis dan supervisi dokter RS).
            </div>
          </div>

        </div>
      </section>

      {/* ================= PAKET & PILIHAN SHIFT (CLEAR TIERING) ================= */}
      <section id="shift" className="py-16 md:py-20 bg-slate-50 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
              Format Tarif Transparan
            </h2>
            <h3 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
              Pilih Berdasarkan Durasi Kebutuhan Pasien
            </h3>
            <p className="text-xs text-slate-600 mt-2">
              Tidak ada biaya tersembunyi. Termasuk asuransi perlindungan penugasan PT.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* TIER 1: SHIFT 12 JAM */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600 bg-slate-100 px-2.5 py-1 rounded">
                    Shift Mandiri
                  </span>
                  <span className="text-xs text-slate-400">12 Jam</span>
                </div>

                <div className="mt-4 mb-3">
                  <span className="text-3xl font-black text-[#0F172A]">Rp 150.000</span>
                  <span className="text-xs text-slate-500"> / shift</span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed mb-6">
                  Solusi ideal jika keluarga hanya butuh pengganti jaga di siang hari saat jam dinas kantor, atau di malam hari agar keluarga bisa tidur di rumah.
                </p>

                <div className="space-y-2.5 text-xs text-slate-700 border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Pilihan Shift Siang (07:00 – 19:00)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Pilihan Shift Malam (19:00 – 07:00)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Bantuan mobilitas, makan, dan obat</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Presensi GPS saat tiba di RS</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-100">
                <Link
                  href="/preview-redesign/booking"
                  className="block text-center rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold py-3 text-xs transition-colors"
                >
                  Pesan Shift 12 Jam
                </Link>
              </div>
            </div>

            {/* TIER 2: 24 JAM ROTASI (RECOMMENDED) */}
            <div className="bg-white rounded-xl border-2 border-[#0F172A] p-6 flex flex-col justify-between relative shadow-md">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-[#0F172A] text-white text-[10px] font-bold uppercase tracking-wider px-3 py-0.5 rounded-full">
                Rekomendasi Utama
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded">
                    24 Jam Estafet
                  </span>
                  <span className="text-xs text-emerald-700 font-bold">2 Mitra Bergantian</span>
                </div>

                <div className="mt-4 mb-3">
                  <span className="text-3xl font-black text-[#0F172A]">Rp 280.000</span>
                  <span className="text-xs text-slate-500"> / 24 jam (Hemat Rp 20.000)</span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed mb-6">
                  Pendampingan 24 jam non-stop tanpa jeda lelah. Mitra 1 menjaga siang, kemudian serah terima catatan klinis ke Mitra 2 untuk shift malam.
                </p>

                <div className="space-y-2.5 text-xs text-slate-700 border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Rotasi Resmi 2 Perawat Berbeda</span>
                  </div>
                  <div className="flex items-center gap-2 font-semibold text-slate-900">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Form Serah Terima Digital Antar-Shift</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Pemantauan vital sign berkala</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Garansi penggantian darurat dari kantor</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-100">
                <Link
                  href="/preview-redesign/booking"
                  className="block text-center rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white font-bold py-3 text-xs transition-colors shadow-sm"
                >
                  Pesan 24 Jam Rotasi
                </Link>
              </div>
            </div>

            {/* TIER 3: PAKET INTENSIF PASCA BEDAH */}
            <div className="bg-white rounded-xl border border-slate-200 p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600 bg-slate-100 px-2.5 py-1 rounded">
                    Paket 7 Hari
                  </span>
                  <span className="text-xs text-slate-400">Intensif</span>
                </div>

                <div className="mt-4 mb-3">
                  <span className="text-3xl font-black text-[#0F172A]">Rp 1.850.000</span>
                  <span className="text-xs text-slate-500"> / minggu</span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed mb-6">
                  Dirancang khusus untuk pasien tirah baring (stroke, patah tulang, atau pasca laparotomi) yang butuh perawatan berkesinambungan hingga rawat jalan.
                </p>

                <div className="space-y-2.5 text-xs text-slate-700 border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Prioritas Mitra Berijazah D3/S1 Keperawatan</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Pendampingan Fisioterapi Ringan</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Supervisi langsung Manajer Mutu PT</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={15} className="text-emerald-600" />
                    <span>Bisa diteruskan ke rumah (Home Care)</span>
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-slate-100">
                <Link
                  href="/preview-redesign/booking"
                  className="block text-center rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F172A] font-bold py-3 text-xs transition-colors"
                >
                  Konsultasi Paket Mingguan
                </Link>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* ================= FAQ SECTION ================= */}
      <section id="faq" className="py-16 md:py-20 bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center mb-10">
            <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-2">
              Pertanyaan yang Kerap Ditanyakan
            </h2>
            <h3 className="text-2xl font-extrabold text-[#0F172A]">
              Semua hal yang perlu Anda ketahui sebelum memesan.
            </h3>
          </div>

          <div className="space-y-3">
            {[
              {
                q: "Bagaimana jika keluarga pasien tidak kenal perawat yang ditugaskan?",
                a: "Dalam alur default kami, sistem perusahaan secara otomatis menugaskan mitra yang memiliki riwayat verifikasi terbaik dan terdekat dari rumah sakit. Anda dapat melihat foto, identitas diri, dan riwayat tugas perawat langsung di aplikasi sebelum mitra tiba."
              },
              {
                q: "Apakah biaya makan mitra di rumah sakit ditanggung oleh keluarga pasien?",
                a: "Tidak. Sesuai kontrak kerja resmi PT Penjaga Hati Indonesia, mitra mandiri dalam hal konsumsi harian mereka. Keluarga pasien tidak memiliki kewajiban menyediakan makanan, rokok, atau akomodasi tambahan."
              },
              {
                q: "Bagaimana jika mitra yang bertugas mendadak jatuh sakit atau tidak hadir?",
                a: "Sistem dispatcher kantor pusat Penjaga Hati memonitor check-in GPS mitra 30 menit sebelum pergantian shift. Jika mitra berhalangan, kantor secara otomatis memberangkatkan mitra pengganti siaga tanpa biaya tambahan."
              },
              {
                q: "Metode pembayaran apa saja yang diterima?",
                a: "Kami menerima QRIS Instan (semua e-wallet dan m-banking BCA, Mandiri, BRI, BNI) serta Virtual Account otomatis yang langsung terkonfirmasi tanpa perlu upload bukti transfer manual."
              }
            ].map((faq, idx) => (
              <div
                key={idx}
                className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/40"
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  className="w-full text-left p-4 sm:p-5 flex items-center justify-between text-sm font-bold text-[#0F172A] hover:bg-slate-100/60 transition-colors"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    size={16}
                    className={`transform transition-transform text-slate-500 ${openFaq === idx ? "rotate-180" : ""}`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-5 text-xs text-slate-600 leading-relaxed border-t border-slate-200/60 pt-3">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FINAL ACTION CALL ================= */}
      <section className="py-16 bg-[#0F172A] text-white">
        <div className="max-w-4xl mx-auto px-4 text-center">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-3">
            Siap mendampingi keluarga Anda hari ini.
          </h2>
          <p className="text-slate-300 text-xs sm:text-sm max-w-xl mx-auto mb-6">
            Pemesanan dapat diselesaikan dalam waktu kurang dari 3 menit. Mitra siaga kami dapat merapat ke lokasi RS dalam 30–60 menit.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-3">
            <Link
              href="/preview-redesign/booking"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold px-6 py-3.5 text-xs shadow-md transition-all"
            >
              <span>Mulai Pemesanan</span>
              <ArrowRight size={14} />
            </Link>
            <a
              href="https://wa.me/628112889959?text=Halo%20CS%20Penjaga%20Hati"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-bold px-6 py-3.5 text-xs border border-slate-700 transition-colors"
            >
              <PhoneCall size={14} className="text-emerald-400" />
              <span>WhatsApp Admin Siaga</span>
            </a>
          </div>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="py-10 bg-slate-950 text-slate-500 text-xs border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 PT Penjaga Hati Indonesia. Hak Cipta Dilindungi Undang-Undang.</p>
          <div className="flex items-center gap-6 text-[11px]">
            <Link href="/" className="hover:text-slate-300">Beranda Asli</Link>
            <Link href="/preview-redesign/booking" className="hover:text-slate-300">Pemesanan</Link>
            <Link href="/mitra/dashboard" className="hover:text-slate-300">Area Mitra</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
