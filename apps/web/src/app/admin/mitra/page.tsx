"use client";

import { Search, Star, Loader2, CheckCircle, Users, Plus, X } from "lucide-react";
import { useState, useEffect } from "react";
import Link from "next/link";

import { toast } from "@/utils/toast";
import { registerMitraAction, getMitrasAction } from "./actions";
import MiniMap from "@/components/ui/MiniMap";

type MitraRow = { id: string; specializations?: string[] | null; average_rating?: number | null; total_reviews?: number | null; is_verified?: boolean | null; verified_effective?: boolean | null; is_available?: boolean | null; latitude?: number | null; longitude?: number | null; location_updated_at?: string | null; users?: { id?: string; full_name?: string | null; phone?: string | null; created_at?: string | null } | { id?: string; full_name?: string | null; phone?: string | null; created_at?: string | null }[] | null };

export default function AdminMitraPage() {
  const [mitras, setMitras] = useState<MitraRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
    gender: "Perempuan",
    skills: "",
    bank_name: "",
    bank_account_number: "",
    bank_account_name: ""
  });

  const fetchMitras = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await getMitrasAction();
      setMitras(data as MitraRow[]);
    } catch (error) {
      console.error("Failed to fetch mitras:", error);
      setErrorMsg(error instanceof Error ? error.message : "Gagal memuat data mitra.");
    }
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    fetchMitras();
  }, []);



  const handleAddMitra = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const form = e.currentTarget;
      const formData = new FormData(form);
      
      const result = await registerMitraAction(formData);
      if (result.success) {
        toast.success("Undangan terkirim", "Mitra mengatur kata sandi sendiri lewat tautan email. Kata sandi tidak ditampilkan.");
        setIsModalOpen(false);
        setFormData({
          full_name: "",
          email: "",
          phone: "",
          gender: "Perempuan",
          skills: "",
          bank_name: "",
          bank_account_number: "",
          bank_account_name: ""
        });
        fetchMitras();
      } else {
        toast.error(result.error || "Gagal mendaftarkan mitra.");
      }
    } catch (error) {
      console.error(error);
      toast.error("Terjadi kesalahan sistem.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredMitras = mitras.filter(m => {
    if (!searchTerm) return true;
    const user = Array.isArray(m.users) ? m.users[0] : m.users;
    if (!user) return false;
    return (user.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            user.phone?.toLowerCase().includes(searchTerm.toLowerCase()));
  });

  const getInitials = (name: string) => {
    if (!name) return "M";
    return name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
  };

  return (
    <div className="flex flex-col flex-1 overflow-hidden gap-6 p-8 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 mb-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-ink text-2xl">Mitra</h1>
          <p className="text-muted text-sm">Periksa dokumen, status verifikasi, dan ketersediaan mitra.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="min-h-[44px] flex items-center justify-center gap-2 rounded-full py-2 px-4 bg-brand text-white font-medium text-sm hover:bg-brand-strong transition-colors  cursor-pointer w-full sm:w-auto shrink-0"
        >
          <Plus size={16} />
          <span>Undang Mitra</span>
        </button>
      </div>

      {/* Tabs / Filters */}
      <div className="flex border-b border-line shrink-0">
        <div className="py-3 px-6 border-b-2 border-ink text-ink font-medium text-sm cursor-pointer">
          Semua Mitra ({mitras.length})
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center flex-1 rounded-control py-2 px-3 gap-2 bg-surface border border-line  focus-within:border-brand focus-within:ring-1 focus-within:ring-brand transition-colors">
          <Search size={16} className="text-muted" />
          <input
            type="text"
            placeholder="Cari nama atau email mitra..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="min-h-[44px] bg-transparent outline-none text-base text-ink placeholder:text-muted w-full"
          />
        </div>
      </div>

      {/* Table Content */}
      <div className="flex flex-col flex-1 overflow-hidden rounded-card bg-surface border border-line ">
        <div className="table-scroll max-w-full flex-1">
          <table className="w-full text-left border-collapse relative min-w-[800px]">
            <thead className="sticky top-0 bg-brand-tint border-b border-line z-10">
              <tr>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-64">Mitra</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-32">Ulasan</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Keahlian</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-32">Status</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-56">Lokasi Terakhir</th>
                    <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] w-48 text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line overflow-y-auto">
              {errorMsg ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <p className="text-sm text-danger">{errorMsg}</p>
                    <button type="button" onClick={fetchMitras} className="min-h-[44px] mt-2 text-sm font-bold text-ink underline">Coba Lagi</button>
                  </td>
                </tr>
              ) : loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-brand-strong mx-auto" />
                    <p className="text-sm text-muted mt-2">Memuat daftar mitra</p>
                  </td>
                </tr>
              ) : filteredMitras.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Users size={32} className="text-line" />
                      <p className="text-sm font-medium text-ink">Belum ada mitra yang cocok</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredMitras.map((mitra) => {
                  const user = Array.isArray(mitra.users) ? mitra.users[0] : mitra.users;
                  return (
                  <tr key={mitra.id} className={`${mitra.verified_effective ? 'hover:bg-page' : 'bg-warning-soft/30 hover:bg-warning-soft'} transition-colors`}>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-control flex items-center justify-center text-white font-bold text-sm  ${mitra.verified_effective ? 'bg-ink' : 'bg-muted'}`}>
                          {getInitials(user?.full_name ?? "")}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium text-ink text-sm">{user?.full_name || 'Tanpa Nama'}</span>
                          <span className="text-muted text-[13px]">WA: {user?.phone || "belum diisi"}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {mitra.average_rating ? (
                        <div className="flex items-center gap-1">
                          <Star size={14} fill="#FFC531" className="text-accent" />
                          <span className="font-bold text-ink text-sm">{mitra.average_rating}</span>
                          <span className="text-muted text-[13px]">({mitra.total_reviews ?? 0} ulasan)</span>
                        </div>
                      ) : (
                        <span className="text-muted text-[13px] italic">Belum ada</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {mitra.specializations && mitra.specializations.length > 0 ? (
                          mitra.specializations.slice(0, 3).map((skill: string, idx: number) => (
                            <span key={idx} className="rounded-control py-0.5 px-1.5 bg-line text-muted text-[13px] font-medium border border-line">
                              {skill}
                            </span>
                          ))
                        ) : (
                          <span className="text-muted text-[13px] italic">-</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      {mitra.verified_effective ? (
                        <div className="flex items-center w-fit rounded-control py-0.5 px-2 gap-1.5 bg-brand-tint border border-line">
                          <div className="rounded-full bg-brand w-1.5 h-1.5" />
                          <span className="font-medium text-brand-strong text-[13px]">Aktif</span>
                        </div>
                      ) : (
                        <div className="flex items-center w-fit rounded-control py-0.5 px-2 gap-1.5 bg-warning-soft border border-line">
                          <div className="rounded-full bg-warning w-1.5 h-1.5" />
                          <span className="font-medium text-warning text-[13px]">Menunggu Verifikasi</span>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <MiniMap latitude={mitra.latitude} longitude={mitra.longitude} label={user?.full_name ?? "mitra"} heightClass="h-24" />
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/admin/mitra/${mitra.id}`} className="min-h-[44px] rounded-full py-1.5 px-3 border border-line bg-surface text-ink font-medium text-sm hover:bg-page transition-colors  flex items-center gap-1">
                          Lihat Detail
                        </Link>
                      </div>
                    </td>
                  </tr>
                )})
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Undang Mitra */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40  px-4">
          <div className="bg-surface rounded-control  w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 border border-line">
            <div className="flex items-center justify-between p-5 border-b border-line bg-page">
              <h2 className="font-bold text-ink text-lg">Daftar Mitra</h2>
              <button onClick={() => setIsModalOpen(false)} aria-label="Tutup modal" className="min-h-[44px] text-muted hover:text-muted rounded-control p-1 hover:bg-brand-soft cursor-pointer min-w-[44px]">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleAddMitra} className="p-5 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5 col-span-2">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">Nama Lengkap <span className="text-danger">*</span></label>
                  <input
                    required type="text" name="full_name" value={formData.full_name} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                    placeholder="Nama lengkap mitra"
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">Email <span className="text-danger">*</span></label>
                  <input
                    required type="email" name="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="mitra@email.com"
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">No. WhatsApp <span className="text-danger">*</span></label>
                  <input
                    required type="tel" name="phone" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="08xxxxxxxxxx"
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">Jenis Kelamin <span className="text-danger">*</span></label>
                  <select
                    required name="gender" value={formData.gender} onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base bg-surface"
                  >
                    <option value="Perempuan">Perempuan</option>
                    <option value="Laki-laki">Laki-laki</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">Keahlian Khusus / Spesialisasi</label>
                  <input
                    type="text" name="skills" value={formData.skills} onChange={(e) => setFormData({ ...formData, skills: e.target.value })}
                    placeholder="Misal: Lansia, Fisioterapi (pisahkan koma)"
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                  />
                </div>
                <div className="flex flex-col gap-1.5 col-span-2 mt-2">
                  <h3 className="text-sm font-bold text-ink border-b border-line pb-1">Informasi Rekening Bank</h3>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">Nama Bank <span className="text-danger">*</span></label>
                  <select
                    required name="bank_name" value={formData.bank_name} onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base bg-surface"
                  >
                    <option value="" disabled>Pilih Bank</option>
                    <option value="BCA">BCA</option>
                    <option value="Mandiri">Mandiri</option>
                    <option value="BRI">BRI</option>
                    <option value="BNI">BNI</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">No. Rekening <span className="text-danger">*</span></label>
                  <input
                    required type="text" name="bank_account_number" value={formData.bank_account_number} onChange={(e) => setFormData({ ...formData, bank_account_number: e.target.value })}
                    placeholder="Nomor Rekening"
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                  />
                </div>
                <div className="flex flex-col gap-1.5 col-span-2">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">Nama Pemilik Rekening <span className="text-danger">*</span></label>
                  <input
                    required type="text" name="bank_account_name" value={formData.bank_account_name} onChange={(e) => setFormData({ ...formData, bank_account_name: e.target.value })}
                    placeholder="Atas Nama"
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 mt-4 pt-4 border-t border-line">
                <button type="button" onClick={() => setIsModalOpen(false)} className="min-h-[44px] flex-1 py-2 text-sm font-medium text-ink bg-surface border border-line rounded-full hover:bg-page transition-colors cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={isSubmitting} className="min-h-[44px] flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium text-white bg-brand rounded-full hover:bg-brand-strong transition-colors disabled:opacity-50 cursor-pointer">
                  {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                  Daftarkan Mitra
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}







