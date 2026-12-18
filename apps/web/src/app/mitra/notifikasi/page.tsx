"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { getMitraNotificationsAction } from "./actions";

type Notif = { id: number; title: string; body: string; data: { order_id?: string } | null; created_at: string };

export default function MitraNotifikasiPage() {
  const [items, setItems] = useState<Notif[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await getMitraNotificationsAction(50);
    if (res.success) { setItems(res.data as Notif[]); setErrorMsg(null); }
    else setErrorMsg(res.error || "Gagal memuat notifikasi");
    setLoading(false);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
  useEffect(() => { load(); }, [load]);

  return (
    <div className="p-6 lg:p-8 max-w-3xl mx-auto space-y-5">
      <div className="flex items-center gap-3">
        <Bell className="w-6 h-6 text-brand-evergreen" />
        <h1 className="text-2xl font-black text-brand-navy tracking-tight">Notifikasi</h1>
      </div>
      <p className="text-sm text-slate-500">Perubahan status pesanan dan pengingat tugas untuk Anda.</p>
      {loading && <p className="text-sm text-slate-500">Memuatâ€¦</p>}
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMsg}
          <button onClick={load} className="ml-3 underline font-semibold">Coba Lagi</button>
        </div>
      )}
      {!loading && !errorMsg && items.length === 0 && <p className="text-sm text-slate-500">Belum ada notifikasi.</p>}
      <div className="space-y-3">
        {items.map((n) => {
          const orderId = n.data?.order_id as string | undefined;
          return (
            <div key={n.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="font-bold text-brand-navy text-sm">{n.title}</div>
              <p className="text-sm text-slate-600 mt-1">{n.body}</p>
              <div className="flex items-center justify-between mt-2">
                <span className="text-xs text-slate-400">{new Date(n.created_at).toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB</span>
                {orderId && (
                  <Link href={`/mitra/pesanan/${orderId}`} className="text-xs font-bold text-brand-evergreen hover:underline">
                    Lihat Pesanan
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

