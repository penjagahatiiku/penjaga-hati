"use client";

import { Search, User, Calendar, ShieldCheck, Loader2, Ban, RotateCcw } from "lucide-react";
import { useState, useEffect } from "react";
import { getPenggunaAction, suspendUserAction, reactivateUserAction, getDeletedUsersAction } from "./actions";
import { toast } from "@/utils/toast";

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
      toast.error("Gagal memuat akun disuspend", (error instanceof Error ? error.message : undefined));
    }
    setLoading(false);
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
    if (showSuspended) fetchSuspended();
    else fetchUsers();
  }, [showSuspended]);

  const handleSuspend = async (id: string, name: string) => {
    const ok = await toast.confirm("Suspend Akun", `Tangguhkan akun ${name}? Akun tidak bisa login sampai diaktifkan kembali.`);
    if (!ok) return;
    setProcessingId(id);
    const res = await suspendUserAction(id, "Disuspend oleh admin");
    if (res.success) {
      toast.success("Akun disuspend");
      await fetchUsers();
    } else {
      toast.error("Gagal suspend", res.error);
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
    <div className="flex flex-col flex-1 overflow-hidden gap-6 p-8 relative">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 shrink-0 mb-2">
        <div className="flex flex-col gap-1">
          <h1 className="font-serif font-bold text-brand-navy text-2xl">Manajemen Pengguna</h1>
          <p className="text-gray-500 text-sm">Kelola akun pelanggan dan pantau aktivitas mereka</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto flex-wrap">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded border border-slate-200">
            <button
              onClick={() => setShowSuspended(false)}
              className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-all ${!showSuspended ? "bg-white text-brand-navy shadow-sm" : "text-slate-500 hover:text-brand-navy"}`}
            >
              Aktif
            </button>
            <button
              onClick={() => setShowSuspended(true)}
              className={`px-3 py-1.5 rounded-sm text-xs font-medium transition-all ${showSuspended ? "bg-white text-brand-navy shadow-sm" : "text-slate-500 hover:text-brand-navy"}`}
            >
              Disuspend
            </button>
          </div>
          <div className="flex items-center rounded py-2 px-3 gap-2 bg-white border border-slate-300 focus-within:border-brand-navy focus-within:ring-1 focus-within:ring-brand-navy transition-all w-full sm:w-auto">
            <Search size={16} className="text-gray-400" />
            <input 
              type="text" 
              placeholder="Cari nama atau email..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-transparent outline-none text-sm text-brand-navy placeholder:text-gray-400 w-full sm:w-52"
            />
          </div>
        </div>
      </div>

      {/* User Stats Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
        <div className="bg-white p-4 rounded border border-slate-200 shadow-sm flex items-center justify-between hover:shadow transition-shadow">
          <div className="flex flex-col gap-1">
            <span className="text-gray-500 text-[11px] font-medium uppercase tracking-wider">Total Pengguna</span>
            <span className="text-2xl font-bold text-brand-navy">{users.length}</span>
          </div>
          <div className="w-10 h-10 rounded flex items-center justify-center bg-slate-50 border border-slate-200 text-brand-navy">
            <User size={20} />
          </div>
        </div>
        <div className="bg-white p-4 rounded border border-slate-200 shadow-sm flex items-center justify-between hover:shadow transition-shadow">
          <div className="flex flex-col gap-1">
            <span className="text-gray-500 text-[11px] font-medium uppercase tracking-wider">Baru Minggu Ini</span>
            <span className="text-2xl font-bold text-brand-navy">{getNewThisWeek()}</span>
          </div>
          <div className="w-10 h-10 rounded flex items-center justify-center bg-blue-50 border border-blue-200 text-blue-600">
            <Calendar size={20} />
          </div>
        </div>
        <div className="bg-white p-4 rounded border border-slate-200 shadow-sm flex items-center justify-between hover:shadow transition-shadow">
          <div className="flex flex-col gap-1">
            <span className="text-gray-500 text-[11px] font-medium uppercase tracking-wider">Akun Aktif</span>
            <span className="text-2xl font-bold text-brand-navy">{activePercent}%</span>
          </div>
          <div className="w-10 h-10 rounded flex items-center justify-center bg-green-50 border border-green-200 text-green-600">
            <ShieldCheck size={20} />
          </div>
        </div>
      </div>

      {/* User Table */}
      <div className="flex flex-col flex-1 overflow-hidden rounded bg-white border border-slate-200 shadow-sm">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse relative min-w-[800px]">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
              <tr>
                <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Nama Pengguna</th>
                <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Email</th>
                <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Tgl Bergabung</th>
                <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Total Pesanan</th>
                <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px]">Status</th>
                <th className="py-3 px-4 uppercase tracking-wider font-medium text-gray-500 text-[11px] text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 overflow-y-auto">
              {errorMsg ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <p className="text-sm text-red-600">{errorMsg}</p>
                    <button type="button" onClick={() => void fetchUsers()} className="mt-2 text-sm font-bold text-brand-navy underline">Coba Lagi</button>
                  </td>
                </tr>
              ) : loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-brand-evergreen mx-auto" />
                    <p className="text-sm text-gray-500 mt-2">Memuat data pengguna...</p>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <User size={32} className="text-gray-300" />
                      <p className="text-sm font-medium text-brand-navy">Tidak ada data pengguna</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-brand-navy font-bold text-xs uppercase shadow-sm">
                          {getInitials(user.full_name ?? "")}
                        </div>
                        <div className="flex flex-col">
                          <span className="font-medium text-brand-navy text-sm">{user.full_name || 'Tanpa Nama'}</span>
                          <span className="text-gray-500 text-[11px]">{user.phone || '-'}</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-gray-600 text-sm font-mono">{user.email || '-'}</td>
                    <td className="py-3 px-4 text-gray-500 text-sm">
                      {new Date(user.created_at ?? "").toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="py-3 px-4 text-gray-600 text-sm">
                      {user.total_orders} Pesanan
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-sm text-[11px] font-medium border ${user.is_active === false ? "bg-red-100 border-red-200 text-red-800" : "bg-green-100 border-green-200 text-green-800"}`}>
                        {user.is_active === false ? "Disuspend" : "Aktif"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {processingId === user.id ? (
                        <Loader2 size={16} className="animate-spin text-brand-evergreen inline" />
                      ) : user.is_active === false ? (
                        <button disabled={processingId !== null} onClick={() => handleReactivate(user.id)} className="inline-flex items-center gap-1 rounded border border-green-200 bg-green-50 px-2.5 py-1 text-[11px] font-medium text-green-700 hover:bg-green-100 transition-colors disabled:opacity-50">
                          <RotateCcw size={12} /> Aktifkan
                        </button>
                      ) : (
                        <button disabled={processingId !== null} onClick={() => handleSuspend(user.id, user.full_name || user.email || "")} className="inline-flex items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 transition-colors disabled:opacity-50">
                          <Ban size={12} /> Suspend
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
          <div className="border-t border-slate-200 p-3 text-center">
            <button type="button" disabled={loadingMore} onClick={() => void fetchUsers(users.length)} className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-brand-navy hover:bg-slate-50 disabled:opacity-50">
              {loadingMore && <Loader2 size={14} className="animate-spin" />}
              Muat Lebih Banyak ({users.length}/{totalUsers})
            </button>
          </div>
        )}
      </div>
    </div>
  );
}










