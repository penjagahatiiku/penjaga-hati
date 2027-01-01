"use client";

import { Search, User, Calendar, ShieldCheck, Loader2, Ban, RotateCcw } from "lucide-react";
import { useState, useEffect } from "react";
import { getPenggunaAction, suspendUserAction, reactivateUserAction, getDeletedUsersAction } from "./actions";
import { toast } from "@/utils/toast";
import ConfirmDialog from "@/components/actions/admin/ConfirmDialog";

type UserRow = { id: string; full_name?: string | null; phone?: string | null; email?: string | null; created_at?: string | null; is_active?: boolean | null; total_orders?: number };

export default function AdminPenggunaPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showSuspended, setShowSuspended] = useState(false);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<{ id: string; name: string } | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [pendingReactivate, setPendingReactivate] = useState<UserRow | null>(null);

  const fetchUsers = async (offset = 0) => {
    if (offset === 0) setLoading(true); else setLoadingMore(true);
    setErrorMsg(null);
    try {
      const result = await getPenggunaAction(50, offset);
      if (!result.success) throw new Error(result.error);
      const rows = result.data as UserRow[];
      setTotalUsers(result.total ?? rows.length);
      setUsers((prev) => (offset === 0 ? rows : [...prev, ...rows]));
    } catch (error) {
      console.error("Gagal mengambil data pengguna:", error);
      setErrorMsg(error instanceof Error ? (error instanceof Error ? error.message : "Terjadi kesalahan.") : "Gagal memuat data pengguna.");
    }
    setLoading(false);
    setLoadingMore(false);
  };

  // Akun disuspend di luar daftar aktif (getPenggunaAction memfilter
  // deleted_at is null), jadi perlu sumber terpisah agar bisa diaktifkan.
  const fetchSuspended = async () => {
    setLoading(true);
    try {
      const result = await getDeletedUsersAction();
      if (!result.success) throw new Error(result.error);
      setUsers((result.data ?? []).map((u) => ({ ...u, is_active: false })));
    } catch (error) {
      toast.error("Gagal memuat akun ditangguhkan", (error instanceof Error ? error.message : undefined));
    }
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    if (showSuspended) fetchSuspended();
    else fetchUsers();
  }, [showSuspended]);

  const handleSuspend = async () => {
    if (!suspendTarget || suspendReason.trim().length < 5) return;
    setProcessingId(suspendTarget.id);
    const res = await suspendUserAction(suspendTarget.id, suspendReason.trim());
    if (res.success) {
      toast.success("Akun ditangguhkan", "Sesi akun dicabut dan alasan tercatat.");
      setSuspendTarget(null);
      setSuspendReason("");
      await fetchUsers();
    } else {
      toast.error("Gagal menangguhkan akun", res.error);
    }
    setProcessingId(null);
  };

  const handleReactivate = async (id: string) => {
    setProcessingId(id);
    const res = await reactivateUserAction(id);
    if (res.success) {
      toast.success("Akun diaktifkan kembali");
      await fetchSuspended();
    } else {
      toast.error("Gagal aktivasi", res.error);
    }
    setProcessingId(null);
  };

  const filteredUsers = users.filter(u => 
    u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getInitials = (name: string) => {
    if (!name) return "U";
    return name.split(" ").map(n => n[0]).join("").substring(0, 2).toUpperCase();
  };

  const getNewThisWeek = () => {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    return users.filter(u => new Date(u.created_at ?? "") >= oneWeekAgo).length;
  };

  const activeUsers = users.filter(u => u.is_active !== false).length;
  const activePercent = users.length === 0 ? 0 : Math.round((activeUsers / users.length) * 100);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 mb-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-bold text-ink text-2xl">Pengguna</h1>
          <p className="text-muted text-sm">Cari customer, lihat jumlah pesanan, tangguhkan atau aktifkan akun beralasan.</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
          <div className="flex items-center gap-1 bg-line p-1 rounded-control border border-line">
            <button
              onClick={() => setShowSuspended(false)}
              className={`min-h-[44px] px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${!showSuspended ? "bg-brand text-white" : "text-muted hover:text-ink"}`}
            >
              Aktif
            </button>
            <button
              onClick={() => setShowSuspended(true)}
              className={`min-h-[44px] px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${showSuspended ? "bg-brand text-white" : "text-muted hover:text-ink"}`}
            >
              Ditangguhkan
            </button>
          </div>
          <div className="flex items-center rounded-control py-2 px-3 gap-2 bg-surface border border-line focus-within:border-brand focus-within:ring-1 focus-within:ring-brand transition-colors w-full sm:w-auto">
            <Search size={16} className="text-muted" />
            <input 
              type="text" 
              placeholder="Cari nama, email, atau nomor WhatsApp" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="min-h-[44px] bg-transparent outline-none text-base text-ink placeholder:text-muted w-full sm:w-52"
            />
          </div>
        </div>
      </div>

      {/* User Stats Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <div className="bg-surface p-4 rounded-card border border-line  flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-muted text-[13px] font-medium uppercase tracking-wider">Total Customer</span>
            <span className="text-2xl font-bold text-ink">{showSuspended ? users.length : totalUsers}</span>
          </div>
          <div className="w-10 h-10 rounded-control flex items-center justify-center bg-page border border-line text-ink">
            <User size={20} />
          </div>
        </div>
        <div className="bg-surface p-4 rounded-card border border-line  flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-muted text-[13px] font-medium uppercase tracking-wider">Baru 7 Hari Terakhir (dari daftar termuat)</span>
            <span className="text-2xl font-bold text-ink">{getNewThisWeek()}</span>
          </div>
          <div className="w-10 h-10 rounded-control flex items-center justify-center bg-brand-soft border border-line text-brand-strong">
            <Calendar size={20} />
          </div>
        </div>
        <div className="bg-surface p-4 rounded-card border border-line  flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-muted text-[13px] font-medium uppercase tracking-wider">Akun Aktif</span>
            <span className="text-2xl font-bold text-ink">{activePercent}%</span>
          </div>
          <div className="w-10 h-10 rounded-control flex items-center justify-center bg-success-soft border border-line text-success">
            <ShieldCheck size={20} />
          </div>
        </div>
      </div>

      {suspendTarget ? (
        <section aria-label="Tangguhkan akun" className="rounded-card border border-line bg-warning-soft p-5">
          <h2 className="text-lg font-bold text-ink">Tangguhkan Akun {suspendTarget.name}</h2>
          <p className="mt-1 text-base text-muted">
            Akun tidak dapat masuk dan sesinya dicabut sampai diaktifkan kembali. Alasan wajib diisi dan tercatat.
          </p>
          <label className="mt-4 flex flex-col gap-1 text-base font-semibold text-ink">
            Alasan penangguhan (wajib)
            <textarea
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              rows={3}
              placeholder="Contoh: bukti pembayaran palsu berulang"
              className="min-h-[48px] rounded-control border border-line bg-surface px-3 py-2 text-base text-ink"
            />
          </label>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={suspendReason.trim().length < 5 || processingId !== null}
              onClick={() => void handleSuspend()}
              className="inline-flex min-h-[48px] items-center rounded-full bg-danger px-4 text-base font-semibold text-white disabled:opacity-50"
            >
              Tangguhkan Akun
            </button>
            <button
              type="button"
              onClick={() => setSuspendTarget(null)}
              className="inline-flex min-h-[48px] items-center rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft"
            >
              Batal
            </button>
          </div>
        </section>
      ) : null}

      {/* Daftar customer */}
      <div className="flex flex-col flex-1 overflow-hidden rounded-card bg-surface border border-line ">
        <div className="table-scroll max-w-full flex-1">
          <table className="w-full text-left border-collapse relative min-w-[800px]">
            <thead className="sticky top-0 bg-brand-tint border-b border-line z-10">
              <tr>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Nama Customer</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Email</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Tanggal Bergabung</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Total Pesanan</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px]">Status</th>
                <th className="py-3 px-4 uppercase tracking-wider font-bold text-muted text-[13px] text-right">Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line overflow-y-auto">
              {errorMsg ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <p className="text-sm text-danger">{errorMsg}</p>
                    <button type="button" onClick={() => void fetchUsers()} className="min-h-[44px] mt-2 text-sm font-bold text-ink underline">Coba Lagi</button>
                  </td>
                </tr>
              ) : loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-brand-strong mx-auto" />
                    <p className="text-sm text-muted mt-2">Memuat daftar customer</p>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <User size={32} className="text-line" />
                      <p className="text-sm font-medium text-ink">Belum ada customer yang cocok</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-page transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-control bg-line border border-line flex items-center justify-center text-ink font-bold text-sm uppercase ">
                          {getInitials(user.full_name ?? "")}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium text-ink text-sm">{user.full_name || 'Tanpa Nama'}</span>
                          <span className="text-muted text-[13px]">WA: {user.phone || "belum diisi"}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-muted text-sm font-mono">{user.email || '-'}</td>
                    <td className="py-3 px-4 text-muted text-sm">
                      {new Date(user.created_at ?? "").toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3 px-4 text-muted text-sm">
                      {user.total_orders} Pesanan
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-control text-[13px] font-medium border ${user.is_active === false ? "bg-line border-line text-danger" : "bg-success-soft border-line text-success"}`}>
                        {user.is_active === false ? "Ditangguhkan" : "Aktif"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {processingId === user.id ? (
                        <Loader2 size={16} className="animate-spin text-brand-strong inline" />
                      ) : user.is_active === false ? (
                        <button disabled={processingId !== null} onClick={() => setPendingReactivate(user)} className="min-h-[44px] inline-flex items-center gap-1 rounded-full border border-line bg-success-soft px-2.5 py-1 text-[13px] font-medium text-success hover:bg-brand-strong-soft transition-colors disabled:opacity-50">
                          <RotateCcw size={12} /> Aktifkan Akun
                        </button>
                      ) : (
                        <button disabled={processingId !== null} onClick={() => { setSuspendTarget({ id: user.id, name: user.full_name || user.email || "customer" }); setSuspendReason(""); }} className="min-h-[44px] inline-flex items-center gap-1 rounded-full border border-line bg-danger-soft px-2.5 py-1 text-[13px] font-medium text-danger hover:bg-brand-soft transition-colors disabled:opacity-50">
                          <Ban size={12} /> Tangguhkan Akun
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {!showSuspended && !loading && users.length < totalUsers && (
          <div className="border-t border-line p-3 text-center">
            <button type="button" disabled={loadingMore} onClick={() => void fetchUsers(users.length)} className="min-h-[44px] inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-page disabled:opacity-50">
              {loadingMore && <Loader2 size={14} className="animate-spin" />}
              Muat Berikutnya ({users.length}/{totalUsers})
            </button>
          </div>
        )}
      </div>
      <ConfirmDialog
        open={pendingReactivate !== null}
        title="Aktifkan Akun Kembali?"
        description={`${pendingReactivate?.full_name || pendingReactivate?.email || "Akun ini"} dapat masuk dan memesan lagi.`}
        confirmLabel="Aktifkan Akun"
        pending={processingId !== null}
        onCancel={() => setPendingReactivate(null)}
        onConfirm={() => { const u = pendingReactivate; setPendingReactivate(null); if (u) void handleReactivate(u.id); }}
      />
    </div>
  );
}










