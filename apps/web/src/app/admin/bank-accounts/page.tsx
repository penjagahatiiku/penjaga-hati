"use client";

import { useEffect, useMemo, useState } from "react";
import { Landmark, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "@/utils/toast";
import {
  deleteBankAccountAction,
  getBankAccountsAction,
  saveBankAccountAction,
  type BankAccountInput,
} from "./actions";

type BankAccount = {
  id: string;
  account_name: string;
  bank_name: string;
  account_number: string;
  account_holder_name: string;
  is_active: boolean;
  is_default: boolean;
  usage_type: string;
};

const empty: BankAccountInput = {
  account_name: "",
  bank_name: "",
  account_number: "",
  account_holder_name: "",
  is_active: true,
  is_default: false,
  usage_type: "payment_instructions",
};

export default function BankAccountsPage() {
  const [items, setItems] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState<BankAccountInput>(empty);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const res = await getBankAccountsAction();
    if (res.success) setItems((res.data ?? []) as BankAccount[]);
    else toast.error("Gagal", res.error || "Gagal memuat rekening.");
    setLoading(false);
  }

  // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch/sync eksternal saat mount
  useEffect(() => { load(); }, []);

  const preview = useMemo(
    () => `Transfer ke ${form.bank_name || "-"} ${form.account_number || "-"} a.n. ${form.account_holder_name || "-"}`,
    [form],
  );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await saveBankAccountAction(form);
    setSaving(false);
    if (res.success) {
      toast.success("Berhasil", "Rekening bank tersimpan.");
      setForm(empty);
      await load();
    } else toast.error("Gagal", res.error || "Gagal menyimpan rekening.");
  }

  async function remove(id: string) {
    const res = await deleteBankAccountAction(id);
    if (res.success) { toast.success("Berhasil", "Rekening dihapus."); await load(); }
    else toast.error("Gagal", res.error || "Gagal menghapus rekening.");
  }

  const field = "w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-brand-evergreen focus:outline-none";

  return (
    <div className="flex flex-col gap-6 p-8">
      <div>
        <h1 className="font-serif font-bold text-brand-navy text-2xl">Rekening Bank Platform</h1>
        <p className="text-gray-500 text-sm">Rekening tujuan transfer pelanggan. Satu rekening bisa ditandai default.</p>
      </div>

      <form onSubmit={submit} className="bg-white rounded border border-slate-200 shadow-sm p-5 grid gap-4 md:grid-cols-2">
        <input className={field} placeholder="Label rekening (cth: BCA Operasional)" value={form.account_name} onChange={(e) => setForm({ ...form, account_name: e.target.value })} required />
        <input className={field} placeholder="Nama bank" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} required />
        <input className={field} placeholder="Nomor rekening" inputMode="numeric" value={form.account_number} onChange={(e) => setForm({ ...form, account_number: e.target.value })} required />
        <input className={field} placeholder="Nama pemilik rekening" value={form.account_holder_name} onChange={(e) => setForm({ ...form, account_holder_name: e.target.value })} required />
        <select className={field} value={form.usage_type} onChange={(e) => setForm({ ...form, usage_type: e.target.value })}>
          <option value="payment_instructions">Instruksi pembayaran diterima</option>
          <option value="payout">Pencairan mitra</option>
          <option value="operating">Operasional</option>
        </select>
        <label className="flex items-center gap-4 text-sm text-slate-600">
          <span className="flex items-center gap-2"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Aktif</span>
          <span className="flex items-center gap-2"><input type="checkbox" checked={form.is_default} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} /> Default</span>
        </label>
        <p className="md:col-span-2 text-xs text-gray-500 bg-slate-50 border border-slate-200 rounded-xl p-3">Pratinjau instruksi: {preview}</p>
        <div className="md:col-span-2 flex gap-2">
          <button disabled={saving} className="flex items-center gap-2 rounded-xl bg-brand-evergreen px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
            {saving ? <Loader2 size={14} className="animate-spin" /> : form.id ? <Pencil size={14} /> : <Plus size={14} />}
            {form.id ? "Simpan Perubahan" : "Tambah Rekening"}
          </button>
          {form.id && <button type="button" onClick={() => setForm(empty)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-bold text-slate-600">Batal</button>}
        </div>
      </form>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="animate-spin text-brand-evergreen" /></div>
      ) : items.length === 0 ? (
        <div className="text-center bg-white rounded border border-slate-200 py-16">
          <Landmark size={40} className="mx-auto text-slate-300 mb-3" />
          <p className="font-bold text-brand-navy">Belum ada rekening bank</p>
          <p className="text-sm text-gray-500">Tambahkan rekening tujuan transfer lewat form di atas.</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((b) => (
            <div key={b.id} className="bg-white rounded border border-slate-200 shadow-sm p-4 flex items-start justify-between gap-3">
              <div>
                <p className="font-bold text-brand-navy text-sm">{b.bank_name} â€” {b.account_number}</p>
                <p className="text-xs text-gray-500">{b.account_name} Â· a.n. {b.account_holder_name}</p>
                <p className="text-[11px] mt-1 text-slate-500">
                  {b.is_default ? "Default Â· " : ""}{b.usage_type} Â· {b.is_active ? "Aktif" : "Nonaktif"}
                </p>
              </div>
              <div className="flex gap-1 shrink-0">
                <button aria-label={`Ubah ${b.account_name}`} onClick={() => setForm({ ...b })} className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"><Pencil size={14} /></button>
                <button aria-label={`Hapus ${b.account_name}`} onClick={() => remove(b.id)} className="p-2 rounded-lg border border-slate-200 text-red-500 hover:bg-red-50"><Trash2 size={14} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
