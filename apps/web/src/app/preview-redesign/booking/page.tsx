"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Sparkles,
  Building2,
  User,
  Heart,
  CreditCard,
  QrCode,
  AlertCircle,
  Copy,
  UploadCloud,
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
    shiftType: "12_hours", // 12_hours atau 24_hours
    shiftTime: "07:00 - 19:00 (Pagi)",
    startDate: "2026-11-05",
    mitraPreference: "auto", // auto (rekomendasi PT) atau manual
    selectedMitraId: "",
    paymentMethod: "qris", // qris, va_bca, va_mandiri, manual
  });

  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const calculateTotal = () => {
    let base = formData.shiftType === "12_hours" ? 150000 : 280000;
    let adminFee = 5000;
    return base + adminFee;
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = () => {
    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSuccess(true);
    }, 1500);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] font-sans">
      {/* Top Header */}
      <header className="bg-white border-b border-stone-200 sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href="/preview-redesign"
            className="flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-[#086257]"
          >
            <ArrowLeft size={16} />
            <span>Kembali ke Ringkasan</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-semibold text-[#086257]">Sistem Penugasan Resmi PT</span>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-3xl mx-auto px-4 py-8 md:py-12">
        {/* Stepper Progress */}
        <div className="mb-8">
          <div className="flex items-center justify-between relative">
            <div className="absolute top-1/2 left-0 w-full h-0.5 bg-stone-200 -z-10 -translate-y-1/2" />
            
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${step >= 1 ? 'bg-[#086257] text-white' : 'bg-stone-200 text-stone-500'}`}>
              <span>1</span>
              <span>Data Pasien</span>
            </div>

            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${step >= 2 ? 'bg-[#086257] text-white' : 'bg-stone-200 text-stone-500'}`}>
              <span>2</span>
              <span>Shift & Mitra</span>
            </div>

            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold ${step >= 3 ? 'bg-[#086257] text-white' : 'bg-stone-200 text-stone-500'}`}>
              <span>3</span>
              <span>Pembayaran</span>
            </div>
          </div>
        </div>

        {/* Content Box */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 md:p-8 shadow-sm">
          {success ? (
            <div className="text-center py-10 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#086257] flex items-center justify-center mx-auto">
                <CheckCircle2 size={36} />
              </div>
              <h2 className="text-2xl font-bold text-[#0F172A]">Pesanan Berhasil Diajukan!</h2>
              <p className="text-sm text-stone-600 max-w-md mx-auto">
                Sistem telah meneruskan tugas pendampingan ke tim dispatcher PT Penjaga Hati. Mitra akan segera merapat ke lokasi rumah sakit.
              </p>
              <div className="pt-4 flex justify-center gap-3">
                <Link
                  href="/preview-redesign"
                  className="rounded-xl bg-[#086257] text-white font-semibold px-6 py-3 text-sm hover:bg-[#064e45]"
                >
                  Kembali ke Beranda
                </Link>
                <Link
                  href="/user/dashboard"
                  className="rounded-xl border border-stone-300 text-stone-700 font-semibold px-6 py-3 text-sm hover:bg-stone-50"
                >
                  Buka Dashboard Asli
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* ================= STEP 1: DATA PASIEN ================= */}
              {step === 1 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A]">Informasi Pasien Rawat Inap</h2>
                    <p className="text-xs text-stone-500 mt-1">Lengkapi data kondisi pasien untuk pencocokan mitra yang kompeten.</p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1.5">Nama Lengkap Pasien</label>
                      <input
                        type="text"
                        placeholder="Contoh: Bpk. Soedirman"
                        value={formData.patientName}
                        onChange={(e) => setFormData({ ...formData, patientName: e.target.value })}
                        className="w-full text-sm px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#086257]"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Usia Pasien</label>
                        <input
                          type="number"
                          placeholder="Tahun"
                          value={formData.patientAge}
                          onChange={(e) => setFormData({ ...formData, patientAge: e.target.value })}
                          className="w-full text-sm px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#086257]"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-stone-700 mb-1.5">Jenis Kelamin</label>
                        <select
                          value={formData.gender}
                          onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                          className="w-full text-sm px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#086257]"
                        >
                          <option>Laki-laki</option>
                          <option>Perempuan</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1.5">Rumah Sakit</label>
                      <input
                        type="text"
                        value={formData.hospital}
                        onChange={(e) => setFormData({ ...formData, hospital: e.target.value })}
                        className="w-full text-sm px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#086257]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1.5">Gedung / Ruang & No. Kamar</label>
                      <input
                        type="text"
                        placeholder="Contoh: Gedung Dahlia Lt. 3 Kamar 304"
                        value={formData.room}
                        onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                        className="w-full text-sm px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#086257]"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1.5">Kondisi / Diagnosa Singkat Pasien</label>
                      <textarea
                        rows={3}
                        placeholder="Contoh: Pasca operasi paha, butuh dibantu ke toilet & pengawasan infus"
                        value={formData.diagnosis}
                        onChange={(e) => setFormData({ ...formData, diagnosis: e.target.value })}
                        className="w-full text-sm px-4 py-3 rounded-xl border border-stone-200 focus:outline-none focus:border-[#086257]"
                      />
                    </div>
                  </div>

                  <div className="pt-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#086257] hover:bg-[#064e45] text-white font-semibold text-sm px-6 py-3"
                    >
                      <span>Lanjut: Pilih Shift & Mitra</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {/* ================= STEP 2: SHIFT & MITRA ================= */}
              {step === 2 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A]">Pilihan Shift & Model Penugasan</h2>
                    <p className="text-xs text-stone-500 mt-1">Standar shift 12 jam mencegah kelelahan perawat sehingga pasien tetap terawasi optimal.</p>
                  </div>

                  {/* Shift Selection */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div
                      onClick={() => setFormData({ ...formData, shiftType: "12_hours" })}
                      className={`cursor-pointer p-4 rounded-xl border-2 transition-all ${formData.shiftType === "12_hours" ? 'border-[#086257] bg-emerald-50/40' : 'border-stone-200 hover:border-stone-300'}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase text-[#086257]">Shift 12 Jam</span>
                        <span className="text-sm font-extrabold text-[#0F172A]">Rp 150.000</span>
                      </div>
                      <p className="text-xs text-stone-600">Pilihan: Siang (07:00-19:00) atau Malam (19:00-07:00). 1 Mitra berdedikasi.</p>
                    </div>

                    <div
                      onClick={() => setFormData({ ...formData, shiftType: "24_hours" })}
                      className={`cursor-pointer p-4 rounded-xl border-2 transition-all ${formData.shiftType === "24_hours" ? 'border-[#086257] bg-emerald-50/40' : 'border-stone-200 hover:border-stone-300'}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold uppercase text-[#086257]">24 Jam (2 Shift Rotasi)</span>
                        <span className="text-sm font-extrabold text-[#0F172A]">Rp 280.000</span>
                      </div>
                      <p className="text-xs text-stone-600">Otomatis dirotasi 2 mitra berbeda dengan laporan serah terima estafet digital.</p>
                    </div>
                  </div>

                  {/* Mitra Matching Option (Solving the Family Hesitation) */}
                  <div className="pt-2">
                    <label className="block text-xs font-semibold text-stone-700 mb-2">Metode Pemilihan Mitra Pendamping</label>
                    <div className="space-y-3">
                      <div
                        onClick={() => setFormData({ ...formData, mitraPreference: "auto" })}
                        className={`cursor-pointer p-4 rounded-xl border-2 flex items-start gap-3 transition-all ${formData.mitraPreference === "auto" ? 'border-[#086257] bg-emerald-50/30' : 'border-stone-200'}`}
                      >
                        <div className="w-5 h-5 rounded-full border-2 border-[#086257] flex items-center justify-center shrink-0 mt-0.5">
                          {formData.mitraPreference === "auto" && <div className="w-2.5 h-2.5 bg-[#086257] rounded-full" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-[#0F172A]">Tugaskan Otomatis oleh Sistem PT (Rekomendasi Utama)</span>
                            <span className="text-[10px] bg-emerald-100 text-[#086257] font-bold px-2 py-0.5 rounded-full">Paling Cepat</span>
                          </div>
                          <p className="text-xs text-stone-600 mt-0.5">
                            Sistem mencocokkan perawat terdekat yang memiliki sertifikasi sesuai kondisi penyakit pasien. Anda tidak perlu repot memilih.
                          </p>
                        </div>
                      </div>

                      <div
                        onClick={() => setFormData({ ...formData, mitraPreference: "manual" })}
                        className={`cursor-pointer p-4 rounded-xl border-2 flex items-start gap-3 transition-all ${formData.mitraPreference === "manual" ? 'border-[#086257] bg-emerald-50/30' : 'border-stone-200'}`}
                      >
                        <div className="w-5 h-5 rounded-full border-2 border-[#086257] flex items-center justify-center shrink-0 mt-0.5">
                          {formData.mitraPreference === "manual" && <div className="w-2.5 h-2.5 bg-[#086257] rounded-full" />}
                        </div>
                        <div>
                          <span className="text-sm font-bold text-[#0F172A]">Pilih Sendiri dari Daftar Mitra</span>
                          <p className="text-xs text-stone-600 mt-0.5">
                            Lihat profil, riwayat pengalaman, dan rating mitra yang sedang standby di sekitar RS.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 flex justify-between">
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm px-5 py-3 hover:bg-stone-50"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#086257] hover:bg-[#064e45] text-white font-semibold text-sm px-6 py-3"
                    >
                      <span>Lanjut: Pembayaran</span>
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
              )}

              {/* ================= STEP 3: PEMBAYARAN ================= */}
              {step === 3 && (
                <div className="space-y-6">
                  <div>
                    <h2 className="text-xl font-bold text-[#0F172A]">Konfirmasi & Metode Pembayaran</h2>
                    <p className="text-xs text-stone-500 mt-1">Pilih metode instan (QRIS / VA) untuk auto-dispatch tanpa antre approval manual.</p>
                  </div>

                  {/* Ringkasan Tagihan */}
                  <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
                    <div className="flex justify-between text-xs text-stone-600">
                      <span>Paket Pendampingan ({formData.shiftType === "12_hours" ? "12 Jam" : "24 Jam Rotasi"})</span>
                      <span className="font-semibold text-stone-900">
                        Rp {formData.shiftType === "12_hours" ? "150.000" : "280.000"}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-stone-600">
                      <span>Biaya Operasional & Asuransi Penugasan</span>
                      <span className="font-semibold text-stone-900">Rp 5.000</span>
                    </div>
                    <div className="pt-2 border-t border-stone-200 flex justify-between text-sm font-bold text-[#0F172A]">
                      <span>Total Tagihan</span>
                      <span className="text-base text-[#086257]">Rp {calculateTotal().toLocaleString("id-ID")}</span>
                    </div>
                  </div>

                  {/* Payment Methods */}
                  <div className="space-y-3">
                    <label className="block text-xs font-semibold text-stone-700">Pilih Metode Pembayaran</label>

                    {/* QRIS Instan */}
                    <div
                      onClick={() => setFormData({ ...formData, paymentMethod: "qris" })}
                      className={`cursor-pointer p-4 rounded-xl border-2 flex items-center justify-between transition-all ${formData.paymentMethod === "qris" ? 'border-[#086257] bg-emerald-50/40' : 'border-stone-200'}`}
                    >
                      <div className="flex items-center gap-3">
                        <QrCode size={20} className="text-[#086257]" />
                        <div>
                          <div className="text-xs font-bold text-[#0F172A]">QRIS Instan (BCA, GoPay, OVO, ShopeePay, Dana)</div>
                          <div className="text-[11px] text-stone-500">Otomatis terverifikasi dalam 5 detik</div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#086257]">Auto-Check</span>
                    </div>

                    {/* Virtual Account */}
                    <div
                      onClick={() => setFormData({ ...formData, paymentMethod: "va_bca" })}
                      className={`cursor-pointer p-4 rounded-xl border-2 flex items-center justify-between transition-all ${formData.paymentMethod === "va_bca" ? 'border-[#086257] bg-emerald-50/40' : 'border-stone-200'}`}
                    >
                      <div className="flex items-center gap-3">
                        <CreditCard size={20} className="text-[#086257]" />
                        <div>
                          <div className="text-xs font-bold text-[#0F172A]">BCA Virtual Account</div>
                          <div className="text-[11px] text-stone-500">Konfirmasi otomatis tanpa upload struk</div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#086257]">Auto-Check</span>
                    </div>

                    {/* Transfer Bank Manual (Fallback) */}
                    <div
                      onClick={() => setFormData({ ...formData, paymentMethod: "manual" })}
                      className={`cursor-pointer p-4 rounded-xl border-2 flex items-center justify-between transition-all ${formData.paymentMethod === "manual" ? 'border-[#086257] bg-emerald-50/40' : 'border-stone-200'}`}
                    >
                      <div className="flex items-center gap-3">
                        <Building2 size={20} className="text-stone-500" />
                        <div>
                          <div className="text-xs font-bold text-[#0F172A]">Transfer Manual Bank Mandiri (PT Penjaga Hati)</div>
                          <div className="text-[11px] text-stone-500">Memerlukan verifikasi admin (10-15 menit)</div>
                        </div>
                      </div>
                      <span className="text-xs font-medium text-stone-400">Manual</span>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-4 flex justify-between">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="rounded-xl border border-stone-300 text-stone-700 font-semibold text-sm px-5 py-3 hover:bg-stone-50"
                    >
                      Kembali
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleSubmit}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#086257] hover:bg-[#064e45] text-white font-semibold text-sm px-7 py-3 shadow-md shadow-[#086257]/20"
                    >
                      {isSubmitting ? (
                        <span>Memproses Pesanan...</span>
                      ) : (
                        <>
                          <span>Konfirmasi & Bayar Sekarang</span>
                          <CheckCircle2 size={16} />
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
