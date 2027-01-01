"use client";

import { Plus, MapPin, Edit, Trash2, Hospital, Loader2, X, CheckCircle2 } from "lucide-react";
import { useState, useEffect } from "react";

import { toast } from "@/utils/toast";
import { parseGoogleMapsCoords } from "@/utils/geo/googleMaps";
import { addHospitalAction, updateHospitalAction, deleteHospitalAction, getHospitalsAction } from "./actions";
import ConfirmDialog from "@/components/actions/admin/ConfirmDialog";
import MiniMap from "@/components/ui/MiniMap";

type HospitalRow = { id: string; name?: string | null; city?: string | null; address?: string | null; latitude?: number | null; longitude?: number | null };

export default function AdminHospitalsPage() {

  const [hospitals, setHospitals] = useState<HospitalRow[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  
  // Form State
  const [formData, setFormData] = useState({
    name: "",
    address: "",
    city: "",
    latitude: "",
    longitude: ""
  });
  const [mapsLink, setMapsLink] = useState("");
  const [pendingDelete, setPendingDelete] = useState<HospitalRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Load Data
  const fetchHospitals = async () => {
    setLoading(true);
    const result = await getHospitalsAction();
    if (result.success) setHospitals(result.data);
    else toast.error('Gagal mengambil data rumah sakit', result.error);
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    fetchHospitals();
  }, []);

  // Handle Form Input
  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({ name: "", address: "", city: "", latitude: "", longitude: "" });
    setMapsLink("");
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (rs: HospitalRow) => {
    setEditingId(rs.id);
    setFormData({
      name: rs.name || "",
      address: rs.address || "",
      city: rs.city || "",
      latitude: rs.latitude != null ? String(rs.latitude) : "",
      longitude: rs.longitude != null ? String(rs.longitude) : ""
    });
    setMapsLink("");
    setIsModalOpen(true);
  };

  // Delete
  const handleDelete = async (id: string) => {
    setDeleting(true);
    try {
      const result = await deleteHospitalAction(id);
      if (result.success) {
        toast.success("Rumah sakit berhasil dihapus");
        fetchHospitals();
      } else {
        toast.error(result.error ?? "Terjadi kesalahan.");
      }
    } catch {
      toast.error("Terjadi kesalahan sistem.");
    } finally {
      setDeleting(false);
      setPendingDelete(null);
    }
  };

  // Submit Form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const latitude = formData.latitude.trim() === "" ? null : Number(formData.latitude);
      const longitude = formData.longitude.trim() === "" ? null : Number(formData.longitude);
      const payload = { name: formData.name, address: formData.address, city: formData.city, latitude, longitude };
      if (editingId) {
        // Update
        const result = await updateHospitalAction(editingId, payload);
        if (result.success) {
          toast.success("Data rumah sakit berhasil diperbarui");
          setIsModalOpen(false);
          fetchHospitals();
        } else {
          toast.error(result.error ?? "Terjadi kesalahan.");
        }
      } else {
        // Insert
        const result = await addHospitalAction(payload);
        if (result.success) {
          toast.success("Rumah sakit baru berhasil ditambahkan");
          setIsModalOpen(false);
          fetchHospitals();
        } else {
          toast.error(result.error ?? "Terjadi kesalahan.");
        }
      }
    } catch {
      toast.error("Terjadi kesalahan sistem.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyMapsLink = () => {
    const coords = parseGoogleMapsCoords(mapsLink);
    if (!coords) {
      toast.error("Koordinat tidak ditemukan di tautan", "Tempel tautan panjang Google Maps, atau isi koordinat lintang dan bujur manual.");
      return;
    }
    setFormData((prev) => ({ ...prev, latitude: String(coords.latitude), longitude: String(coords.longitude) }));
    toast.success("Koordinat terambil dari link Google Maps.");
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Perangkat ini tidak mendukung geolocation.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setFormData((prev) => ({ ...prev, latitude: String(pos.coords.latitude), longitude: String(pos.coords.longitude) }));
        toast.success("Lokasi perangkat dipakai sebagai titik RS.");
      },
      () => toast.error("Gagal mengambil lokasi. Izinkan akses lokasi atau isi manual."),
    );
  };
  return (
    <div className="flex flex-col flex-1 overflow-hidden gap-6 p-8 relative">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-ink text-2xl">Rumah Sakit</h1>
          <p className="text-muted text-sm">Kelola lokasi rumah sakit yang terdaftar dalam jangkauan layanan</p>
        </div>
        <button 
          onClick={handleOpenAdd}
          className="flex items-center gap-2 rounded-full py-2 px-4 bg-brand text-white text-base font-semibold hover:bg-brand-strong min-h-[48px] transition-colors  cursor-pointer"
        >
          <Plus size={16} />
          <span>Tambah Rumah Sakit</span>
        </button>
      </div>

      {/* Hospital Cards Grid */}
      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-brand-strong" />
          </div>
        ) : hospitals.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted">
            <Hospital size={48} className="mb-4 opacity-50" />
            <p className="font-medium text-ink">Belum ada rumah sakit tercatat</p>
            <p className="text-sm">Klik Tambah Rumah Sakit untuk memasukkan data.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 pb-8">
            {hospitals.map((rs) => (
              <div key={rs.id} className="bg-surface rounded-card border border-line  p-5 flex flex-col gap-4 group hover:border-line transition-colors hover:">
                <div className="flex items-start justify-between">
                  <div className="w-10 h-10 rounded-control flex items-center justify-center bg-page text-ink border border-line">
                    <Hospital size={20} />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => handleOpenEdit(rs)} aria-label={`Ubah ${rs.name}`} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-base font-semibold text-ink transition-colors cursor-pointer hover:bg-brand-soft">
                      <Edit size={16} /> Ubah
                    </button>
                    <button type="button" onClick={() => setPendingDelete(rs)} aria-label={`Hapus ${rs.name}`} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-danger bg-surface px-3 text-base font-semibold text-danger transition-colors cursor-pointer hover:bg-danger-soft">
                      <Trash2 size={16} /> Hapus
                    </button>
                  </div>
                </div>
                
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-ink text-base">{rs.name}</h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-muted">
                    <MapPin size={12} />
                    <span className="text-sm">{rs.city || "-"}</span>
                  </div>
                </div>

                <p className="text-muted text-sm line-clamp-2 min-h-[40px]">
                  {rs.address || "Alamat belum diisi"}
                </p>
                <p className={`text-sm font-semibold ${rs.latitude != null && rs.longitude != null ? "text-success" : "text-warning"}`}>
                  {rs.latitude != null && rs.longitude != null
                    ? `Koordinat terisi (${rs.latitude}, ${rs.longitude})`
                    : "Koordinat belum diisi, jarak mitra tidak dapat dihitung"}
                </p>
                <MiniMap latitude={rs.latitude} longitude={rs.longitude} label={rs.name ?? "rumah sakit"} />
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus Rumah Sakit Ini?"
        description={`${pendingDelete?.name ?? "Rumah sakit ini"} dihapus dari daftar. Rumah sakit yang sudah dipakai pesanan tidak dapat dihapus agar riwayat tetap utuh.`}
        confirmLabel="Hapus Rumah Sakit"
        danger
        pending={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete) void handleDelete(pendingDelete.id); }}
      />

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40  px-4">
          <div className="bg-surface rounded-modal w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-line">
            <div className="flex items-center justify-between p-5 border-b border-line bg-page">
              <h2 className="font-bold text-ink text-lg">{editingId ? 'Ubah Rumah Sakit' : 'Tambah Rumah Sakit'}</h2>
              <button onClick={() => setIsModalOpen(false)} aria-label="Tutup modal" className="min-h-[44px] text-muted hover:text-muted rounded-control p-1 cursor-pointer hover:bg-brand-soft min-w-[44px]">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-muted uppercase tracking-wider">Nama Rumah Sakit <span className="text-danger">*</span></label>
                <input 
                  required type="text" name="name" value={formData.name} onChange={handleChange}
                  placeholder="Misal: RS Siloam Kebon Jeruk"
                  className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-muted uppercase tracking-wider">Kota atau Wilayah <span className="text-danger">*</span></label>
                <input 
                  required type="text" name="city" value={formData.city} onChange={handleChange}
                  placeholder="Misal: Jakarta Barat"
                  className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-muted uppercase tracking-wider">Alamat</label>
                <textarea 
                  name="address" value={formData.address} onChange={handleChange} rows={3}
                  placeholder="Alamat detail rumah sakit"
                  className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base resize-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-muted uppercase tracking-wider">Koordinat untuk Jarak Pencarian Mitra</label>
                <input type="url" value={mapsLink} onChange={(e) => setMapsLink(e.target.value)} placeholder="Tempel tautan Google Maps rumah sakit" className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base" />
                <div className="flex gap-2">
                  <button type="button" onClick={handleApplyMapsLink} className="min-h-[44px] flex-1 py-1.5 text-sm font-medium text-ink bg-surface border border-line rounded-full hover:bg-page transition-colors cursor-pointer">Ambil Koordinat dari Tautan</button>
                  <button type="button" onClick={handleUseMyLocation} className="min-h-[44px] flex-1 py-1.5 text-sm font-medium text-ink bg-surface border border-line rounded-full hover:bg-page transition-colors cursor-pointer">Pakai Lokasi Saya Sekarang</button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" step="any" name="latitude" value={formData.latitude} onChange={handleChange} placeholder="Lintang, contoh -6,7948" aria-label="Koordinat lintang" className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base" />
                  <input type="number" step="any" name="longitude" value={formData.longitude} onChange={handleChange} placeholder="Bujur, contoh 110,8417" aria-label="Koordinat bujur" className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base" />
                </div>
                <p className="text-[13px] text-muted">Opsional. Bila diisi, jarak mitra ke RS dihitung untuk auto-dispatch. Link pendek goo.gl: buka dulu di browser, salin link panjangnya.</p>
              </div>

              <div className="flex items-center gap-3 mt-4 pt-4 border-t border-line">
                <button type="button" onClick={() => setIsModalOpen(false)} className="min-h-[44px] flex-1 py-2 text-sm font-medium text-ink bg-surface border border-line rounded-full hover:bg-page transition-colors cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={isSubmitting} className="min-h-[44px] flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium text-white bg-brand border border-brand rounded-full hover:bg-brand-strong transition-colors disabled:opacity-50 cursor-pointer">
                  {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}











