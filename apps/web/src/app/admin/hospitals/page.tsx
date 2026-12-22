"use client";

import { Plus, MapPin, Edit, Trash2, Hospital, Loader2, X, CheckCircle2 } from "lucide-react";
import { useState, useEffect } from "react";

import { toast } from "@/utils/toast";
import { parseGoogleMapsCoords } from "@/utils/geo/googleMaps";
import { addHospitalAction, updateHospitalAction, deleteHospitalAction, getHospitalsAction } from "./actions";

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
    const isConfirmed = await toast.confirm("Konfirmasi Hapus", "Apakah Anda yakin ingin menghapus rumah sakit ini?");
    if (!isConfirmed) return;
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
      toast.error("Koordinat tidak ditemukan di link. Tempel link panjang Google Maps (bukan link pendek goo.gl), atau isi latitude/longitude manual.");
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
          <h1 className="font-serif font-bold text-brand-navy text-2xl">Daftar Rumah Sakit</h1>
          <p className="text-gray-500 text-sm">Kelola lokasi rumah sakit yang terdaftar dalam jangkauan layanan</p>
        </div>
        <button 
          onClick={handleOpenAdd}
          className="flex items-center gap-2 rounded py-2 px-4 bg-brand-navy text-white font-medium text-sm hover:bg-blue-900 transition-colors shadow-sm cursor-pointer"
        >
          <Plus size={16} />
          <span>Tambah RS</span>
        </button>
      </div>

      {/* Hospital Cards Grid */}
      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-brand-evergreen" />
          </div>
        ) : hospitals.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <Hospital size={48} className="mb-4 opacity-50" />
            <p className="font-medium text-brand-navy">Belum ada data Rumah Sakit</p>
            <p className="text-sm">Klik &quot;Tambah RS&quot; untuk memasukkan data master.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 pb-8">
            {hospitals.map((rs) => (
              <div key={rs.id} className="bg-white rounded border border-slate-200 shadow-sm p-5 flex flex-col gap-4 group hover:border-slate-300 transition-all hover:shadow">
                <div className="flex items-start justify-between">
                  <div className="w-10 h-10 rounded flex items-center justify-center bg-slate-50 text-brand-navy border border-slate-200">
                    <Hospital size={20} />
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                    <button onClick={() => handleOpenEdit(rs)} aria-label={`Edit ${rs.name}`} className="p-1.5 text-gray-400 hover:text-brand-navy transition-colors cursor-pointer rounded hover:bg-slate-50 border border-transparent hover:border-slate-200">
                      <Edit size={16} />
                    </button>
                    <button onClick={() => handleDelete(rs.id)} aria-label={`Hapus ${rs.name}`} className="p-1.5 text-gray-400 hover:text-red-600 transition-colors cursor-pointer rounded hover:bg-red-50 border border-transparent hover:border-red-200">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <h3 className="font-serif font-bold text-brand-navy text-base">{rs.name}</h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-gray-500">
                    <MapPin size={12} />
                    <span className="text-xs">{rs.city || "-"}</span>
                  </div>
                </div>

                <p className="text-gray-600 text-sm line-clamp-2 min-h-[40px]">
                  {rs.address || "Alamat belum diisi"}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm px-4">
          <div className="bg-white rounded shadow-xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-slate-200">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 bg-slate-50">
              <h2 className="font-serif font-bold text-brand-navy text-lg">{editingId ? 'Edit Rumah Sakit' : 'Tambah Rumah Sakit'}</h2>
              <button onClick={() => setIsModalOpen(false)} aria-label="Tutup modal" className="text-gray-400 hover:text-gray-600 rounded p-1 cursor-pointer hover:bg-slate-200">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Nama Rumah Sakit <span className="text-red-500">*</span></label>
                <input 
                  required type="text" name="name" value={formData.name} onChange={handleChange}
                  placeholder="Misal: RS Siloam Kebon Jeruk"
                  className="w-full rounded py-2 px-3 border border-slate-300 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none text-sm"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Kota / Wilayah <span className="text-red-500">*</span></label>
                <input 
                  required type="text" name="city" value={formData.city} onChange={handleChange}
                  placeholder="Misal: Jakarta Barat"
                  className="w-full rounded py-2 px-3 border border-slate-300 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none text-sm"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Alamat Lengkap</label>
                <textarea 
                  name="address" value={formData.address} onChange={handleChange} rows={3}
                  placeholder="Alamat detail rumah sakit"
                  className="w-full rounded py-2 px-3 border border-slate-300 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none text-sm resize-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Titik Koordinat (jarak auto-dispatch)</label>
                <input type="url" value={mapsLink} onChange={(e) => setMapsLink(e.target.value)} placeholder="Tempel link Share dari Google Maps" className="w-full rounded py-2 px-3 border border-slate-300 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none text-sm" />
                <div className="flex gap-2">
                  <button type="button" onClick={handleApplyMapsLink} className="flex-1 py-1.5 text-xs font-medium text-brand-navy bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors cursor-pointer">Pakai Link Ini</button>
                  <button type="button" onClick={handleUseMyLocation} className="flex-1 py-1.5 text-xs font-medium text-brand-navy bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors cursor-pointer">Gunakan Lokasi Saya</button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input type="number" step="any" name="latitude" value={formData.latitude} onChange={handleChange} placeholder="Latitude (-90..90)" aria-label="Latitude" className="w-full rounded py-2 px-3 border border-slate-300 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none text-sm" />
                  <input type="number" step="any" name="longitude" value={formData.longitude} onChange={handleChange} placeholder="Longitude (-180..180)" aria-label="Longitude" className="w-full rounded py-2 px-3 border border-slate-300 focus:border-brand-navy focus:ring-1 focus:ring-brand-navy outline-none text-sm" />
                </div>
                <p className="text-[11px] text-gray-400">Opsional. Bila diisi, jarak mitra ke RS dihitung untuk auto-dispatch. Link pendek goo.gl: buka dulu di browser, salin link panjangnya.</p>
              </div>

              <div className="flex items-center gap-3 mt-4 pt-4 border-t border-slate-100">
                <button type="button" onClick={() => setIsModalOpen(false)} className="flex-1 py-2 text-sm font-medium text-brand-navy bg-white border border-slate-300 rounded hover:bg-slate-50 transition-colors cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={isSubmitting} className="flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium text-white bg-brand-navy border border-brand-navy rounded hover:bg-blue-900 transition-colors disabled:opacity-50 cursor-pointer">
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











