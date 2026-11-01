"use client";

export const dynamic = "force-dynamic";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Building2,
  User,
  Heart,
  CreditCard,
  QrCode,
  AlertCircle,
  FileText,
  Calendar,
  Lock,
  PhoneCall,
  Check
} from "lucide-react";

export default function BookingRedesignPreview() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form State
  const [formData, setFormData] = useState({
    patientName: "",
    patientAge: "",
    gender: "Laki-laki",
    hospital: "RSUP Dr. Kariadi Semarang",
    room: "",
    diagnosis: "",
    specialNeeds: [] as string[],
    shiftType: "12_hours", // 12_hours atau 24_hours
    shiftTime: "07:00 - 19:00 (Pagi)",
    startDate: "2026-11-05",
    mitraPreference: "auto", // auto (rekomendasi PT) atau manual
    selectedMitraId: "",
    paymentMethod: "qris", // qris, va_bca, va_mandiri, manual
    contactPhone: "",
    agreementChecked: false
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const calculateTotal = () => {
    let base = formData.shiftType === "12_hours" ? 150000 : 280000;
    let adminFee = 5000;
    return base + adminFee;
  };

  const toggleSpecialNeed = (need: string) => {
    setFormData((prev) => ({
      ...prev,
      specialNeeds: prev.specialNeeds.includes(need)
        ? prev.specialNeeds.filter((n) => n !== need)
        : [...prev.specialNeeds, need]
    }));
  };

  const handleSubmit = () => {
    if (!formData.agreementChecked) {
      alert("Harap centang persetujuan syarat & ketentuan pendampingan.");
      return;
    }
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSuccess(true);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans antialiased">
      {/* ================= CLINICAL HEADER ================= */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/preview-redesign"
            className="flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-[#0F172A] transition-colors"
          >
            <ArrowLeft size={14} />
            <span>Kembali ke Ringkasan</span>
          </Link>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck size={16} className="text-emerald-600" />
            <span className="font-semibold text-slate-800">Sistem Penugasan Resmi PT Penjaga Hati</span>
          </div>
        </div>
      </header>

      {/* ================= MAIN WIZARD ================= */}
      <main className="max-w-3xl mx-auto px-4 py-8 md:py-12">
        
        {/* Step Indicator Header (Clean Horizontal Tabs) */}
        <div className="mb-8 border-b border-slate-200 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Langkah {step} dari 3
              </span>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] mt-0.5">
                {step === 1 && "Formulir Klinis & Kondisi Pasien"}
                {step === 2 && "Pilihan Shift & Model Penugasan"}
                {step === 3 && "Verifikasi & Konfirmasi Pembayaran"}
              </h1>
            </div>
            
            {/* Minimal Numerical Indicator */}
            <div className="flex items-center gap-2">
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${step === 1 ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-500'}`}>1</span>
              <span className="text-slate-300">—</span>
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${step === 2 ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-500'}`}>2</span>
              <span className="text-slate-300">—</span>
              <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${step === 3 ? 'bg-[#0F172A] text-white' : 'bg-slate-100 text-slate-500'}`}>3</span>
            </div>
          </div>
        </div>

        {/* Wizard Card Container */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 shadow-sm">
          {success ? (
            <div className="text-center py-10 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto">
                <CheckCircle2 size={32} />
              </div>
              <h2 className="text-2xl font-bold text-[#0F172A]">Tugas Pendampingan Terdaftar</h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                Dispatcher kantor pusat PT Penjaga Hati Indonesia segera mengonfirmasi mitra terverifikasi untuk merapat ke <strong>{formData.hospital}</strong>. Surat Tugas Resmi akan diterbitkan di portal.
              </p>
              
              <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-left max-w-sm mx-auto space-y-1.5 my-4">
                <div className="flex justify-between text-slate-500">
                  <span>Nama Pasien:</span>
                  <span className="font-semibold text-slate-800">{formData.patientName || "Bpk. Soedirman"}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Durasi:</span>
                  <span className="font-semibold text-slate-800">{formData.shiftType === "12_hours" ? "12 Jam" : "24 Jam (2 Shift)"}</span>
                </div>
                <div className="flex justify-between text-slate-500">
                  <span>Status:</span>
                  <span className="font-bold text-emerald-700">Terkonfirmasi Otomatis</span>
                </div>
              </div>

              <div className="pt-2 flex justify-center gap-3">
                <Link
                  href="/preview-redesign"
                  className="rounded-lg bg-[#0F172A] text-white font-bold px-5 py-3 text-xs hover:bg-slate-800"
                >
                  Kembali ke Beranda
                </Link>
                <Link
                  href="/user/dashboard"
                  className="rounded-lg border border-slate-300 text-slate-700 font-bold px-5 py-3 text-xs hover:bg-slate-50"
                >
                  Buka Portal Keluarga
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* ================= STEP 1: DATA PASIEN ================= */}
              {step === 1 && (
                <div className="space-y-6">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-start gap-2.5">
                    <FileText size={16} className="text-slate-500 shrink-0 mt-0.5" />
                    <span>Data kondisi fisik dibutuhkan agar kantor dispatcher menugaskan mitra yang memiliki kompetensi sesuai (misal: penanganan luka decubitus atau pendampingan tirah baring).</span>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">Nama Lengkap Pasien *</label>
                      <input
                        type="text"
                        placeholder="Contoh: Soedirman Hadipranoto"
                        value={formData.patientName}
                        onChange={(e) => setFormData({ ...formData, patientName: e.target.value })}
                        className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0F172A]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-800 mb-1.5">Usia Pasien (Tahun) *</label>
                        <input
                          type="number"
                          placeholder="Contoh: 68"
                          value={formData.patientAge}
                          onChange={(e) => setFormData({ ...formData, patientAge: e.target.value })}
                          className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0F172A]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-800 mb-1.5">Jenis Kelamin Pasien *</label>
                        <select
                          value={formData.gender}
                          onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                          className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0F172A] bg-white"
                        >
                          <option>Laki-laki</option>
                          <option>Perempuan</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">Nama Rumah Sakit *</label>
                      <input
                        type="text"
                        value={formData.hospital}
                        onChange={(e) => setFormData({ ...formData, hospital: e.target.value })}
                        className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0F172A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">Gedung / Ruang Perawatan & No. Kamar *</label>
                      <input
                        type="text"
                        placeholder="Contoh: Paviliun Garuda Lt. 2 Kamar 208"
                        value={formData.room}
                        onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                        className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0F172A]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-1.5">Diagnosa atau Keluhan Utama Pasien</label>
                      <textarea
                        rows={2}
                        placeholder="Contoh: Pasca operasi paha kiri, tirah baring total, infus di tangan kanan."
                        value={formData.diagnosis}
                        onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                        className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:border-[#0F172A]"
                      />
                    </div>

                    {/* Checkbox Kebutuhan Khusus Pasien */}
                    <div>
                      <label className="block text-xs font-bold text-slate-800 mb-2">Bantuan Khusus yang Diperlukan:</label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {[
                          "Bantuan miring berkala (Cegah Dekubitus)",
                          "Bantuan menyeka / mandi di kasur",
                          "Penggantian popok dewasa berkala",
                          "Pengawasan infus & bel darurat",
                          "Bantuan suap makan & minum obat"
                        ].map((need, idx) => (
                          <label
                            key={idx}
                            onClick={() => toggleSpecialNeed(need)}
                            className={`p-2.5 rounded-lg border flex items-center gap-2 cursor-pointer transition-colors ${
                              formData.specialNeeds.includes(need)
                                ? "bg-slate-100 border-[#0F172A] text-slate-900 font-semibold"
                                : "bg-white border-slate-200 text-slate-600 hover:border-slate-300"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={formData.specialNeeds.includes(need)}
                              readOnly
                              className="rounded border-slate-300 text-[#0F172A]"
                            />
                            <span>{need}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-xs px-6 py-3 transition-colors"
                    >
                      <span>Lanjut ke Pilihan Shift</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* ================= STEP 2: PILIHAN SHIFT & MITRA ================= */}
              {step === 2 && (
                <div className="space-y-6">
                  
                  {/* Pilihan Shift Durasi */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 mb-2">Durasi Pendampingan Pasien</label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      
                      <div
                        onClick={() => setFormData({ ...formData, shiftType: "12_hours" })}
                        className={`cursor-pointer p-4 rounded-xl border-2 transition-all ${
                          formData.shiftType === "12_hours"
                            ? "border-[#0F172A] bg-slate-50"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-[#0F172A]">Shift 12 Jam (Tunggal)</span>
                          <span className="text-xs font-black text-slate-900">Rp 150.000</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed mb-3">
                          1 Mitra mendampingi 12 jam penuh. Pilihan waktu: Siang (07-19) atau Malam (19-07).
                        </p>
                        {formData.shiftType === "12_hours" && (
                          <div className="pt-2 border-t border-slate-200">
                            <label className="block text-[10px] font-bold text-slate-600 mb-1">Pilih Jam Jaga:</label>
                            <select
                              value={formData.shiftTime}
                              onChange={(e) => setFormData({ ...formData, shiftTime: e.target.value })}
                              className="w-full text-xs p-1.5 rounded border border-slate-300 bg-white"
                            >
                              <option>07:00 - 19:00 (Shift Siang)</option>
                              <option>19:00 - 07:00 (Shift Malam)</option>
                            </select>
                          </div>
                        )}
                      </div>

                      <div
                        onClick={() => setFormData({ ...formData, shiftType: "24_hours" })}
                        className={`cursor-pointer p-4 rounded-xl border-2 transition-all ${
                          formData.shiftType === "24_hours"
                            ? "border-[#0F172A] bg-slate-50"
                            : "border-slate-200 hover:border-slate-300 bg-white"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-bold text-[#0F172A]">24 Jam Estafet (2 Shift)</span>
                          <span className="text-xs font-black text-slate-900">Rp 280.000</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed mb-2">
                          Mencegah kejenuhan kerja. Jam 19:00 dilakukan pergantian mitra dengan serah terima catatan klinis.
                        </p>
                        <span className="inline-block text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          Standar SOP Keselamatan Pasien PT
                        </span>
                      </div>

                    </div>
                  </div>

                  {/* Model Penugasan Mitra */}
                  <div className="pt-2">
                    <label className="block text-xs font-bold text-slate-800 mb-2">Metode Penugasan Mitra Pendamping</label>
                    <div className="space-y-3">
                      
                      <div
                        onClick={() => setFormData({ ...formData, mitraPreference: "auto" })}
                        className={`cursor-pointer p-4 rounded-xl border-2 flex items-start gap-3 transition-all ${
                          formData.mitraPreference === "auto"
                            ? "border-[#0F172A] bg-slate-50"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="w-4 h-4 rounded-full border-2 border-[#0F172A] flex items-center justify-center shrink-0 mt-0.5">
                          {formData.mitraPreference === "auto" && <div className="w-2 h-2 bg-[#0F172A] rounded-full" />}
                        </div>
                        <div className="text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">Auto-Dispatch oleh Kantor PT (Direkomendasikan)</span>
                            <span className="text-[10px] bg-slate-200 text-slate-800 font-bold px-1.5 py-0.5 rounded">Terkontrol</span>
                          </div>
                          <p className="text-slate-500 mt-1 leading-relaxed">
                            Sistem mencocokkan mitra berijazah/sertifikasi paling sesuai dengan diagnosa pasien yang sedang berada dalam radius 5 km dari rumah sakit.
                          </p>
                        </div>
                      </div>

                      <div
                        onClick={() => setFormData({ ...formData, mitraPreference: "manual" })}
                        className={`cursor-pointer p-4 rounded-xl border-2 flex items-start gap-3 transition-all ${
                          formData.mitraPreference === "manual"
                            ? "border-[#0F172A] bg-slate-50"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <div className="w-4 h-4 rounded-full border-2 border-[#0F172A] flex items-center justify-center shrink-0 mt-0.5">
                          {formData.mitraPreference === "manual" && <div className="w-2 h-2 bg-[#0F172A] rounded-full" />}
                        </div>
                        <div className="text-xs">
                          <span className="font-bold text-slate-900">Pilih Mitra Tertentu</span>
                          <p className="text-slate-500 mt-1 leading-relaxed">
                            Lihat daftar perawat yang sedang siaga untuk memilih perawat pria/wanita berdasarkan profil dan ulasan tugas terdahulu.
                          </p>
                        </div>
                      </div>

                    </div>
                  </div>

                  <div className="pt-4 flex justify-between border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="rounded-lg border border-slate-300 text-slate-700 font-bold text-xs px-5 py-3 hover:bg-slate-50"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-xs px-6 py-3 transition-colors"
                    >
                      <span>Lanjut ke Pembayaran</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              )}

              {/* ================= STEP 3: PEMBAYARAN & LEGAL AGREEMENT ================= */}
              {step === 3 && (
                <div className="space-y-6">
                  
                  {/* Ringkasan Tagihan */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                      Ringkasan Biaya Resmi
                    </span>
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Jasa Pendampingan ({formData.shiftType === "12_hours" ? "12 Jam" : "24 Jam (2 Shift)"})</span>
                      <span className="font-bold text-slate-900">
                        Rp {formData.shiftType === "12_hours" ? "150.000" : "280.000"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-slate-600">
                      <span>Biaya Operasional & Asuransi Supervisi PT</span>
                      <span className="font-bold text-slate-900">Rp 5.000</span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-black text-[#0F172A]">
                      <span>Total Tagihan Bersih:</span>
                      <span className="text-base text-emerald-700">Rp {calculateTotal().toLocaleString("id-ID")}</span>
                    </div>
                  </div>

                  {/* Pilihan Metode Pembayaran */}
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-slate-800">Pilih Metode Pembayaran Resmi</label>

                    {/* QRIS Otomatis */}
                    <div
                      onClick={() => setFormData({ ...formData, paymentMethod: "qris" })}
                      className={`cursor-pointer p-3.5 rounded-lg border-2 flex items-center justify-between transition-all ${
                        formData.paymentMethod === "qris" ? "border-[#0F172A] bg-slate-50" : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <QrCode size={18} className="text-slate-800" />
                        <div className="text-xs">
                          <span className="font-bold text-slate-900 block">QRIS Dinamis (BCA, GoPay, OVO, ShopeePay, Dana, Mandiri)</span>
                          <span className="text-[11px] text-slate-500">Verifikasi instan otomatis tanpa perlu upload struk bukti</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        Instan
                      </span>
                    </div>

                    {/* Virtual Account BCA */}
                    <div
                      onClick={() => setFormData({ ...formData, paymentMethod: "va_bca" })}
                      className={`cursor-pointer p-3.5 rounded-lg border-2 flex items-center justify-between transition-all ${
                        formData.paymentMethod === "va_bca" ? "border-[#0F172A] bg-slate-50" : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <CreditCard size={18} className="text-slate-800" />
                        <div className="text-xs">
                          <span className="font-bold text-slate-900 block">BCA Virtual Account</span>
                          <span className="text-[11px] text-slate-500">Konfirmasi otomatis 24 jam</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        Instan
                      </span>
                    </div>

                    {/* Rekening Perusahaan Manual */}
                    <div
                      onClick={() => setFormData({ ...formData, paymentMethod: "manual" })}
                      className={`cursor-pointer p-3.5 rounded-lg border-2 flex items-center justify-between transition-all ${
                        formData.paymentMethod === "manual" ? "border-[#0F172A] bg-slate-50" : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <Building2 size={18} className="text-slate-600" />
                        <div className="text-xs">
                          <span className="font-bold text-slate-900 block">Transfer Manual ke Rekening PT Penjaga Hati Indonesia</span>
                          <span className="text-[11px] text-slate-500">Bank Mandiri No. Rek: 136-00-1234567-8 (Verifikasi 5-10 menit)</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                        Manual
                      </span>
                    </div>
                  </div>

                  {/* Persetujuan Legalitas (Anti-Sengketa) */}
                  <div className="pt-2">
                    <label className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-start gap-2.5 cursor-pointer text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={formData.agreementChecked}
                        onChange={(e) => setFormData({ ...formData, agreementChecked: e.target.checked })}
                        className="rounded border-slate-300 text-[#0F172A] mt-0.5"
                      />
                      <span className="leading-relaxed">
                        Saya memahami bahwa pendamping bertugas membantu ADL (mandi, makan, mobilitas) dan pengawasan non-invasif. Tindakan medis injeksi obat langsung tetap merupakan kewenangan perawat jaga RS.
                      </span>
                    </label>
                  </div>

                  <div className="pt-4 flex justify-between border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="rounded-lg border border-slate-300 text-slate-700 font-bold text-xs px-5 py-3 hover:bg-slate-50"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleSubmit}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 text-white font-bold text-xs px-7 py-3 transition-colors shadow-sm disabled:opacity-50"
                    >
                      {isSubmitting ? (
                        <span>Menerbitkan Surat Tugas...</span>
                      ) : (
                        <>
                          <span>Konfirmasi & Terbitkan Penugasan</span>
                          <CheckCircle2 size={14} className="text-emerald-400" />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

      </main>
    </div>
  );
}
