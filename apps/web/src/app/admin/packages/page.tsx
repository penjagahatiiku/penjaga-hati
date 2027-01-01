"use client";

import { Plus, Edit, Trash2, Package, Loader2, X, CheckCircle2, Clock, Award } from "lucide-react";
import { useState, useEffect } from "react";
import { addPackageAction, updatePackageAction, deletePackageAction, getPackagesAction } from "./actions";
import { toast } from "@/utils/toast";
import ConfirmDialog from "@/components/actions/admin/ConfirmDialog";

const formatDuration = (hours: number) => `${hours || 0} Jam`;

type PackageRow = { id?: string; customer_price?: number | null; shift_pattern?: string | null; name?: string | null; tier?: string | null; is_active?: boolean | null; duration_hours?: number | null; description?: string | null; [key: string]: unknown };

export default function AdminPackagesPage() {
  const [packages, setPackages] = useState<PackageRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PackageRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    duration_hours: 8,
    customer_price: 119000,
    shift_pattern: "8",
    is_active: true,
  });

  const fetchPackages = async () => {
    setLoading(true);
    const result = await getPackagesAction();
    if (result.success && result.data) {
      setPackages(result.data);
    } else if (!result.success) {
      toast.error(result.error ?? "Terjadi kesalahan.");
    }
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    fetchPackages();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    const parsedValue = type === "number" ? Number(value) : value;

    setFormData((prev) => {
      const nextData = { ...prev, [name]: parsedValue };
      if (name === "duration_hours") {
        const d = parsedValue as number;
        nextData.shift_pattern = d === 56 ? "8x7" : d <= 8 ? String(d) : d === 12 ? "8+4" : d === 24 ? "8+8+8" : prev.shift_pattern;
      }
      return nextData;
    });
  };

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({ name: "", description: "", duration_hours: 8, customer_price: 119000, shift_pattern: "8", is_active: true });
    setIsModalOpen(true);
  };

  const handleAddFromTemplate = (template: PackageRow) => {
    setEditingId(null);
    setFormData({
      name: template.name ?? "",
      description: template.description ?? "",
      duration_hours: template.duration_hours ?? 8,
      customer_price: template.customer_price ?? 0,
      shift_pattern: template.shift_pattern || "8",
      is_active: true,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (pkg: PackageRow) => {
    setEditingId(pkg.id ?? null);
    setFormData({
      name: pkg.name ?? "",
      description: pkg.description || "",
      duration_hours: pkg.duration_hours || 8,
      customer_price: pkg.customer_price || 0,
      shift_pattern: pkg.shift_pattern || "8",
      is_active: pkg.is_active ?? true,
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (id: string) => {
    setDeleting(true);
    const result = await deletePackageAction(id);
    setDeleting(false);
    setPendingDelete(null);
    if (result.success) {
      toast.success("Paket layanan berhasil dihapus");
      fetchPackages();
    } else {
      toast.error(result.error ?? "Terjadi kesalahan.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const payload = {
      name: formData.name,
      description: formData.description,
      duration_hours: Number(formData.duration_hours),
      customer_price: Number(formData.customer_price),
      shift_pattern: formData.shift_pattern,
      is_active: formData.is_active,
    };

    let result;
    if (editingId) {
      result = await updatePackageAction(editingId, payload);
    } else {
      result = await addPackageAction(payload);
    }

    if (result.success) {
      toast.success(`Paket layanan berhasil ${editingId ? "diperbarui" : "ditambahkan"}`);
      setIsModalOpen(false);
      fetchPackages();
    } else {
      toast.error(result.error ?? "Terjadi kesalahan.");
    }

    setIsSubmitting(false);
  };


  return (
    <div className="flex flex-col flex-1 overflow-hidden gap-6 p-8 relative">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0 mb-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-ink text-2xl">Paket</h1>
          <p className="text-muted text-sm">Lima paket tangga harga. Periksa durasi, pola shift, dan pratinjau uang sebelum menyimpan.</p>
        </div>
        <button
          onClick={handleOpenAdd}
          className="min-h-[44px] flex items-center gap-2 rounded-full py-2 px-4 bg-brand text-white font-medium text-sm hover:bg-brand-strong transition-colors  cursor-pointer"
        >
          <Plus size={16} />
          <span>Tambah Paket</span>
        </button>
      </div>

      {/* Cards Grid */}
      <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="w-8 h-8 animate-spin text-brand-strong" />
          </div>
        ) : packages.length === 0 ? (
          <div className="space-y-8">
            <div className="flex flex-col items-center justify-center py-8 text-muted">
              <Package size={48} className="mb-4 opacity-30" />
              <p className="font-medium text-ink text-lg">Belum ada paket tercatat</p>
              <p className="text-sm text-muted mb-8">Mulai dengan template paket yang disediakan di bawah ini</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 pb-8">
              {[
                { name: "Pendampingan 4 Jam", description: "Satu mitra, satu segmen 4 jam", duration_hours: 4, customer_price: 65000, shift_pattern: "4" },
                { name: "Pendampingan 8 Jam", description: "Satu mitra, satu segmen 8 jam", duration_hours: 8, customer_price: 119000, shift_pattern: "8" },
                { name: "Pendampingan 12 Jam", description: "Pergantian shift 8 jam dan 4 jam, dua mitra", duration_hours: 12, customer_price: 175000, shift_pattern: "8+4" },
                { name: "Pendampingan 24 Jam", description: "Tiga shift 8 jam, tiga mitra", duration_hours: 24, customer_price: 340000, shift_pattern: "8+8+8" },
                { name: "Pendampingan 7 Hari x 8 Jam", description: "Delapan jam per hari selama 7 hari", duration_hours: 56, customer_price: 749000, shift_pattern: "8x7" },
              ].map((pkg, idx) => (
                <div
                  key={idx}
                  className="rounded-control p-5 flex flex-col gap-4 group transition-colors bg-surface border border-line hover:"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Award size={16} className="text-muted" />
                      <span className="text-sm font-bold text-muted">Pola shift {pkg.shift_pattern}</span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <h3 className="font-bold text-ink text-base">{pkg.name}</h3>
                    <span className="text-2xl font-bold text-ink">
                      Rp {Number(pkg.customer_price ?? 0).toLocaleString("id-ID")}
                    </span>
                    <div className="flex items-center gap-2 text-sm text-muted">
                      <Clock size={14} />
                      <span className="font-medium">{formatDuration(pkg.duration_hours ?? 0)}</span>
                    </div>
                  </div>

                  <p className="text-muted text-sm line-clamp-3 flex-1 mt-2">{pkg.description}</p>

                  <button
                    onClick={() => handleAddFromTemplate(pkg)}
                    className="min-h-[44px] w-full mt-4 py-2 px-4 rounded-full font-medium text-sm transition-colors cursor-pointer bg-page text-ink border border-line hover:opacity-80"
                  >
                    + Tambah dari Template
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 pb-8">
            {packages.map((pkg) => {
              return (
                <div
                  key={pkg.id}
                  className="bg-surface rounded-card border border-line  p-5 flex flex-col gap-4 group hover:border-line transition-colors relative overflow-hidden"
                >
                  {/* Tier Badge */}

                  <div className="flex items-start justify-between">
                    <div className="w-10 h-10 rounded-control flex items-center justify-center bg-page border border-line text-ink">
                      <Package size={20} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(pkg)}
                        aria-label={`Ubah ${pkg.name ?? "paket"}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-base font-semibold text-ink transition-colors cursor-pointer hover:bg-brand-soft"
                      >
                        <Edit size={16} /> Ubah
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(pkg)}
                        aria-label={`Hapus ${pkg.name ?? "paket"}`}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-danger bg-surface px-3 text-base font-semibold text-danger transition-colors cursor-pointer hover:bg-danger-soft"
                      >
                        <Trash2 size={16} /> Hapus
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <h3 className="font-bold text-ink text-base">{pkg.name}</h3>
                    <span className="text-2xl font-bold text-ink">
                      Rp {Number(pkg.customer_price ?? 0).toLocaleString("id-ID")}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 py-1.5 px-3 rounded-control bg-page border border-line w-fit">
                    <Clock size={14} className="text-muted" />
                    <span className="text-sm font-medium text-ink">
                      {formatDuration(pkg.duration_hours ?? 0)}
                    </span>
                  </div>

                  <p className="text-muted text-sm line-clamp-3 flex-1 mt-1">
                    {pkg.description || "Tidak ada deskripsi"}
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Modal Form */}
      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus Paket Layanan Ini?"
        description={`${pendingDelete?.name ?? "Paket ini"} dihapus dan tidak dapat dipilih pemesan baru. Pesanan lama yang memakai paket ini tetap tercatat.`}
        confirmLabel="Hapus Paket"
        danger
        pending={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => { if (pendingDelete?.id) void handleDelete(pendingDelete.id); }}
      />

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40  px-4">
          <div className="bg-surface rounded-modal w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200 border border-line">
            <div className="flex items-center justify-between p-5 border-b border-line bg-page">
              <h2 className="font-bold text-ink text-lg">
                {editingId ? "Ubah Paket" : "Tambah Paket"}
              </h2>
              <button onClick={() => setIsModalOpen(false)} aria-label="Tutup modal" className="min-h-[44px] text-muted hover:text-muted rounded-control p-1 hover:bg-brand-soft cursor-pointer min-w-[44px]">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-muted uppercase tracking-wider">Nama Paket <span className="text-danger">*</span></label>
                <input
                  required type="text" name="name" value={formData.name} onChange={handleChange}
                  placeholder="Misal: Paket 12 Jam"
                  className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-muted uppercase tracking-wider">Pola Shift (contoh 8, 8+4, 8+8+8, 8x7) <span className="text-danger">*</span></label>
                <input
                  required type="text" name="shift_pattern" value={formData.shift_pattern} onChange={handleChange}
                  placeholder="8, 8+4, 8+8+8, 8x7"
                  className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                />
                <span className="text-sm text-muted">Jumlah jam pola harus sama dengan durasi. 12 jam = 8+4, 24 jam = 8+8+8.</span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">Durasi Layanan (jam) <span className="text-danger">*</span></label>
                  <input
                    required type="number" name="duration_hours" value={formData.duration_hours} onChange={handleChange} min="4"
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-sm font-semibold text-muted uppercase tracking-wider">Harga Customer (rupiah) <span className="text-danger">*</span></label>
                  <input
                    required type="number" name="customer_price" value={formData.customer_price} onChange={handleChange} min="0"
                    className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base"
                  />
                </div>
              </div>

              <div className="rounded-control border border-line bg-page p-3 text-sm" aria-live="polite">
                <p className="font-semibold text-ink">Pratinjau uang</p>
                <p>Harga customer: Rp {Number(formData.customer_price || 0).toLocaleString("id-ID")}</p>
                <p>Hak mitra total (85%): Rp {Math.round(Number(formData.customer_price || 0) * 0.85).toLocaleString("id-ID")}</p>
                <p>Komisi PT (15%): Rp {Math.round(Number(formData.customer_price || 0) * 0.15).toLocaleString("id-ID")}</p>
                <p className="text-sm text-muted">Harga tidak dikalikan durasi. Hak mitra dibagi per segmen shift.</p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-semibold text-muted uppercase tracking-wider">Keterangan Paket <span className="text-danger">*</span></label>
                <textarea
                  required name="description" value={formData.description} onChange={handleChange} rows={3}
                  placeholder="Fasilitas dan penjelasan paket"
                  className="min-h-[48px] w-full rounded-control py-2 px-3 border border-line focus:border-brand focus:ring-1 focus:ring-brand outline-none text-base resize-none"
                />
              </div>

              <div className="flex items-center gap-3 mt-4 pt-4 border-t border-line">
                <button type="button" onClick={() => setIsModalOpen(false)} className="min-h-[44px] flex-1 py-2 text-sm font-medium text-ink bg-surface border border-line rounded-full hover:bg-page transition-colors cursor-pointer">
                  Batal
                </button>
                <button type="submit" disabled={isSubmitting} className="min-h-[44px] flex-1 flex items-center justify-center gap-2 py-2 text-sm font-medium text-white bg-brand rounded-full hover:bg-brand-strong transition-colors disabled:opacity-50 cursor-pointer">
                  {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                  Simpan Paket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

















