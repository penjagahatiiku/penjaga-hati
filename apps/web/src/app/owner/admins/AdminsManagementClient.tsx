"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { 
  User, 
  Phone, 
  Shield, 
  Activity, 
  Clock,
  Save,
  Loader2,
  ListFilter
} from "lucide-react";
import { updateAdminProfileAction, inviteAdminAction } from "../actions";
import { toast } from "@/utils/toast";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface AdminUser {
  id: string;
  full_name: string | null;
  email: string;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

interface ActivityLog {
  id: string;
  admin_id: string;
  action: string;
  created_at: string;
  resource_type: string;
  resource_id: string;
  users: {
    full_name: string | null;
    email: string;
  } | {
    full_name: string | null;
    email: string;
  }[] | null;
}

interface AdminsManagementClientProps {
  admins: AdminUser[];
  logs: ActivityLog[];
}

export default function AdminsManagementClient({
  admins,
  logs
}: AdminsManagementClientProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Local state for editing admins
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    full_name: "",
    phone: "",
    is_active: true
  });
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filter logs state
  const [selectedAdminId, setSelectedAdminId] = useState<string>("all");

  const startEdit = (admin: AdminUser) => {
    setEditingAdminId(admin.id);
    setEditForm({
      full_name: admin.full_name || "",
      phone: admin.phone || "",
      is_active: admin.is_active
    });
    setMessage(null);
  };

  const [confirmingDeactivateId, setConfirmingDeactivateId] = useState<string | null>(null);

  const saveAdmin = (adminId: string) => {
    setConfirmingDeactivateId(null);

    startTransition(async () => {
      const res = await updateAdminProfileAction(adminId, {
        full_name: editForm.full_name,
        phone: editForm.phone,
        is_active: editForm.is_active
      });

      if (res.success) {
        setMessage({ type: "success", text: "Profil admin berhasil diperbarui." });
        setEditingAdminId(null);
        router.refresh();
      } else {
        setMessage({ type: "error", text: res.error || "Gagal memperbarui profil." });
      }
    });
  };

  const handleSave = async (e: React.FormEvent, adminId: string) => {
    e.preventDefault();
    setMessage(null);

    if (!editForm.full_name.trim()) {
      setMessage({ type: "error", text: "Nama lengkap tidak boleh kosong." });
      return;
    }

    // Menonaktifkan admin = aksi destruktif: konfirmasi dialog yang
    // menyebut nama dulu (audit 31 Des D-Tinggi).
    const original = admins.find((a) => a.id === adminId);
    if (original?.is_active && !editForm.is_active) {
      setConfirmingDeactivateId(adminId);
      return;
    }
    saveAdmin(adminId);
  };

  // Helper for action display names
  const getActionLabel = (action: string) => {
    const labels: Record<string, string> = {
      register_mitra: "Mendaftar Mitra Baru",
      approve_mitra: "Menyetujui Verifikasi Mitra",
      reject_mitra: "Menolak Verifikasi Mitra",
      suspend_mitra: "Menonaktifkan Akun Mitra",
      unsuspend_mitra: "Mengaktifkan Kembali Mitra",
      suspend_user: "Menonaktifkan Akun Pengguna",
      unsuspend_user: "Mengaktifkan Kembali Pengguna",
      approve_withdrawal: "Menyetujui Penarikan Dana",
      reject_withdrawal: "Menolak Penarikan Dana",
      assign_mitra: "Menetapkan Mitra ke Pesanan",
      update_order_status: "Memperbarui Status Pesanan",
      system_setting_update: "Mengubah Pengaturan Sistem",
      verify_payment: "Memverifikasi Pembayaran"
    };
    return labels[action] || action.replace(/_/g, " ");
  };

  // Helper for action badge colors
  const getActionBadgeColor = (action: string) => {
    if (action.includes("approve") || action.includes("unsuspend") || action.includes("verify")) {
      return "bg-success-soft text-success border-line/50";
    }
    if (action.includes("reject") || action.includes("suspend")) {
      return "bg-danger-soft text-danger border-line";
    }
    return "bg-page text-muted border-line/50";
  };

  // Calculate stats
  const getAdminStats = (adminId: string) => {
    return logs.filter(log => log.admin_id === adminId).length;
  };

  // Filter logs list
  const filteredLogs = logs.filter(log => {
    if (selectedAdminId === "all") return true;
    return log.admin_id === selectedAdminId;
  });

  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviting, setInviting] = useState(false);

  return (
    <div className="flex flex-col gap-8">
      <section aria-label="Undang admin" className="rounded-card border border-line bg-surface p-5">
        <h2 className="text-lg font-bold text-ink">Undang Admin</h2>
        <p className="mt-1 text-base text-muted">
          Admin menerima tautan email untuk mengatur kata sandi sendiri. Kata sandi tidak pernah ditampilkan.
          Minta admin mengaktifkan verifikasi dua langkah pada akunnya setelah masuk pertama kali; statusnya belum terbaca dari sini.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-base font-semibold text-ink">
            Nama admin
            <input value={inviteName} onChange={(e) => setInviteName(e.target.value)} className="min-h-[48px] rounded-control border border-line bg-surface px-3 text-base text-ink" placeholder="Nama lengkap" />
          </label>
          <label className="flex flex-col gap-1 text-base font-semibold text-ink">
            Email admin
            <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} className="min-h-[48px] rounded-control border border-line bg-surface px-3 text-base text-ink" placeholder="nama@contoh.id" />
          </label>
        </div>
        <button
          type="button"
          disabled={inviting || inviteName.trim().length < 2 || !inviteEmail.includes("@")}
          onClick={async () => {
            setInviting(true);
            const res = await inviteAdminAction(inviteName, inviteEmail);
            setInviting(false);
            if (!res.success) { toast.error("Undangan gagal", res.error); return; }
            toast.success("Undangan terkirim", "Admin mengatur kata sandi sendiri lewat tautan email.");
            setInviteName(""); setInviteEmail("");
            router.refresh();
          }}
          className="mt-4 inline-flex min-h-[48px] items-center rounded-full bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong disabled:opacity-50"
        >
          {inviting ? "Mengirim undangan" : "Kirim Undangan Admin"}
        </button>
      </section>
      {/* Overview Cards comparing Admin 1 and Admin 2 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {admins.map((admin) => {
          const totalActivity = getAdminStats(admin.id);
          const isAdmin1 = false;
          const adminTitle = "Admin";

          return (
            <div 
              key={admin.id} 
              className="bg-surface rounded-hero p-6 border border-line  flex flex-col justify-between relative overflow-hidden"
            >
              {/* Decorative side accent */}
              <div className={`absolute top-0 left-0 w-1.5 h-full ${isAdmin1 ? "bg-brand" : "bg-success"}`} />

              <div className="flex justify-between items-start">
                <div className="flex flex-col gap-1">
                  <span className="text-[13px] font-extrabold uppercase tracking-wider text-muted">
                    {adminTitle}
                  </span>
                  <h3 className="text-xl font-extrabold text-ink truncate max-w-[220px]">
                    {admin.full_name || "Belum diatur"}
                  </h3>
                  <span className="text-sm text-muted font-medium italic">{admin.email}</span>
                </div>
                
                <StatusBadge
                  label={admin.is_active ? "Aktif" : "Nonaktif"}
                  tone={admin.is_active ? "success" : "danger"}
                />
              </div>

              {/* Quick info row */}
              <div className="grid grid-cols-2 gap-4 mt-6 pt-4 border-t border-line">
                <div className="flex flex-col">
                  <span className="text-[13px] font-bold text-muted uppercase tracking-wider">Aktivitas Tercatat</span>
                  <span className="text-2xl font-extrabold text-ink mt-1 flex items-baseline gap-1.5">
                    {totalActivity}
                    <span className="text-[13px] text-muted font-medium">tindakan</span>
                  </span>
                </div>

                <div className="flex flex-col justify-end items-end">
                  <button
                    onClick={() => startEdit(admin)}
                    className="min-h-[44px] px-4 py-2 rounded-tile border border-line hover:border-brand-deep hover:bg-page text-sm font-bold text-muted hover:text-ink transition-colors duration-300"
                  >
                    Edit Profil
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Form Panel (if editing) */}
      {editingAdminId && (
        <div className="bg-surface rounded-hero p-6 border border-line  animate-in fade-in slide-in-from-top-4 duration-300">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-extrabold text-ink text-lg">
                Edit Profil Admin: {admins.find(a => a.id === editingAdminId)?.email}
              </h3>
              <p className="text-muted text-sm mt-0.5">Perbarui nama, nomor telepon, dan status otorisasi sistem.</p>
            </div>
            <button
              onClick={() => setEditingAdminId(null)}
              className="min-h-[44px] text-sm font-bold text-muted hover:text-muted"
            >
              Batal
            </button>
          </div>

          <form onSubmit={(e) => handleSave(e, editingAdminId)} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-muted uppercase tracking-wider">Nama Lengkap</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted">
                  <User size={16} />
                </div>
                <input
                  type="text"
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  placeholder="Nama Lengkap Admin"
                  className="min-h-[48px] w-full pl-10 pr-4 py-3 bg-page border border-line rounded-card text-base font-bold text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-sm font-bold text-muted uppercase tracking-wider">Nomor Telepon</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted">
                  <Phone size={16} />
                </div>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  placeholder="0812xxxxxxxx"
                  className="min-h-[48px] w-full pl-10 pr-4 py-3 bg-page border border-line rounded-card text-base font-bold text-ink focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 justify-end">
              <div className="flex items-center justify-between bg-page border border-line rounded-card px-4 py-3">
                <span className="text-sm font-bold text-muted uppercase tracking-wider">Status Akun Aktif</span>
                <label className="min-h-[44px] relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.is_active}
                    onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-page peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:border-line after:border after:rounded-full after:h-5 after:w-5 after:transition-colors peer-checked:bg-success" />
                </label>
              </div>
            </div>

            {message && (
              <div className={`md:col-span-3 p-4 rounded-card text-sm font-bold ${
                message.type === "success" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
              }`}>
                {message.text}
              </div>
            )}

            <div className="md:col-span-3 flex justify-end gap-3 mt-2 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => setEditingAdminId(null)}
                className="min-h-[44px] px-5 py-3 rounded-card border border-line text-sm font-bold text-muted hover:bg-page transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="min-h-[44px] flex items-center gap-2 px-5 py-3 rounded-card bg-brand text-white font-bold text-sm    active:translate-y-0 disabled:opacity-50 transition-colors duration-300"
              >
                {isPending ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Menyimpan...
                  </>
                ) : (
                  <>
                    <Save size={14} /> Simpan Perubahan
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Activity Log Audit Section */}
      <div className="bg-surface rounded-hero p-6 border border-line  flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-tile bg-page flex items-center justify-center text-muted">
                <Activity size={18} />
              </div>
              <h3 className="font-extrabold text-ink text-lg">Log Aktivitas Staf</h3>
            </div>
            <p className="text-muted text-sm mt-0.5">Rincian seluruh tindakan administratif yang direkam oleh sistem.</p>
          </div>

          {/* Filter dropdown */}
          <div className="flex items-center gap-2 bg-page border border-line p-2 rounded-card  text-sm font-bold text-muted">
            <ListFilter size={14} className="text-muted" />
            <span>Filter Admin:</span>
            <select
              value={selectedAdminId}
              onChange={(e) => setSelectedAdminId(e.target.value)}
              className="min-h-[44px] bg-transparent border-none text-ink font-extrabold focus:outline-none cursor-pointer"
            >
              <option value="all">Semua Admin</option>
              {admins.map(a => (
                <option key={a.id} value={a.id}>{a.full_name || a.email}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {filteredLogs.length > 0 ? (
            <div className="table-scroll max-w-full">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line">
                    <th className="pb-3 text-[13px] font-extrabold text-muted uppercase tracking-wider">Waktu</th>
                    <th className="pb-3 text-[13px] font-extrabold text-muted uppercase tracking-wider">Admin</th>
                    <th className="pb-3 text-[13px] font-extrabold text-muted uppercase tracking-wider">Tindakan</th>
                    <th className="pb-3 text-[13px] font-extrabold text-muted uppercase tracking-wider">Objek</th>
                    <th className="pb-3 text-[13px] font-extrabold text-muted uppercase tracking-wider">Nomor Objek</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredLogs.map((log) => {
                    const logTime = new Date(log.created_at).toLocaleString("id-ID", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit"
                    });
                    
                    const userObj = Array.isArray(log.users) ? log.users[0] : log.users;
                    const adminName = userObj?.full_name || userObj?.email || "Sistem";

                    return (
                      <tr key={log.id} className="hover:bg-page/50 transition-colors">
                        <td className="py-4 text-sm text-muted font-medium flex items-center gap-1.5 whitespace-nowrap">
                          <Clock size={12} className="text-muted" />
                          {logTime}
                        </td>
                        <td className="py-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-ink">{adminName}</span>
                            {userObj?.email && userObj.full_name ? (
                              <span className="text-[13px] text-muted italic">{userObj.email}</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-4">
                          <span className={`text-[13px] font-bold border px-2 py-0.5 rounded-control ${getActionBadgeColor(log.action)}`}>
                            {getActionLabel(log.action)}
                          </span>
                        </td>
                        <td className="py-4 text-sm font-bold text-ink capitalize whitespace-nowrap">
                          {log.resource_type}
                        </td>
                        <td className="py-4 text-[13px] font-mono text-muted whitespace-nowrap">
                          {log.resource_id?.substring(0, 8) || "-"}...
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-10 border-2 border-dashed border-line rounded-card text-muted text-sm flex flex-col items-center gap-2">
              <Shield size={24} className="text-muted" />
              Belum ada riwayat aktivitas yang terekam untuk pilihan admin ini.
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmingDeactivateId !== null}
        title={`Nonaktifkan admin ${admins.find((a) => a.id === confirmingDeactivateId)?.full_name || admins.find((a) => a.id === confirmingDeactivateId)?.email || "ini"}?`}
        description="Admin ini tidak bisa masuk panel staf sampai diaktifkan kembali. Nama dan nomor telepon pada formulir ikut tersimpan."
        confirmLabel="Nonaktifkan Admin"
        busy={isPending}
        onConfirm={() => confirmingDeactivateId && saveAdmin(confirmingDeactivateId)}
        onCancel={() => setConfirmingDeactivateId(null)}
      />
    </div>
  );
}

