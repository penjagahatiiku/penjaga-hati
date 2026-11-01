"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  HeartPulse,
  Clock,
  Sparkles,
  ArrowRight,
  PhoneCall,
  CheckCircle2,
  Users,
  Building2,
  Calendar,
  AlertCircle,
  Activity,
  Award,
  ChevronRight,
  Star,
  MapPin,
  Stethoscope
} from "lucide-react";

export default function PreviewLandingRedesign() {
  const [activeTab, setActiveTab] = useState<"shift" | "lansia" | "postop">("shift");
  const [patientCount, setPatientCount] = useState(2840);
  const [mitraActive, setMitraActive] = useState(380);

  useEffect(() => {
    const timer = setInterval(() => {
      setPatientCount((prev) => prev + Math.floor(Math.random() * 2));
    }, 12000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAF9] text-[#0F172A] font-sans selection:bg-[#086257] selection:text-white">
      {/* ================= TOP ANNOUNCEMENT BANNER ================= */}
      <div className="bg-[#086257] text-emerald-50 text-xs sm:text-sm py-2.5 px-4 font-medium border-b border-[#0A7366]">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>
              Standar Layanan Pasien Terakreditasi PT Penjaga Hati Indonesia • Shift 12/24 Jam Resmi
            </span>
          </div>
          <Link
            href="/preview-redesign/booking"
            className="hidden md:inline-flex items-center gap-1 font-semibold text-white hover:text-emerald-200 transition-colors"
          >
            Pesan Cepat Siaga RS <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* ================= MODERN CLEAN NAVBAR ================= */}
      <header className="sticky top-0 z-50 bg-[#FAFAF9]/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#086257] to-[#0D9488] flex items-center justify-center text-white shadow-md shadow-[#086257]/15">
              <HeartPulse size={22} className="stroke-[2.2]" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-[#0F172A] block leading-none font-display">
                PENJAGA HATI
              </span>
              <span className="text-[11px] font-semibold tracking-wider text-[#086257] uppercase">
                Hospital Companion & Caregiver
              </span>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-8 text-sm font-medium text-stone-600">
            <a href="#solusi" className="hover:text-[#086257] transition-colors">
              Alur Layanan
            </a>
            <a href="#kualifikasi" className="hover:text-[#086257] transition-colors">
              Standar Mitra PT
            </a>
            <a href="#paket" className="hover:text-[#086257] transition-colors">
              Tarif Transparan
            </a>
            <a href="#faq" className="hover:text-[#086257] transition-colors">
              Pertanyaan Umum
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/auth/login"
              className="text-sm font-semibold text-stone-700 hover:text-[#086257] px-4 py-2.5 transition-colors"
            >
              Masuk
            </Link>
            <Link
              href="/preview-redesign/booking"
              className="inline-flex items-center justify-center rounded-xl bg-[#086257] hover:bg-[#064e45] text-white text-sm font-semibold px-5 py-2.5 shadow-sm shadow-[#086257]/20 transition-all hover:shadow-md"
            >
              Pesan Pendamping
            </Link>
          </div>
        </div>
      </header>

      {/* ================= HERO ASYMMETRIC (ANTI-SLOP) ================= */}
      <section className="relative pt-12 pb-20 md:pt-20 md:pb-32 overflow-hidden">
        {/* Subtle decorative mesh (No purple/indigo slop) */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-gradient-to-b from-[#086257]/5 to-transparent rounded-full blur-3xl pointer-events-none -z-10" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-amber-500/5 rounded-full blur-3xl pointer-events-none -z-10" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            
            {/* Left Column: Asymmetrical Typography & Value Proposition */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 border border-emerald-200/60 px-3.5 py-1.5 text-xs font-semibold text-[#086257]">
                <ShieldCheck size={15} />
                <span>Mitra Terikat Kontrak & SK Kerja Resmi Perusahaan</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0F172A] leading-[1.12]">
                Keluarga tenang bekerja, <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#086257] via-[#0D9488] to-[#047857]">
                  pasien didampingi penuh
                </span>{" "}
                di rumah sakit.
              </h1>

              <p className="text-base sm:text-lg text-stone-600 max-w-2xl leading-relaxed">
                Platform on-demand perawat & caregiver bersertifikat. Siaga rotasi shift 12–24 jam, pemantauan obat & asupan nutrisi berkala, serta laporan kondisi langsung ke smartphone Anda.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <Link
                  href="/preview-redesign/booking"
                  className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#086257] hover:bg-[#064e45] text-white font-semibold text-base px-7 py-3.5 shadow-lg shadow-[#086257]/25 transition-all"
                >
                  <span>Pesan Sekarang</span>
                  <ArrowRight size={18} />
                </Link>

                <a
                  href="https://wa.me/628123456789?text=Halo%20Penjaga%20Hati,%20saya%20ingin%20konsultasi%20pendampingan%20pasien%20RS"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-200 font-semibold text-base px-6 py-3.5 shadow-sm transition-all"
                >
                  <PhoneCall size={18} className="text-[#086257]" />
                  <span>Konsultasi Darurat (WA)</span>
                </a>
              </div>

              {/* Trust Indicators */}
              <div className="pt-6 border-t border-stone-200/80 grid grid-cols-3 gap-4">
                <div>
                  <div className="text-2xl font-extrabold text-[#0F172A]">
                    {patientCount.toLocaleString()}+
                  </div>
                  <div className="text-xs text-stone-500 font-medium">Jam Damping Rawat RS</div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-[#086257]">
                    {mitraActive}+
                  </div>
                  <div className="text-xs text-stone-500 font-medium">Perawat & Mitra Terlatih</div>
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-amber-600 flex items-center gap-1">
                    4.9 <Star size={16} className="fill-amber-500 text-amber-500" />
                  </div>
                  <div className="text-xs text-stone-500 font-medium">Kepuasan Keluarga</div>
                </div>
              </div>
            </div>

            {/* Right Column: Interactive Live Status Card (Crafted UI) */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto max-w-md rounded-2xl bg-white border border-stone-200/90 p-6 shadow-xl shadow-stone-200/50">
                {/* Header Tag */}
                <div className="flex items-center justify-between pb-4 border-b border-stone-100">
                  <div className="flex items-center gap-2">
                    <span className="flex h-2.5 w-2.5 rounded-full bg-emerald-500 animate-ping" />
                    <span className="text-xs font-bold uppercase tracking-wider text-[#086257]">
                      Live Shift Monitor
                    </span>
                  </div>
                  <span className="text-xs font-medium text-stone-400">Shift Pagi • RSUP Dr. Kariadi</span>
                </div>

                {/* Patient & Caregiver Match Display */}
                <div className="py-5 space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-medium text-stone-500">Pasien Terjadwal</span>
                      <h4 className="text-lg font-bold text-[#0F172A]">Bpk. Soedirman (68 Thn)</h4>
                      <p className="text-xs text-stone-500">Kamar Dahlia 304 • Pasca Operasi Orthopedi</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-[#086257] border border-emerald-200/60">
                      Aktif Didampingi
                    </span>
                  </div>

                  {/* Assigned Mitra Identity */}
                  <div className="flex items-center gap-3.5 p-3 rounded-xl bg-stone-50 border border-stone-200/60">
                    <div className="w-12 h-12 rounded-xl bg-[#086257] text-white flex items-center justify-center font-bold text-base">
                      NS
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-sm text-[#0F172A] truncate">
                          Ns. Siti Rahayu, S.Kep
                        </span>
                        <ShieldCheck size={14} className="text-blue-600 shrink-0" />
                      </div>
                      <p className="text-xs text-stone-500">STR Perawat Aktif • Level 3 Nurse Care</p>
                    </div>
                  </div>

                  {/* Realtime Tasks Timeline Checklist */}
                  <div className="space-y-2 pt-2">
                    <span className="text-xs font-bold text-stone-700 tracking-wide block">
                      Catatan Perawatan Harian Terakhir
                    </span>

                    <div className="flex items-start gap-3 text-xs text-stone-600">
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-medium text-stone-800">12:30 WIB</span> — Pengecekan tensi (125/82 mmHg) & reminder obat anti-nyeri.
                      </div>
                    </div>

                    <div className="flex items-start gap-3 text-xs text-stone-600">
                      <CheckCircle2 size={16} className="text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-medium text-stone-800">14:00 WIB</span> — Bantuan fisioterapi ringan dan mobilitas ke kamar mandi.
                      </div>
                    </div>

                    <div className="flex items-start gap-3 text-xs text-amber-700 bg-amber-50/70 p-2 rounded-lg border border-amber-200/50">
                      <Clock size={15} className="text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-medium">18:30 WIB</span> — Persiapan digital handover ke Mitra Shift Malam.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Footer Quick Action */}
                <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
                  <span className="text-xs text-stone-500">Estimasi Tiba Shift Baru: 18:45 WIB</span>
                  <Link
                    href="/preview-redesign/booking"
                    className="text-xs font-bold text-[#086257] hover:underline"
                  >
                    Simulasi Pesan →
                  </Link>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ================= ALUR PELAYANAN MEDIS BERSTRUKTUR ================= */}
      <section id="solusi" className="py-20 bg-white border-y border-stone-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-widest text-[#086257] mb-2">
              SOP Pelayanan Terstandarisasi
            </h2>
            <h3 className="text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight">
              Bukan sekadar penunggu pasien, <br className="hidden sm:block" />
              kami mendampingi secara profesional.
            </h3>
            <p className="mt-4 text-stone-600 text-sm sm:text-base">
              Setiap tahapan penugasan mitra terpantau secara legal, akurat melalui presensi GPS, dan transparan bagi keluarga pasien.
            </p>
          </div>

          {/* 4-Step Asymmetric Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            
            <div className="p-6 rounded-2xl bg-stone-50 border border-stone-200 hover:border-[#086257]/40 transition-all">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#086257] flex items-center justify-center font-bold text-base mb-4">
                1
              </div>
              <h4 className="text-lg font-bold text-[#0F172A] mb-2">Pemesanan 3 Menit</h4>
              <p className="text-sm text-stone-600 leading-relaxed">
                Tentukan rumah sakit, kamar, kebutuhan pendampingan, dan preferensi shift (12 jam atau 24 jam rotasi).
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-stone-50 border border-stone-200 hover:border-[#086257]/40 transition-all">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-base mb-4">
                2
              </div>
              <h4 className="text-lg font-bold text-[#0F172A] mb-2">Matching Mitra Resmi</h4>
              <p className="text-sm text-stone-600 leading-relaxed">
                Sistem menugaskan perawat terdekat yang memiliki kompetensi sesuai diagnosa spesifik pasien Anda.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-stone-50 border border-stone-200 hover:border-[#086257]/40 transition-all">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center font-bold text-base mb-4">
                3
              </div>
              <h4 className="text-lg font-bold text-[#0F172A] mb-2">Presensi Geofencing GPS</h4>
              <p className="text-sm text-stone-600 leading-relaxed">
                Mitra check-in di radius 100 meter RS. Anda menerima notifikasi bahwa mitra sudah tiba di kamar rawat.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-stone-50 border border-stone-200 hover:border-[#086257]/40 transition-all">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-800 flex items-center justify-center font-bold text-base mb-4">
                4
              </div>
              <h4 className="text-lg font-bold text-[#0F172A] mb-2">Laporan & Estafet Shift</h4>
              <p className="text-sm text-stone-600 leading-relaxed">
                Catatan obat & kondisi pasien tercatat rapi. Penggantian antar-shift wajib form serah terima digital.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* ================= TIERING HARGA TRANSPARAN ================= */}
      <section id="paket" className="py-20 bg-[#FAFAF9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-2xl mx-auto mb-16">
            <h2 className="text-xs font-bold uppercase tracking-widest text-[#086257] mb-2">
              Paket Fleksibel & Terjangkau
            </h2>
            <h3 className="text-3xl font-extrabold text-[#0F172A]">
              Transparansi Penuh, Tanpa Biaya Tersembunyi
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Bronze / Shift 12 Jam */}
            <div className="rounded-2xl bg-white border border-stone-200 p-8 flex flex-col justify-between hover:shadow-lg transition-all">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-3 py-1 rounded-full">
                  Bronze • Shift 12 Jam
                </span>
                <div className="mt-4 mb-2">
                  <span className="text-3xl font-extrabold text-[#0F172A]">Rp 150.000</span>
                  <span className="text-xs text-stone-500"> / shift 12 jam</span>
                </div>
                <p className="text-sm text-stone-600 mb-6">
                  Cocok untuk pendampingan rawat inap saat keluarga harus dinas kerja di siang hari.
                </p>
                <ul className="space-y-3 text-sm text-stone-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Pendampingan 12 Jam Penuh
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Bantuan Mobilitas & Ke Toilet
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Reminder Minum Obat Dokter
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Antre Resep Obat & Administrasi
                  </li>
                </ul>
              </div>
              <Link
                href="/preview-redesign/booking"
                className="mt-8 block text-center rounded-xl bg-stone-100 hover:bg-stone-200 text-[#0F172A] font-semibold py-3 transition-colors text-sm"
              >
                Pilih Bronze
              </Link>
            </div>

            {/* Silver / 24 Jam Rotasi (Popular) */}
            <div className="rounded-2xl bg-white border-2 border-[#086257] p-8 flex flex-col justify-between shadow-xl relative">
              <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#086257] text-white text-[11px] font-bold tracking-wider uppercase px-4 py-1 rounded-full shadow-sm">
                Paling Banyak Dipilih
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#086257] bg-emerald-50 px-3 py-1 rounded-full">
                  Silver • 24 Jam Estafet
                </span>
                <div className="mt-4 mb-2">
                  <span className="text-3xl font-extrabold text-[#0F172A]">Rp 280.000</span>
                  <span className="text-xs text-stone-500"> / 24 jam (2 Shift)</span>
                </div>
                <p className="text-sm text-stone-600 mb-6">
                  Pendampingan 24 jam penuh tanpa lelah, otomatis dirotasi oleh 2 mitra bergantian.
                </p>
                <ul className="space-y-3 text-sm text-stone-600">
                  <li className="flex items-center gap-2 font-medium text-stone-800">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Rotasi 2 Shift (07-19 & 19-07)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Laporan Serah Terima Digital
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Pemantauan Asupan Makanan
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Komunikasi Langsung via In-App Chat
                  </li>
                </ul>
              </div>
              <Link
                href="/preview-redesign/booking"
                className="mt-8 block text-center rounded-xl bg-[#086257] hover:bg-[#064e45] text-white font-semibold py-3 transition-colors text-sm shadow-md shadow-[#086257]/20"
              >
                Pilih Silver (24 Jam)
              </Link>
            </div>

            {/* Gold / Mingguan Pasca Bedah */}
            <div className="rounded-2xl bg-white border border-stone-200 p-8 flex flex-col justify-between hover:shadow-lg transition-all">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-3 py-1 rounded-full">
                  Gold • Paket Rawat Intensif
                </span>
                <div className="mt-4 mb-2">
                  <span className="text-3xl font-extrabold text-[#0F172A]">Rp 1.850.000</span>
                  <span className="text-xs text-stone-500"> / 7 hari penuh</span>
                </div>
                <p className="text-sm text-stone-600 mb-6">
                  Khusus pemulihan pasca operasi atau lansia tirah baring dengan perawat bersertifikasi STR.
                </p>
                <ul className="space-y-3 text-sm text-stone-600">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Didampingi Nurse Care (STR)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Higiene Pasien Bed-Rest & Mandi
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Supervisi Manajer Kasus PT
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-[#086257]" /> Prioritas Penggantian Cepat
                  </li>
                </ul>
              </div>
              <Link
                href="/preview-redesign/booking"
                className="mt-8 block text-center rounded-xl bg-stone-100 hover:bg-stone-200 text-[#0F172A] font-semibold py-3 transition-colors text-sm"
              >
                Pilih Gold
              </Link>
            </div>

          </div>
        </div>
      </section>

      {/* ================= CALL TO ACTION ================= */}
      <section className="py-20 bg-[#086257] text-white">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4">
            Berikan Pendampingan Terbaik untuk Orang Tersayang
          </h2>
          <p className="text-emerald-100 text-base max-w-2xl mx-auto mb-8">
            Jangan biarkan pasien merasa sendiri di ruang rawat. Mitra perawat terverifikasi kami siap siaga mendampingi hari ini.
          </p>
          <Link
            href="/preview-redesign/booking"
            className="inline-flex items-center gap-2 rounded-xl bg-white text-[#086257] hover:bg-stone-100 font-bold px-8 py-4 shadow-xl transition-all"
          >
            <span>Pesan Sekarang Tanpa Antre</span>
            <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* ================= MINIMAL FOOTER ================= */}
      <footer className="py-12 bg-[#0F172A] text-stone-400 text-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>© 2026 PT Penjaga Hati Indonesia. Hak Cipta Dilindungi.</p>
          <div className="flex items-center gap-6 text-xs text-stone-400">
            <Link href="/" className="hover:text-white">Halaman Utama Asli</Link>
            <Link href="/preview-redesign/booking" className="hover:text-white">Alur Booking Baru</Link>
            <Link href="/mitra/dashboard" className="hover:text-white">Portal Mitra</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
