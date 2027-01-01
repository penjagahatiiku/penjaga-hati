"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { 
  ArrowLeft, Star, User, Phone, Mail, Key,
  Award,
  CreditCard, Loader2, Calendar, Activity, Edit2, X, Eye, EyeOff, FileCheck2, AlertCircle
} from "lucide-react";
import { toast } from "@/utils/toast";
import { getMitraDetailAction, adminEditMitraAction, getMitraDocumentsAction, verifyMitraDocumentAction, getMitraStrikesAction, waiveMitraStrikeAction, setMitraAvailableAction } from "../actions";
import ApproveMitraButton from "@/components/actions/admin/ApproveMitraButton";
import RejectMitraButton from "@/components/actions/admin/RejectMitraButton";
import SuspendMitraButton from "@/components/actions/admin/SuspendMitraButton";
import ConfirmDialog from "@/components/actions/admin/ConfirmDialog";
import { OrderStatusBadge } from "@/components/ui/StatusBadge";

type MitraUser = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  created_at: string | null;
};

type MitraDetail = {
  id: string;
  is_verified: boolean | null;
  is_available: boolean | null;
  gender: string | null;
  average_rating: number | null;
  total_reviews?: number | null;
  verified_effective?: boolean | null;
  missing_requirements?: string[] | null;
  specializations: string[] | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_name: string | null;
  users: MitraUser | MitraUser[] | null;
};

type MitraOrder = {
  id: string;
  created_at: string;
  status: string;
  users: { full_name: string | null; phone: string | null } | null;
  hospitals: { name: string | null } | null;
  service_packages: { name: string | null } | null;
};

type MitraDocument = {
  id: string;
  document_type: string;
  file_url: string;
  expires_at: string | null;
  verification_status: string | null;
  rejection_reason: string | null;
};

type MitraStrike = {
  id: string;
  order_id: string | null;
  reason: string;
  occurred_at: string;
  waived_at: string | null;
  waiver_reason: string | null;
};

type MitraEditPayload = {
  full_name: string;
  phone: string;
  email: string;
  new_password?: string;
  gender: string;
  specializations: string[];
  bank_name: string;
  bank_account_number: string;
  bank_account_name: string;
};

export default function MitraDetailPage() {
  const params = useParams();
  const router = useRouter();
  const mitraId = params.id as string;
  
  const [mitraData, setMitraData] = useState<MitraDetail | null>(null);
  const [orders, setOrders] = useState<MitraOrder[]>([]);
  const [documents, setDocuments] = useState<MitraDocument[]>([]);
  const [strikes, setStrikes] = useState<MitraStrike[]>([]);
  const [loading, setLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [docNowMs] = useState(() => Date.now());
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [docRejectReason, setDocRejectReason] = useState<Record<string, string>>({});
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [busyDocId, setBusyDocId] = useState<string | null>(null);
  const [pendingDocAction, setPendingDocAction] = useState<{ doc: MitraDocument; action: "approved" | "rejected" } | null>(null);
  const [pendingAvailable, setPendingAvailable] = useState<boolean | null>(null);
  const [pendingWaive, setPendingWaive] = useState<MitraStrike | null>(null);
  const [waiveReason, setWaiveReason] = useState("");
  const [editForm, setEditForm] = useState({
    full_name: '',
    phone: '',
    email: '',
    new_password: '',
    gender: '',
    specializations: '',
    bank_name: '',
    bank_account_number: '',
    bank_account_name: ''
  });

  const fetchDetail = async () => {
    setLoading(true);
    try {
    const result = await Promise.race([
      getMitraDetailAction(mitraId),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('Waktu muat habis, coba lagi.')), 15000)),
    ]);
    if (result.success && result.data) {
      setMitraData(result.data.mitra);
      setOrders(result.data.orders);
      const docRes = await getMitraDocumentsAction(mitraId);
      if (docRes.success && docRes.data) { setDocuments(docRes.data); setDocumentsError(null); }
      else { setDocuments([]); setDocumentsError(docRes.error || "Dokumen gagal dimuat."); }
      const strikeRes = await getMitraStrikesAction(mitraId);
      if (strikeRes.success && strikeRes.data) setStrikes(strikeRes.data as MitraStrike[]);
    } else {
      toast.error("Gagal Memuat Detail", result.error || "Gagal memuat detail mitra");
    }
    } catch (err) {
      toast.error("Gagal Memuat Detail", err instanceof Error ? err.message : "Gagal memuat detail mitra");
    } finally {
      setLoading(false);
    }
  };

  /* eslint-disable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps -- fetch detail mitra saat mount/params berubah */
  useEffect(() => {
    if (mitraId) fetchDetail();
  }, [mitraId]);
  /* eslint-enable react-hooks/set-state-in-effect, react-hooks/exhaustive-deps */

  useEffect(() => {
    if (mitraData) {
      const user = Array.isArray(mitraData.users) ? mitraData.users[0] : mitraData.users;
  const docLabel = (t: string) => t === 'ktp' ? 'KTP' : t === 'certificate' ? 'Sertifikat atau Ijazah' : t === 'license' || t === 'medical_license' ? 'Surat Keterangan atau Lisensi Medis' : 'Dokumen pendukung';
  // Gerbang setujui: syarat server (missing_requirements) + semua berkas
  // yang terunggah sudah terverifikasi dan belum kedaluwarsa + dokumen
  // berhasil dimuat. Tolak tetap tersedia sesudah dokumen diperiksa.
  const approveBlockers: string[] = [
    ...(documentsError ? [`Dokumen gagal dimuat (${documentsError}), muat ulang sebelum memutuskan`] : []),
    ...(mitraData.missing_requirements ?? []),
    ...documents
      .filter((d) => d.verification_status !== 'approved')
      .map((d) => `${docLabel(d.document_type)} ${d.verification_status === 'rejected' ? 'ditolak, tunggu unggah ulang' : 'belum diperiksa'}`),
    ...documents
      .filter((d) => d.expires_at && new Date(d.expires_at).getTime() < docNowMs)
      .map((d) => `${docLabel(d.document_type)} sudah kedaluwarsa`),
  ];
  const uniqueBlockers = [...new Set(approveBlockers)];
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron form dari data server
      setEditForm({
        full_name: user?.full_name || '',
        phone: user?.phone || '',
        email: user?.email || '',
        new_password: '',
        gender: mitraData.gender || '',
        specializations: mitraData.specializations ? mitraData.specializations.join(', ') : '',
        bank_name: mitraData.bank_name || '',
        bank_account_number: mitraData.bank_account_number || '',
        bank_account_name: mitraData.bank_account_name || ''
      });
    }
  }, [mitraData]);

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsProcessing(true);
    
    const payload: MitraEditPayload = {
      ...editForm,
      specializations: editForm.specializations.split(',').map(s => s.trim()).filter(Boolean)
    };
    
    // Hapus password jika kosong
    if (!payload.new_password) {
      delete payload.new_password;
    }
    
    const result = await adminEditMitraAction(mitraId, payload);
    if (result.success) {
      toast.success(result.message || "Profil Berhasil Diubah", "Data profil mitra telah diperbarui.");
      setShowEditModal(false);
      fetchDetail();
    } else {
      toast.error("Gagal Mengubah Profil", result.error || "Terjadi kesalahan.");
    }
    setIsProcessing(false);
  };

  if (loading) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-brand-strong" />
        <p className="mt-4 text-muted font-medium">Memuat detail mitra</p>
      </div>
    );
  }

  if (!mitraData) {
    return (
      <div className="flex flex-col flex-1 items-center justify-center p-8">
        <p className="text-muted font-medium text-lg">Mitra tidak ditemukan.</p>
        <button onClick={() => router.back()} className="min-h-[44px] mt-4 px-4 py-2 bg-brand text-white rounded-full">
          Kembali
        </button>
      </div>
    );
  }

  const user = Array.isArray(mitraData.users) ? mitraData.users[0] : mitraData.users;
  const docLabel = (t: string) => t === 'ktp' ? 'KTP' : t === 'certificate' ? 'Sertifikat atau Ijazah' : t === 'license' || t === 'medical_license' ? 'Surat Keterangan atau Lisensi Medis' : 'Dokumen pendukung';
  // Gerbang setujui: syarat server (missing_requirements) + semua berkas
  // yang terunggah sudah terverifikasi dan belum kedaluwarsa + dokumen
  // berhasil dimuat. Tolak tetap tersedia sesudah dokumen diperiksa.
  const approveBlockers: string[] = [
    ...(documentsError ? [`Dokumen gagal dimuat (${documentsError}), muat ulang sebelum memutuskan`] : []),
    ...(mitraData.missing_requirements ?? []),
    ...documents
      .filter((d) => d.verification_status !== 'approved')
      .map((d) => `${docLabel(d.document_type)} ${d.verification_status === 'rejected' ? 'ditolak, tunggu unggah ulang' : 'belum diperiksa'}`),
    ...documents
      .filter((d) => d.expires_at && new Date(d.expires_at).getTime() < docNowMs)
      .map((d) => `${docLabel(d.document_type)} sudah kedaluwarsa`),
  ];
  const uniqueBlockers = [...new Set(approveBlockers)];

  return (
    <div className="flex flex-col flex-1 overflow-y-auto bg-page/50 p-6 gap-6 relative">
      {/* Header & Back Button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/admin/mitra" className="min-h-[44px] inline-flex items-center p-2 bg-surface border border-line rounded-control hover:bg-page transition-colors min-w-[44px]">
            <ArrowLeft size={18} className="text-muted" />
          </Link>
          <div className="flex flex-col">
            <h1 className="text-xl font-bold text-ink flex items-center gap-2">
              Detail Mitra
              {mitraData.verified_effective ? (
                <span className="px-2 py-0.5 rounded-full bg-line text-brand-strong text-[13px] font-bold uppercase tracking-wider">
                  Terverifikasi
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-warning-soft text-warning text-[13px] font-bold uppercase tracking-wider">
                  Belum Terverifikasi
                </span>
              )}
            </h1>
            <p className="text-sm text-muted">Dokumen, jadwal, riwayat segmen, dan pendapatan mitra.</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowEditModal(true)} 
            className="min-h-[44px] px-4 py-2 bg-surface border border-line text-ink rounded-full  text-sm font-semibold hover:bg-page transition-colors flex items-center gap-2"
          >
            <Edit2 size={16} /> Edit Profil
          </button>
          {mitraData.verified_effective ? (
            <SuspendMitraButton
              mitraId={mitraId}
              onSuccess={fetchDetail}
            />
          ) : (
            <a href="#keputusan-verifikasi" className="inline-flex min-h-[48px] items-center rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft">
              Periksa Dokumen, lalu Putuskan
            </a>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Kolom Kiri: Profil Singkat & Info Kontak */}
        <div className="flex flex-col gap-6">
          <div className="bg-surface rounded-card  border border-line p-6 flex flex-col items-center text-center">
            <div className="w-24 h-24 rounded-full bg-brand/10 flex items-center justify-center text-brand-strong font-bold text-3xl mb-4">
              {user?.full_name ? user.full_name.charAt(0).toUpperCase() : 'M'}
            </div>
            <h2 className="text-xl font-bold text-ink">{user?.full_name || 'Tanpa Nama'}</h2>
            <p className="text-sm text-muted mt-1">{mitraData.gender || 'Jenis kelamin belum diisi'}</p>
            
            <div className="flex items-center gap-2 mt-4 px-4 py-2 bg-warning-soft rounded-control border border-line">
              <Star size={16} className="text-accent fill-accent" />
              <span className="font-bold text-ink">{mitraData.average_rating ?? 'Belum ada'}</span>
              <span className="text-sm text-muted">{mitraData.total_reviews ?? 0} ulasan terpublikasi</span>
            </div>
          </div>

          <div className="bg-surface rounded-card  border border-line p-6 flex flex-col gap-5">
            <h3 className="font-bold text-ink flex items-center gap-2">
              <User size={18} className="text-brand-strong" /> Informasi Kontak
            </h3>
            
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-control bg-page text-muted">
                  <Phone size={16} />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-muted uppercase tracking-wider">No. WhatsApp</span>
                  <span className="text-sm font-medium text-ink">{user?.phone || 'belum diisi'}</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-control bg-page text-muted">
                  <Mail size={16} />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-muted uppercase tracking-wider">Email</span>
                  <span className="text-sm font-medium text-ink">{user?.email || '-'}</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-control bg-page text-muted">
                  <Key size={16} />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-muted uppercase tracking-wider">Kata Sandi</span>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-sm font-medium text-ink bg-page px-2 py-0.5 rounded-control border border-line">Tidak ditampilkan</span>
                    <span className="text-[13px] font-bold text-warning bg-warning-soft px-1.5 py-0.5 rounded-control border border-line uppercase tracking-wider">Bawaan</span>
                  </div>
                  <span className="text-[13px] text-muted mt-1 italic leading-tight">Kata sandi tidak pernah ditampilkan. Mitra mengatur kata sandi sendiri lewat undangan atau lupa kata sandi.</span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-control bg-page text-muted">
                  <Calendar size={16} />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-muted uppercase tracking-wider">Tanggal Bergabung</span>
                  <span className="text-sm font-medium text-ink">
                    {user?.created_at ? new Date(user.created_at).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) : '-'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

          <div className="flex flex-col gap-6 lg:col-span-2">
          <div className="bg-surface rounded-card  border border-line p-6 flex flex-col gap-4">
            <h3 className="font-bold text-ink flex items-center gap-2">
              <FileCheck2 size={18} className="text-brand-strong" /> Dokumen dan Verifikasi per Berkas
            </h3>
            {mitraData.missing_requirements && mitraData.missing_requirements.length > 0 && (
              <p className="text-sm font-semibold text-warning">
                Belum bisa berlabel terverifikasi, kurang: {mitraData.missing_requirements.join(', ')}.
              </p>
            )}
            {documentsError ? (
              <p role="alert" className="rounded-control border border-line bg-danger-soft p-3 text-base font-semibold text-danger">
                Dokumen gagal dimuat: {documentsError} Keputusan verifikasi ditahan sampai dokumen dapat diperiksa.
              </p>
            ) : documents.length === 0 ? (
              <p className="text-sm text-muted italic">Belum ada dokumen yang diunggah mitra.</p>
            ) : (
              documents.map((doc) => (
                <div key={doc.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-control border p-3 ${doc.expires_at && new Date(doc.expires_at).getTime() < docNowMs ? 'border-line bg-danger-soft' : doc.expires_at && new Date(doc.expires_at).getTime() - docNowMs < 90 * 86400000 ? 'border-line bg-warning-soft' : 'border-line'}`}>
                  <div className="flex flex-col">
                    <span className="text-base font-semibold text-ink">
                      {docLabel(doc.document_type)}
                    </span>
                    <span className="text-[13px] text-muted">
                      {doc.verification_status === 'approved' ? 'Terverifikasi' : doc.verification_status === 'rejected' ? 'Ditolak' : 'Menunggu Periksa'}
                      {doc.expires_at ? ` · Berlaku s.d. ${new Date(doc.expires_at).toLocaleDateString('id-ID')}` : ''}
                      {doc.expires_at && new Date(doc.expires_at).getTime() < docNowMs ? ' · Sudah kedaluwarsa' : doc.expires_at && new Date(doc.expires_at).getTime() - docNowMs < 90 * 86400000 ? ' · Kedaluwarsa < 90 hari' : ''}
                      {doc.rejection_reason ? ` · ${doc.rejection_reason}` : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {doc.file_url && (
                      <a href={doc.file_url} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-4 text-base font-semibold text-ink hover:bg-brand-soft">Lihat Dokumen</a>
                    )}
                    <button
                      type="button"
                      disabled={busyDocId !== null || doc.verification_status === 'approved'}
                      onClick={() => setPendingDocAction({ doc, action: 'approved' })}
                      className="inline-flex min-h-[44px] items-center rounded-full bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong disabled:opacity-50"
                    >{doc.verification_status === 'approved' ? 'Dokumen Terverifikasi' : 'Verifikasi Dokumen'}</button>
                    <label className="flex flex-col gap-1 text-sm font-semibold text-ink">
                      Alasan penolakan dokumen
                      <input
                        value={docRejectReason[doc.id] ?? ''}
                        onChange={(e) => setDocRejectReason((prev) => ({ ...prev, [doc.id]: e.target.value }))}
                        placeholder="Wajib, minimal 5 karakter"
                        className="min-h-[44px] rounded-control border border-line bg-surface px-3 text-base text-ink"
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busyDocId !== null || doc.verification_status === 'rejected' || (docRejectReason[doc.id] ?? '').trim().length < 5}
                      onClick={() => setPendingDocAction({ doc, action: 'rejected' })}
                      className="inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-4 text-base font-semibold text-danger hover:bg-danger-soft disabled:opacity-50"
                    >{doc.verification_status === 'rejected' ? 'Dokumen Ditolak' : 'Tolak Dokumen'}</button>
                  </div>
                </div>
              ))
            )}
          </div>

          {!mitraData.verified_effective ? (
            <section id="keputusan-verifikasi" aria-label="Keputusan verifikasi mitra" className="scroll-mt-6 rounded-card border border-line bg-surface p-6">
              <h3 className="font-bold text-ink">Keputusan Verifikasi Mitra</h3>
              <p className="mt-1 text-base text-muted">
                Keputusan diambil sesudah dokumen di atas diperiksa satu per satu. Setujui aktif hanya bila semua syarat lengkap.
              </p>
              {uniqueBlockers.length > 0 ? (
                <div role="status" className="mt-3 rounded-control border border-line bg-warning-soft p-3 text-base text-warning">
                  <p className="font-bold">Belum dapat disetujui, kurang:</p>
                  <ul className="mt-1 list-disc pl-5">
                    {uniqueBlockers.map((b) => <li key={b}>{b}</li>)}
                  </ul>
                </div>
              ) : (
                <p role="status" className="mt-3 rounded-control border border-line bg-success-soft p-3 text-base font-semibold text-success">
                  Semua syarat lengkap dan dokumen terverifikasi. Mitra dapat disetujui.
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-3">
                <ApproveMitraButton
                  mitraId={mitraId}
                  mitraName={user?.full_name ?? undefined}
                  disabled={uniqueBlockers.length > 0}
                  onSuccess={fetchDetail}
                />
                <RejectMitraButton
                  mitraId={mitraId}
                  onSuccess={fetchDetail}
                />
              </div>
            </section>
          ) : null}
          </div>

          <div className="bg-surface rounded-card  border border-line p-6 flex flex-col gap-4">
            <h3 className="font-bold text-ink flex items-center gap-2">
              <AlertCircle size={18} className="text-brand-strong" /> Catatan Pelanggaran Mitra
            </h3>
            {strikes.length === 0 ? (
              <p className="text-sm text-muted italic">Belum ada catatan pelanggaran.</p>
            ) : (
              strikes.map((strike) => (
                <div key={strike.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-control border p-3 border-line">
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-ink">{strike.reason}</span>
                    <span className="text-[13px] text-muted">
                      {new Date(strike.occurred_at).toLocaleDateString('id-ID')}
                      {strike.order_id ? ` · Order ${strike.order_id.slice(0, 8).toUpperCase()}` : ''}
                      {strike.waived_at ? ` · Dibebaskan: ${strike.waiver_reason || '-'}` : ' · Aktif'}
                    </span>
                  </div>
                  {!strike.waived_at && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => { setPendingWaive(strike); setWaiveReason(""); }}
                        className="inline-flex min-h-[44px] items-center rounded-full bg-brand px-4 text-base font-semibold text-white hover:bg-brand-strong"
                      >Bebaskan Catatan</button>
                    </div>
                  )}
                </div>
              ))
            )}
            <button
              type="button"
              onClick={() => setPendingAvailable(!(mitraData as unknown as { is_available?: boolean | null })?.is_available)}
              className="inline-flex min-h-[48px] items-center self-start rounded-full border border-danger bg-surface px-4 text-base font-semibold text-danger hover:bg-danger-soft"
            >
              {(mitraData as unknown as { is_available?: boolean | null })?.is_available === false ? 'Aktifkan Mitra Kembali' : 'Nonaktifkan Mitra'}
            </button>
          </div>
        {/* Kolom Kanan: Detail & Riwayat Pesanan */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-surface rounded-card  border border-line p-6 flex flex-col gap-5">
              <h3 className="font-bold text-ink flex items-center gap-2">
                <Award size={18} className="text-brand-strong" /> Keahlian & Spesialisasi
              </h3>
              <div className="flex flex-wrap gap-2">
                {mitraData.specializations && mitraData.specializations.length > 0 ? (
                  mitraData.specializations.map((spec: string, idx: number) => (
                    <span key={idx} className="px-3 py-1.5 bg-success-soft text-brand-strong rounded-control text-sm font-medium border border-line">
                      {spec}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-muted italic">Belum ada data keahlian.</span>
                )}
              </div>
            </div>

            <div className="bg-surface rounded-card  border border-line p-6 flex flex-col gap-5">
              <h3 className="font-bold text-ink flex items-center gap-2">
                <CreditCard size={18} className="text-brand-strong" /> Informasi Bank
              </h3>
              <div className="flex flex-col gap-3">
                <div className="flex justify-between items-center pb-2 border-b border-page">
                  <span className="text-sm text-muted">Nama Bank</span>
                  <span className="text-sm font-bold text-ink">{mitraData.bank_name || '-'}</span>
                </div>
                <div className="flex justify-between items-center pb-2 border-b border-page">
                  <span className="text-sm text-muted">No. Rekening</span>
                  <span className="text-sm font-bold text-ink">{mitraData.bank_account_number || '-'}</span>
                </div>
                <div className="flex justify-between items-center pb-2">
                  <span className="text-sm text-muted">Atas Nama</span>
                  <span className="text-sm font-bold text-ink">{mitraData.bank_account_name || '-'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-surface rounded-card  border border-line flex flex-col flex-1 overflow-hidden">
            <div className="p-6 border-b border-line flex items-center justify-between">
              <h3 className="font-bold text-ink flex items-center gap-2">
                <Activity size={18} className="text-brand-strong" /> Riwayat Penugasan & Pesanan
              </h3>
              <span className="text-sm font-bold bg-line text-muted px-2 py-1 rounded-control">
                Total: {orders.length} Pesanan
              </span>
            </div>
            
            <div className="table-scroll max-w-full flex-1">
              <table className="w-full text-left border-collapse">
                <thead className="bg-brand-tint">
                  <tr>
                    <th className="py-3 px-6 text-[13px] font-semibold uppercase tracking-wider text-muted">ID Pesanan</th>
                    <th className="py-3 px-6 text-[13px] font-semibold uppercase tracking-wider text-muted">Pasien</th>
                    <th className="py-3 px-6 text-[13px] font-semibold uppercase tracking-wider text-muted">Layanan & RS</th>
                    <th className="py-3 px-6 text-[13px] font-semibold uppercase tracking-wider text-muted">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-sm text-muted italic">
                        Belum ada riwayat pesanan untuk mitra ini.
                      </td>
                    </tr>
                  ) : (
                    orders.map(order => (
                      <tr key={order.id} className="hover:bg-page transition-colors">
                        <td className="py-3 px-6">
                          <Link href={`/admin/pesanan/${order.id}`} className="min-h-[44px] inline-flex items-center text-sm font-medium text-brand-strong hover:underline">
                            #{order.id.substring(0, 8)}
                          </Link>
                          <div className="text-[13px] text-muted mt-1">
                            {new Date(order.created_at).toLocaleDateString('id-ID')}
                          </div>
                        </td>
                        <td className="py-3 px-6">
                          <div className="text-sm font-semibold text-ink">{order.users?.full_name || 'Nama belum tercatat'}</div>
                          <div className="text-[13px] text-muted">WA: {order.users?.phone || 'belum diisi'}</div>
                        </td>
                        <td className="py-3 px-6">
                          <div className="text-sm font-medium text-ink">{order.service_packages?.name || 'Paket belum tercatat'}</div>
                          <div className="text-[13px] text-muted mt-0.5 max-w-[200px] truncate">{order.hospitals?.name || '-'}</div>
                        </td>
                        <td className="py-3 px-6">
                          <OrderStatusBadge status={order.status} />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      </div>

      <ConfirmDialog
        open={pendingDocAction !== null}
        title={pendingDocAction?.action === 'rejected' ? 'Tolak Dokumen Ini?' : 'Verifikasi Dokumen Ini?'}
        description={pendingDocAction
          ? pendingDocAction.action === 'rejected'
            ? `${docLabel(pendingDocAction.doc.document_type)} ditolak dengan alasan "${(docRejectReason[pendingDocAction.doc.id] ?? '').trim()}". Mitra harus mengunggah ulang dan belum dapat disetujui.`
            : `${docLabel(pendingDocAction.doc.document_type)} ditandai terverifikasi. Pastikan berkas yang dibuka benar milik mitra ini dan masih berlaku.`
          : ''}
        confirmLabel={pendingDocAction?.action === 'rejected' ? 'Tolak Dokumen' : 'Verifikasi Dokumen'}
        danger={pendingDocAction?.action === 'rejected'}
        pending={busyDocId !== null}
        onCancel={() => setPendingDocAction(null)}
        onConfirm={async () => {
          if (!pendingDocAction) return;
          const { doc, action } = pendingDocAction;
          setBusyDocId(doc.id);
          const res = await verifyMitraDocumentAction(doc.id, action, action === 'rejected' ? (docRejectReason[doc.id] ?? '').trim() : undefined, doc.expires_at);
          setBusyDocId(null);
          setPendingDocAction(null);
          if (res.success) {
            toast.success(action === 'rejected' ? 'Dokumen ditolak' : 'Dokumen terverifikasi', action === 'rejected' ? 'Alasan penolakan tercatat untuk mitra.' : undefined);
            fetchDetail();
          } else toast.error(action === 'rejected' ? 'Gagal menolak dokumen' : 'Gagal memverifikasi dokumen', res.error);
        }}
      />
      <ConfirmDialog
        open={pendingAvailable !== null}
        title={pendingAvailable ? 'Aktifkan Mitra Kembali?' : 'Nonaktifkan Mitra?'}
        description={pendingAvailable
          ? 'Mitra kembali tersedia menerima penugasan sesuai jadwalnya.'
          : 'Mitra tidak menerima penugasan baru sampai diaktifkan kembali. Tugas yang sudah berjalan tidak dibatalkan otomatis.'}
        confirmLabel={pendingAvailable ? 'Aktifkan Mitra Kembali' : 'Nonaktifkan Mitra'}
        danger={!pendingAvailable}
        onCancel={() => setPendingAvailable(null)}
        onConfirm={async () => {
          if (pendingAvailable === null) return;
          const available = pendingAvailable;
          setPendingAvailable(null);
          const res = await setMitraAvailableAction(mitraId, available);
          if (res.success) { toast.success(available ? 'Mitra diaktifkan kembali' : 'Mitra dinonaktifkan'); fetchDetail(); }
          else toast.error('Gagal', res.error);
        }}
      />
      <ConfirmDialog
        open={pendingWaive !== null}
        title="Bebaskan Catatan Pelanggaran?"
        description="Catatan ini tidak lagi dihitung sebagai pelanggaran aktif. Alasan pembebasan tercatat untuk audit."
        confirmLabel="Bebaskan Catatan"
        confirmDisabled={waiveReason.trim().length < 5}
        onCancel={() => setPendingWaive(null)}
        onConfirm={async () => {
          if (!pendingWaive) return;
          const res = await waiveMitraStrikeAction(pendingWaive.id, waiveReason.trim());
          setPendingWaive(null);
          if (res.success) { toast.success('Catatan pelanggaran dibebaskan'); fetchDetail(); }
          else toast.error('Gagal', res.error);
        }}
      >
        <label className="flex flex-col gap-1 text-base font-semibold text-ink">
          Alasan pembebasan (wajib, minimal 5 karakter)
          <textarea
            value={waiveReason}
            onChange={(e) => setWaiveReason(e.target.value)}
            rows={3}
            placeholder="Contoh: bukti medis keluarga terlampir"
            className="min-h-[48px] rounded-control border border-line bg-surface p-3 text-base text-ink"
          />
        </label>
      </ConfirmDialog>

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/60  flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-surface rounded-card  w-full max-w-3xl my-8 relative flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between p-6 border-b border-line shrink-0">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-brand/10 text-brand-strong rounded-control">
                  <Edit2 size={20} />
                </div>
                <h3 className="text-xl font-bold text-ink">
                  Edit Profil Mitra
                </h3>
              </div>
              <button 
                onClick={() => setShowEditModal(false)}
                className="min-h-[44px] p-2 text-muted hover:text-muted hover:bg-brand-soft rounded-control transition-colors min-w-[44px]"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto">
              <form id="editMitraForm" onSubmit={handleEditSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Informasi Dasar */}
                <div className="col-span-1 md:col-span-2">
                  <h4 className="font-semibold text-ink mb-4 border-b border-line pb-2">Informasi Dasar</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-ink">Nama Lengkap</label>
                      <input 
                        type="text" 
                        value={editForm.full_name}
                        onChange={(e) => setEditForm({...editForm, full_name: e.target.value})}
                        className="min-h-[48px] px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-ink">Jenis Kelamin</label>
                      <select
                        value={editForm.gender}
                        onChange={(e) => setEditForm({...editForm, gender: e.target.value})}
                        className="min-h-[48px] px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none"
                      >
                        <option value="">Belum diisi</option>
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5 md:col-span-2">
                      <label className="text-sm font-medium text-ink">Keahlian (pisahkan dengan koma)</label>
                      <input 
                        type="text" 
                        value={editForm.specializations}
                        onChange={(e) => setEditForm({...editForm, specializations: e.target.value})}
                        placeholder="Contoh: Perawatan Luka, Terapi Stroke"
                        className="min-h-[48px] px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Info Akun dan Kontak */}
                <div className="col-span-1 md:col-span-2">
                  <h4 className="font-semibold text-ink mb-4 border-b border-line pb-2">Akun dan Kontak</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-ink">Email</label>
                      <input 
                        type="email" 
                        value={editForm.email}
                        onChange={(e) => setEditForm({...editForm, email: e.target.value})}
                        className="min-h-[48px] px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-ink">No. Telepon / WA</label>
                      <input 
                        type="tel" 
                        value={editForm.phone}
                        onChange={(e) => setEditForm({...editForm, phone: e.target.value})}
                        className="min-h-[48px] px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none"
                        required
                      />
                    </div>
                    <div className="flex flex-col gap-1.5 md:col-span-2 relative">
                      <label className="text-sm font-medium text-ink">Kata Sandi Baru <span className="text-sm text-warning font-normal">(Opsional)</span></label>
                      <div className="relative">
                        <input 
                          type={showPassword ? "text" : "password"} 
                          value={editForm.new_password}
                          onChange={(e) => setEditForm({...editForm, new_password: e.target.value})}
                          placeholder="Isi jika ingin mereset password (min 6 karakter)"
                          className="min-h-[48px] w-full px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none pr-10"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="min-h-[44px] absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-muted focus:outline-none"
                        >
                          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Info Rekening */}
                <div className="col-span-1 md:col-span-2">
                  <h4 className="font-semibold text-ink mb-4 border-b border-line pb-2">Rekening Penarikan</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label className="text-sm font-medium text-ink">Nama Bank</label>
                      <select
                        value={editForm.bank_name}
                        onChange={(e) => setEditForm({...editForm, bank_name: e.target.value})}
                        className="min-h-[48px] px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none"
                      >
                        <option value="">Pilih Bank...</option>
                        <option value="BCA">BCA</option>
                        <option value="Mandiri">Mandiri</option>
                        <option value="BRI">BRI</option>
                        <option value="BNI">BNI</option>
                        <option value="BSI">BSI</option>
                        <option value="CIMB Niaga">CIMB Niaga</option>
                      </select>
                    </div>
                    <div className="flex flex-col gap-1.5 md:col-span-2">
                      <label className="text-sm font-medium text-ink">Nomor Rekening</label>
                      <input 
                        type="text" 
                        value={editForm.bank_account_number}
                        onChange={(e) => setEditForm({...editForm, bank_account_number: e.target.value})}
                        className="min-h-[48px] px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5 md:col-span-3">
                      <label className="text-sm font-medium text-ink">Nama Pemilik Rekening</label>
                      <input 
                        type="text" 
                        value={editForm.bank_account_name}
                        onChange={(e) => setEditForm({...editForm, bank_account_name: e.target.value})}
                        className="min-h-[48px] px-4 py-2 border border-line rounded-control focus:ring-2 focus:ring-brand focus:border-brand outline-none"
                      />
                    </div>
                  </div>
                </div>

              </form>
            </div>
            
            <div className="p-6 border-t border-line flex justify-end gap-3 shrink-0 bg-page rounded-b-card">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="min-h-[44px] px-5 py-2.5 bg-surface border border-line text-ink rounded-full font-semibold hover:bg-page transition-colors"
              >
                Batal
              </button>
              <button
                type="submit"
                form="editMitraForm"
                disabled={isProcessing || (editForm.new_password.length > 0 && editForm.new_password.length < 6)}
                className="min-h-[44px] px-5 py-2.5 bg-brand text-white rounded-full font-semibold hover:bg-brand-strong transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {isProcessing && <Loader2 size={16} className="animate-spin" />}
                Simpan Perubahan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}




