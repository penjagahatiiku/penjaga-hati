import { ArrowLeft, CheckCircle2, CreditCard, Loader2, UploadCloud, FileText } from "lucide-react";
import React, { useEffect, useState } from "react";
import Image from "next/image";
import type { BookingHospital, BookingMitra, BookingPackage } from "./booking-props";

interface PaymentConfirmationStepProps {
  formData: {
    patientName: string;
    patientAge: string;
    hospitalId: string;
    roomNumber: string;
    diagnosis: string;
    mitraId: string;
    packageId: string;
    durationHours: string;
    startDate: string;
    startTime: string;
    paymentProof: File | null;
  };
  hospitals: BookingHospital[];
  mitras: BookingMitra[];
  packages: BookingPackage[];
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  handlePrev: () => void;
  handleSubmit: () => Promise<void>;
  isSubmitting: boolean;
}

export default function PaymentConfirmationStep({
  formData,
  hospitals,
  mitras,
  packages,
  handleFileChange,
  handlePrev,
  handleSubmit,
  isSubmitting,
}: PaymentConfirmationStepProps) {
  const selectedHospital = hospitals.find(h => h.id === formData.hospitalId);
  const selectedMitra = mitras.find(m => m.id === formData.mitraId);
  const mitraUser = Array.isArray(selectedMitra?.users) ? selectedMitra.users[0] : selectedMitra?.users;
  const selectedPackage = packages.find(p => p.id === formData.packageId);

  // Preview bukti transfer (khusus gambar). PDF ditampilkan sebagai ikon.
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const isImage = formData.paymentProof?.type.startsWith("image/");

  useEffect(() => {
    if (formData.paymentProof && isImage) {
      const url = URL.createObjectURL(formData.paymentProof);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
  }, [formData.paymentProof, isImage]);

  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col gap-1.5 mb-7">
        <h1 className="font-extrabold text-indigo-950 text-2xl">Konfirmasi & Pembayaran</h1>
        <p className="text-slate-500 text-sm">Tinjau kembali data pesanan Anda dan selesaikan pembayaran transfer</p>
      </div>

      <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 mb-8 space-y-6">
        <div>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Informasi Pasien</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-400 text-xs mb-0.5">Nama Pasien</p>
              <p className="font-bold text-indigo-950">{formData.patientName || "-"}</p>
            </div>
            <div>
              <p className="text-slate-400 text-xs mb-0.5">Usia Pasien</p>
              <p className="font-bold text-indigo-950">{formData.patientAge || "-"} Tahun</p>
            </div>
            <div>
              <p className="text-slate-400 text-xs mb-0.5">Rumah Sakit</p>
              <p className="font-bold text-indigo-950">{selectedHospital?.name || "-"}</p>
            </div>
            <div>
              <p className="text-slate-400 text-xs mb-0.5">Kamar / Bangsal</p>
              <p className="font-bold text-indigo-950">{formData.roomNumber || "-"}</p>
            </div>
          </div>
        </div>

        <div className="w-full h-px bg-slate-200" />

        <div>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Detail Pendampingan</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-400 text-xs mb-0.5">Paket Layanan</p>
              <p className="font-bold text-rose-500">{selectedPackage?.name || "-"}</p>
            </div>
            <div className="col-span-2">
              <p className="text-slate-400 text-xs mb-1.5">Mitra Ditunjuk</p>
              <div className="flex items-center gap-3">
                {mitraUser?.avatar_url ? (
                  <Image
                    src={mitraUser.avatar_url}
                    alt={mitraUser?.full_name || "Mitra"}
                    width={40} height={40} className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 ${
                    selectedMitra?.gender === "Perempuan" ? "bg-pink-500" : "bg-blue-500"
                  }`}>
                    {(mitraUser?.full_name || "M").charAt(0)}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-bold text-indigo-950 truncate">{mitraUser?.full_name || "-"}</p>
                  {selectedMitra?.specializations && selectedMitra.specializations.length > 0 && (
                    <p className="text-[11px] text-slate-500 truncate">
                      {selectedMitra.specializations.slice(0, 2).join(", ")}
                    </p>
                  )}
                </div>
              </div>
            </div>
            <div>
              <p className="text-slate-400 text-xs mb-0.5">Waktu Mulai</p>
              <p className="font-bold text-indigo-950">{formData.startDate} pukul {formData.startTime}</p>
            </div>
            <div>
              <p className="text-slate-400 text-xs mb-0.5">Total Tagihan</p>
              <p className="font-black text-rose-500 text-base">
                Rp {Number(selectedPackage?.base_price ?? selectedPackage?.price_per_unit ?? 0).toLocaleString('id-ID')}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-6 border border-indigo-100 mb-8 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <CreditCard className="text-indigo-600 w-5 h-5" />
          <h3 className="font-bold text-indigo-950 text-base">Instruksi Transfer Bank</h3>
        </div>

        <div className="bg-indigo-50/60 rounded-xl p-4 mb-5 border border-indigo-100">
          <p className="text-xs text-slate-600 mb-2">Silakan lakukan transfer sesuai nominal tagihan ke rekening resmi Penjaga Hati:</p>
          <div className="font-mono font-black text-xl text-indigo-950">BCA â€” 8830 1928 44</div>
          <p className="text-xs text-indigo-600 font-bold mt-1">a.n. PT Penjaga Hati Indonesia</p>
        </div>

        <div className="flex flex-col gap-2">
          <label className="font-bold text-indigo-950 text-xs uppercase tracking-wider">
            Unggah Bukti Transfer <span className="text-rose-500">*</span>
          </label>
          <label className={`flex flex-col items-center justify-center w-full min-h-[8rem] border-2 border-dashed rounded-2xl cursor-pointer transition-all overflow-hidden ${
            formData.paymentProof ? 'border-emerald-500 bg-emerald-50/50' : 'border-slate-300 bg-slate-50 hover:bg-slate-100'
          }`}>
            <div className="flex flex-col items-center justify-center py-5 px-4 w-full">
              {formData.paymentProof ? (
                <>
                  {isImage && previewUrl ? (
                    <Image
                      src={previewUrl}
                      alt="Preview bukti transfer"
                      width={96} height={96} className="w-24 h-24 object-cover rounded-xl border border-emerald-200 shadow-sm mb-3"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-emerald-100 flex items-center justify-center mb-3">
                      <FileText className="w-8 h-8 text-emerald-600" />
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <p className="text-xs font-bold text-emerald-700 max-w-[220px] truncate">{formData.paymentProof.name}</p>
                  </div>
                  <p className="text-[10px] text-emerald-600/70 mt-1">Klik untuk mengganti file</p>
                </>
              ) : (
                <>
                  <UploadCloud className="w-8 h-8 mb-2 text-slate-400" />
                  <p className="mb-1 text-xs text-slate-600"><span className="font-bold text-emerald-600">Klik untuk unggah file</span> atau drag & drop</p>
                  <p className="text-[10px] text-slate-400">PNG, JPG, PDF (Maks. 5MB)</p>
                </>
              )}
            </div>
            <input type="file" className="hidden" accept="image/png, image/jpeg, application/pdf" onChange={handleFileChange} />
          </label>
        </div>
      </div>

      <div className="flex items-center justify-between pt-6 border-t border-slate-100">
        <button 
          type="button"
          onClick={handlePrev} 
          className="rounded-full py-3.5 px-6 border border-slate-300 text-slate-600 font-semibold hover:bg-slate-50 transition-colors text-xs flex items-center gap-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Ubah Paket</span>
        </button>
        {formData.paymentProof ? (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="flex items-center rounded-full py-3.5 px-8 gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-lg shadow-emerald-200 disabled:opacity-50 transition-all"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Memproses Pesanan...</span>
              </>
            ) : (
              <>
                <span>Kirim Pesanan & Bukti TF</span>
                <CheckCircle2 className="w-4 h-4" />
              </>
            )}
          </button>
        ) : (
          <button 
            type="button"
            disabled 
            className="flex items-center rounded-full py-3.5 px-8 gap-2 bg-slate-200 text-slate-400 font-bold text-xs cursor-not-allowed"
          >
            <span>Upload Bukti TF Dulu</span>
          </button>
        )}
      </div>
    </div>
  );
}




