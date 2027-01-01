/**
 * Layar mitra mobile (PR-30, Bagian 6.3). Urutan dan label sama
 * dengan beranda mitra web: tanggal WIB, status Saya Tersedia atau
 * Saya Tidak Tersedia, GPS dan umur titik, tawaran masuk dengan
 * hitung mundur dan hak segmen, tugas berikutnya, saldo ledger.
 * Terima dan tolak lewat server web agar segmen, timeline, dan
 * strike adil sama persis dengan web. Target sentuh minimum 44px,
 * tombol utama pil 52px, warna token Arah B Segar Superapp.
 *
 * Paritas dengan web: daftar semua tugas aktif/mendatang dan riwayat
 * selesai, rincian hak 85/15 dari snapshot segmen, foto bukti dari
 * kamera dengan pratinjau dan catatan selesai. Serah terima
 * checklist, absensi 6 jam, jadwal, dokumen, dan penarikan belum ada
 * di mobile — ditampilkan eksplisit dengan tautan ke web mitra,
 * termasuk sebelum menerima tawaran segmen lanjutan.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { supabase } from '../utils/supabase';
import { captureAndSaveMitraLocation, mitraLocationDenyText } from '../utils/mitraLocation';
import { acceptOfferViaServer, advanceMitraStepViaServer, rejectOfferViaServer } from '../utils/mobileApi';
import { mitraNextStep } from '../utils/mitraStep';
import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import {
  formatHariIniWibMobile,
  formatRupiahMobile,
  formatSisaTawaranMobile,
  formatTanggalJamWibMobile,
  formatUmurTitikMobile,
  rincianHakSegmen,
} from '../utils/mitraDisplay';
import { MITRA_WEB_URLS, mitraWebOrderUrl } from '../config/official';
import { theme } from '../theme/colors';
import Button from '../components/Button';

interface Props {
  userId: string;
  onLogout: () => Promise<void>;
}

type MitraRow = {
  id: string;
  is_available: boolean | null;
  is_verified: boolean | null;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_name: string | null;
  balance: number | null;
  latitude: number | null;
  longitude: number | null;
  location_updated_at: string | null;
  location_accuracy_meters: number | null;
};

type SegmentRow = {
  id: string;
  order_id: string;
  segment_index: number;
  status: string;
  starts_at: string;
  ends_at: string;
  mitra_earning: number | null;
  customer_price_share: number | null;
  offer_expires_at: string | null;
};

type OrderRow = {
  id: string;
  order_number: string | null;
  patient_name: string | null;
  patient_age: number | null;
  patient_condition: string | null;
  status: string;
  hospitals: { name: string | null; address: string | null; city: string | null; latitude: number | null; longitude: number | null } | { name: string | null; address: string | null; city: string | null; latitude: number | null; longitude: number | null }[] | null;
};

const ALASAN_TOLAK = [
  'Jadwal bentrok dengan tugas lain',
  'Sedang sakit atau berhalangan',
  'Lokasi rumah sakit terlalu jauh',
];

function firstJoin<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/** Jarak garis lurus km dari titik GPS mitra ke rumah sakit, atau null. */
function jarakKm(
  from: { latitude: number | null; longitude: number | null },
  to: { latitude: number | null; longitude: number | null } | null,
): number | null {
  if (from.latitude == null || from.longitude == null || !to || to.latitude == null || to.longitude == null) return null;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(to.latitude - from.latitude);
  const dLng = rad(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.latitude)) * Math.cos(rad(to.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function durasiJam(seg: SegmentRow): string {
  const ms = new Date(seg.ends_at).getTime() - new Date(seg.starts_at).getTime();
  if (!Number.isFinite(ms) || ms <= 0) return 'durasi belum tercatat';
  const jam = ms / 3_600_000;
  return `${jam.toLocaleString('id-ID', { maximumFractionDigits: 1 })} jam`;
}

async function openWebMitra(url: string) {
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert('Tautan belum bisa dibuka', `Buka manual di peramban: ${url}`);
  }
}

export default function MitraMobileScreen({ userId, onLogout }: Props) {
  const [mitra, setMitra] = useState<MitraRow | null>(null);
  const [segments, setSegments] = useState<SegmentRow[]>([]);
  const [orders, setOrders] = useState<Map<string, OrderRow>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingStatus, setSavingStatus] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [locationMsg, setLocationMsg] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [proofUri, setProofUri] = useState<string | null>(null);
  const [proofNote, setProofNote] = useState('');

  const loadAll = useCallback(async () => {
    const { data, error: mitraError } = await supabase
      .from('mitras')
      .select('id, is_available, is_verified, bank_name, bank_account_number, bank_account_name, balance, latitude, longitude, location_updated_at, location_accuracy_meters')
      .eq('user_id', userId)
      .maybeSingle();
    if (mitraError) {
      setError('Data mitra gagal dimuat. Periksa sinyal lalu coba lagi.');
      setLoading(false);
      return;
    }
    const row = (data as MitraRow | null) ?? null;
    setMitra(row);
    if (!row) {
      setLoading(false);
      return;
    }
    const segmentColumns =
      'id, order_id, segment_index, status, starts_at, ends_at, mitra_earning, customer_price_share, offer_expires_at';
    const [{ data: segmentData, error: segmentError }, { data: doneData, error: doneError }] = await Promise.all([
      supabase
        .from('order_segments')
        .select(segmentColumns)
        .eq('mitra_id', row.id)
        .in('status', ['ditawarkan', 'diterima', 'berangkat', 'tiba', 'berlangsung', 'serah_terima'])
        .order('starts_at', { ascending: true }),
      supabase
        .from('order_segments')
        .select(segmentColumns)
        .eq('mitra_id', row.id)
        .eq('status', 'selesai')
        .order('ends_at', { ascending: false })
        .limit(20),
    ]);
    if (segmentError || doneError) {
      setError('Daftar tugas gagal dimuat. Periksa sinyal lalu coba lagi.');
      setLoading(false);
      return;
    }
    const segs = [
      ...((segmentData as SegmentRow[] | null) ?? []),
      ...((doneData as SegmentRow[] | null) ?? []),
    ];
    setSegments(segs);
    const orderIds = [...new Set(segs.map((seg) => seg.order_id))];
    if (orderIds.length) {
      const { data: orderData, error: orderError } = await supabase
        .from('orders')
        .select('id, order_number, patient_name, patient_age, patient_condition, status, hospitals(name, address, city, latitude, longitude)')
        .in('id', orderIds);
      if (orderError) {
        setError('Detail tugas gagal dimuat. Periksa sinyal lalu coba lagi.');
        setLoading(false);
        return;
      }
      setOrders(new Map(((orderData as OrderRow[] | null) ?? []).map((order) => [order.id, order])));
    } else {
      setOrders(new Map());
    }
    setError(null);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!mitra?.id) return;
    const channel = supabase
      .channel(`mitra-segments-${mitra.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_segments', filter: `mitra_id=eq.${mitra.id}` }, () => {
        void loadAll();
      })
      .subscribe();
    const tick = setInterval(() => setNowTick(Date.now()), 1000);
    return () => {
      void supabase.removeChannel(channel);
      clearInterval(tick);
    };
  }, [mitra?.id, loadAll]);

  const refreshLocation = useCallback(async () => {
    const res = await captureAndSaveMitraLocation(userId);
    if (res.ok) {
      setLocationMsg('Titik lokasi tersimpan. Anda siap menerima tawaran otomatis.');
      await loadAll();
    } else {
      setLocationMsg(mitraLocationDenyText(res.reason));
    }
    return res.ok;
  }, [userId, loadAll]);

  useEffect(() => {
    if (!mitra?.is_available) return;
    const timer = setInterval(() => { void refreshLocation(); }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [mitra?.is_available, refreshLocation]);

  const setStatus = async (next: boolean) => {
    if (!mitra || savingStatus || next === Boolean(mitra.is_available)) return;
    if (next && !mitra.is_verified) {
      Alert.alert('Belum terverifikasi', 'Akun Anda belum terverifikasi. Selesaikan dokumen, lalu tunggu pemeriksaan admin.');
      return;
    }
    if (next && (!mitra.bank_name?.trim() || !mitra.bank_account_number?.trim() || !mitra.bank_account_name?.trim())) {
      Alert.alert('Lengkapi rekening dulu', 'Data rekening wajib lengkap sebelum status Tersedia diaktifkan.');
      return;
    }
    setSavingStatus(true);
    try {
      const { error: updateError } = await supabase.from('mitras').update({ is_available: next }).eq('id', mitra.id);
      if (updateError) throw updateError;
      setMitra((prev) => (prev ? { ...prev, is_available: next } : prev));
      if (next) await refreshLocation();
      else setLocationMsg('Anda tidak tersedia dan tidak menerima tawaran baru. Tugas yang sudah diterima tetap berjalan.');
    } catch {
      Alert.alert('Status belum berubah', 'Coba lagi beberapa saat.');
    } finally {
      setSavingStatus(false);
    }
  };

  // Foto bukti diambil dari kamera saat itu juga (bukan galeri) agar
  // foto lama tidak bisa dipakai ulang sebagai bukti langkah.
  const captureProof = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin Kamera Diperlukan', 'Foto bukti wajib diambil dengan kamera. Beri izin kamera untuk melanjutkan langkah ini.');
      return;
    }
    const picked = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (picked.canceled || !picked.assets?.[0]?.uri) return;
    setProofUri(picked.assets[0].uri);
  };

  const advanceStep = async (seg: SegmentRow) => {
    const order = orders.get(seg.order_id);
    const next = mitraNextStep(order?.status);
    if (!next || busyOrderId) return;
    if (next.photoRequired && !proofUri) {
      Alert.alert('Foto Bukti Wajib', 'Ambil foto dengan kamera terlebih dahulu, periksa pratinjaunya, lalu kirim.');
      return;
    }
    if (next.status === 'service_done' && !proofNote.trim()) {
      Alert.alert('Catatan Selesai Wajib', 'Tulis catatan kondisi pasien saat shift selesai, sama seperti di web.');
      return;
    }
    setBusyOrderId(seg.order_id);
    try {
      let photoPath: string | undefined;
      if (next.photoRequired && proofUri) {
        const ext = (proofUri.split('.').pop()?.split('?')[0] || 'jpg').toLowerCase();
        photoPath = `${userId}/${seg.order_id}-${next.status}-${Date.now()}.${ext}`;
        const bytes = await new File(proofUri).bytes();
        const { error: uploadError } = await supabase.storage
          .from('order_photos')
          .upload(photoPath, bytes, { contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`, upsert: false });
        if (uploadError) throw new Error(`Foto bukti gagal diunggah: ${uploadError.message}`);
      }
      const res = await advanceMitraStepViaServer(
        seg.order_id,
        next.status,
        photoPath,
        proofNote.trim() || undefined,
      );
      if (!res.success) {
        Alert.alert('Langkah belum bisa dilanjutkan', res.error);
        return;
      }
      setProofUri(null);
      setProofNote('');
      await loadAll();
    } catch (err) {
      Alert.alert('Langkah belum bisa dilanjutkan', err instanceof Error ? err.message : 'Terjadi kesalahan.');
    } finally {
      setBusyOrderId(null);
    }
  };

  const acceptOffer = async (seg: SegmentRow) => {
    setBusyOrderId(seg.order_id);
    try {
      const res = await acceptOfferViaServer(seg.order_id);
      if (!res.success) {
        Alert.alert('Tugas belum bisa diterima', res.error);
        return;
      }
      Alert.alert('Tugas diterima', 'Langkah berikutnya: Mulai Perjalanan. Serah terima dan absensi dilakukan di web mitra.');
      await loadAll();
    } finally {
      setBusyOrderId(null);
    }
  };

  // Terima tidak satu ketukan: konfirmasi berisi rincian hak dan
  // peringatan fitur web, agar keputusan diambil dengan info penuh.
  const confirmAcceptOffer = (seg: SegmentRow) => {
    const rincian = rincianHakSegmen(seg.customer_price_share, seg.mitra_earning);
    if (!rincian || busyOrderId) return;
    const order = orders.get(seg.order_id);
    const hospital = firstJoin(order?.hospitals ?? null);
    Alert.alert(
      'Terima Tugas Ini?',
      [
        `${hospital?.name ?? 'Rumah sakit belum tercatat'} · Shift ${seg.segment_index} (${durasiJam(seg)})`,
        `${formatTanggalJamWibMobile(seg.starts_at)} sampai ${formatTanggalJamWibMobile(seg.ends_at)}`,
        `Harga segmen ${formatRupiahMobile(rincian.hargaSegmen)}; hak Anda ${rincian.persenMitra}% = ${formatRupiahMobile(rincian.hakMitra)}; platform ${rincian.persenPlatform}% = ${formatRupiahMobile(rincian.bagianPlatform)}.`,
        'Hak masuk saldo sesudah shift selesai dan pesanan ditutup sesuai alur.',
        seg.segment_index > 1
          ? 'Ini segmen lanjutan: konfirmasi serah terima checklist dan absensi 6 jam dilakukan di web mitra, belum bisa dari aplikasi ini.'
          : 'Absensi 6 jam dan serah terima shift berikutnya dilakukan di web mitra, belum bisa dari aplikasi ini.',
      ].join('\n\n'),
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Buka Web Mitra', onPress: () => void openWebMitra(mitraWebOrderUrl(seg.order_id)) },
        { text: 'Ya, Terima Tugas', onPress: () => void acceptOffer(seg) },
      ],
    );
  };

  const rejectOffer = (seg: SegmentRow) => {
    Alert.alert(
      'Tolak Tawaran Ini?',
      'Segmen ditawarkan ke mitra berikutnya. Menolak tawaran tidak dikenai catatan pelanggaran. Pilih alasan penolakan.',
      [
        ...ALASAN_TOLAK.map((alasan) => ({
          text: alasan,
          onPress: async () => {
            setBusyOrderId(seg.order_id);
            try {
              const res = await rejectOfferViaServer(seg.order_id, alasan);
              if (!res.success) Alert.alert('Tawaran belum bisa ditolak', res.error);
              else await loadAll();
            } finally {
              setBusyOrderId(null);
            }
          },
        })),
        { text: 'Batal', style: 'cancel' as const },
      ],
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={theme.brand} />
        <Text style={styles.body}>Memuat data mitra</Text>
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Data mitra gagal dimuat</Text>
        <Text style={styles.body}>{error}</Text>
        <Button title="Coba Lagi" onPress={() => void loadAll()} style={styles.fullButton} />
      </View>
    );
  }

  if (!mitra) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>Profil mitra tidak ditemukan</Text>
        <Text style={styles.body}>Akun ini belum terhubung ke data mitra. Hubungi admin Penjaga Hati.</Text>
        <Button title="Keluar" onPress={() => void onLogout()} style={styles.fullButton} />
      </View>
    );
  }

  const available = Boolean(mitra.is_available);
  const now = new Date(nowTick);
  const offers = segments.filter((seg) => seg.status === 'ditawarkan');
  const running = segments.filter((seg) => ['berangkat', 'tiba', 'berlangsung', 'serah_terima'].includes(seg.status));
  const upcoming = segments.filter((seg) => seg.status === 'diterima');
  const focus = running[0] ?? upcoming[0] ?? null;
  const otherActive = [...running, ...upcoming].filter((seg) => seg.id !== focus?.id);
  const finished = segments.filter((seg) => seg.status === 'selesai');
  const blockedReason = !mitra.is_verified
    ? 'Akun Anda belum terverifikasi, jadi status Tersedia belum bisa diaktifkan.'
    : !mitra.bank_name?.trim() || !mitra.bank_account_number?.trim() || !mitra.bank_account_name?.trim()
      ? 'Data rekening belum lengkap, jadi status Tersedia belum bisa diaktifkan.'
      : null;

  const segmentText = (seg: SegmentRow) => {
    const order = orders.get(seg.order_id);
    const hospital = firstJoin(order?.hospitals ?? null);
    const rincian = rincianHakSegmen(seg.customer_price_share, seg.mitra_earning);
    const jarak = jarakKm(mitra, hospital);
    const alamat = [hospital?.address, hospital?.city].filter(Boolean).join(', ');
    return (
      <>
        <Text style={styles.cardTitle}>{hospital?.name ?? 'Rumah sakit belum tercatat'} · Shift {seg.segment_index}</Text>
        <Text style={styles.body}>
          Nomor pesanan {order?.order_number ?? seg.order_id.slice(0, 8).toUpperCase()} · {durasiJam(seg)}
          {jarak != null ? ` · jarak garis lurus ${jarak.toLocaleString('id-ID', { maximumFractionDigits: 1 })} km dari GPS terakhir Anda` : ' · jarak belum bisa dihitung'}
        </Text>
        {alamat ? <Text style={styles.body}>{alamat}</Text> : null}
        <Text style={styles.body}>
          {formatTanggalJamWibMobile(seg.starts_at)} sampai {formatTanggalJamWibMobile(seg.ends_at)}
        </Text>
        <Text style={styles.body}>
          Pasien {order?.patient_name ?? 'belum tercatat'}
          {order?.patient_age ? `, ${order.patient_age} tahun` : ''}
          {order?.patient_condition ? `. Kebutuhan: ${order.patient_condition}` : ''}
        </Text>
        {rincian ? (
          <>
            <Text style={styles.earning}>
              Hak Anda segmen ini: {formatRupiahMobile(rincian.hakMitra)} ({rincian.persenMitra}% dari harga segmen {formatRupiahMobile(rincian.hargaSegmen)})
            </Text>
            <Text style={styles.body}>
              Bagian platform {rincian.persenPlatform}% = {formatRupiahMobile(rincian.bagianPlatform)}. Hak masuk saldo sesudah shift selesai dan pesanan ditutup sesuai alur.
            </Text>
          </>
        ) : (
          <Text style={styles.warning}>
            Hak segmen ini belum tercatat di server, jadi nominalnya belum bisa ditampilkan.
          </Text>
        )}
      </>
    );
  };

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.eyebrow}>Portal Mitra</Text>
      <Text style={styles.title}>Beranda Mitra</Text>
      <Text style={styles.body}>{formatHariIniWibMobile(now)} (WIB)</Text>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Status Ketersediaan</Text>
        <Text style={styles.body}>
          {available
            ? 'Anda sedang tersedia dan dapat menerima tawaran tugas baru.'
            : 'Anda sedang tidak tersedia dan tidak menerima tawaran baru. Tugas yang sudah diterima tetap berjalan.'}
        </Text>
        <Text style={styles.body}>
          Selama status Tersedia, titik GPS Anda diperbarui berkala tiap 5 menit untuk penugasan tugas terdekat. Matikan status Tersedia untuk berhenti membagikan titik baru.
        </Text>
        <Text style={styles.body}>
          GPS: {formatUmurTitikMobile(mitra.location_updated_at, now)}
          {mitra.location_accuracy_meters != null ? `, akurasi sekitar ${Math.round(mitra.location_accuracy_meters)} meter` : ''}.
        </Text>
        {blockedReason && !available ? <Text style={styles.warning}>{blockedReason}</Text> : null}
        {locationMsg ? <Text style={styles.notice}>{locationMsg}</Text> : null}
        <Button
          title="Saya Tersedia"
          onPress={() => void setStatus(true)}
          disabled={savingStatus || available || Boolean(blockedReason)}
          style={styles.fullButton}
        />
        <Button
          title="Saya Tidak Tersedia"
          type="outline"
          onPress={() => void setStatus(false)}
          disabled={savingStatus || !available}
          style={styles.fullButton}
        />
        <Button title="Perbarui GPS" type="outline" onPress={() => void refreshLocation()} style={styles.fullButton} />
      </View>

      {/* Tugas aktif lebih dulu: aksi langkah tidak terkubur di bawah tawaran. */}
      <Text style={styles.sectionTitle}>{running.length ? 'Tugas Berjalan' : 'Tugas Berikutnya'}</Text>
      {focus ? (
        <View style={styles.card}>
          {segmentText(focus)}
          {(() => {
            const next = mitraNextStep(orders.get(focus.order_id)?.status);
            if (!next) {
              return <Text style={styles.body}>Menunggu konfirmasi selesai dari keluarga atau admin.</Text>;
            }
            return (
              <>
                <Text style={styles.body}>
                  {next.photoRequired
                    ? 'Langkah ini wajib disertai foto bukti dari kamera. Periksa pratinjau sebelum mengirim.'
                    : 'Tekan tombol saat Anda mulai berangkat ke rumah sakit.'}
                </Text>
                {next.photoRequired ? (
                  <>
                    {proofUri ? (
                      <Image source={{ uri: proofUri }} style={styles.proofPreview} resizeMode="cover" accessibilityLabel="Pratinjau foto bukti" />
                    ) : null}
                    <Button
                      title={proofUri ? 'Ambil Ulang Foto dengan Kamera' : 'Ambil Foto Bukti dengan Kamera'}
                      type="outline"
                      onPress={() => void captureProof()}
                      disabled={Boolean(busyOrderId)}
                      style={styles.fullButton}
                    />
                    <TextInput
                      style={styles.noteInput}
                      value={proofNote}
                      onChangeText={setProofNote}
                      multiline
                      placeholder={
                        next.status === 'service_done'
                          ? 'Catatan selesai wajib: kondisi pasien saat shift berakhir'
                          : 'Catatan langkah ini (opsional)'
                      }
                      placeholderTextColor={theme.muted}
                      accessibilityLabel="Catatan langkah tugas"
                    />
                  </>
                ) : null}
                <Button
                  title={busyOrderId === focus.order_id ? 'Memproses...' : next.label}
                  onPress={() => void advanceStep(focus)}
                  disabled={Boolean(busyOrderId) || (next.photoRequired && !proofUri)}
                  style={styles.fullButton}
                />
                <Button
                  title="Buka Detail Tugas di Web Mitra"
                  type="outline"
                  onPress={() => void openWebMitra(mitraWebOrderUrl(focus.order_id))}
                  style={styles.fullButton}
                />
              </>
            );
          })()}
        </View>
      ) : (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Belum ada tugas berjalan atau berikutnya</Text>
          <Text style={styles.body}>Tugas yang Anda terima tampil di sini.</Text>
        </View>
      )}

      {otherActive.length ? (
        <>
          <Text style={styles.sectionTitle}>Tugas Aktif dan Mendatang Lainnya</Text>
          {otherActive.map((seg) => (
            <View key={seg.id} style={styles.card}>
              {segmentText(seg)}
              <Button
                title="Buka Detail Tugas di Web Mitra"
                type="outline"
                onPress={() => void openWebMitra(mitraWebOrderUrl(seg.order_id))}
                style={styles.fullButton}
              />
            </View>
          ))}
        </>
      ) : null}

      <Text style={styles.sectionTitle}>Tawaran Masuk</Text>
      {offers.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Belum ada tawaran</Text>
          <Text style={styles.body}>Belum ada tawaran. Pastikan status Anda Tersedia dan jadwal Anda terisi di web mitra.</Text>
          <Button
            title="Periksa Jadwal di Web Mitra"
            type="outline"
            onPress={() => void openWebMitra(MITRA_WEB_URLS.jadwal)}
            style={styles.fullButton}
          />
        </View>
      ) : (
        offers.map((seg) => {
          const rincian = rincianHakSegmen(seg.customer_price_share, seg.mitra_earning);
          const expired = seg.offer_expires_at != null && new Date(seg.offer_expires_at).getTime() <= nowTick;
          return (
            <View key={seg.id} style={styles.offerCard}>
              {segmentText(seg)}
              <Text style={styles.countdown}>{formatSisaTawaranMobile(seg.offer_expires_at, now)}</Text>
              <Text style={styles.body}>
                Menolak tawaran tidak dikenai catatan pelanggaran.
                {seg.segment_index > 1
                  ? ' Ini segmen lanjutan: serah terima checklist dilakukan di web mitra.'
                  : ' Absensi 6 jam dan serah terima dilakukan di web mitra.'}
              </Text>
              {!rincian ? (
                <Text style={styles.warning}>
                  Terima dinonaktifkan sampai hak segmen tercatat dan tampil. Hubungi admin bila ini berlanjut.
                </Text>
              ) : null}
              <Button
                title={busyOrderId === seg.order_id ? 'Memproses...' : 'Terima Tugas'}
                onPress={() => confirmAcceptOffer(seg)}
                disabled={Boolean(busyOrderId) || !rincian || expired}
                style={styles.fullButton}
              />
              <TouchableOpacity
                style={styles.dangerButton}
                onPress={() => rejectOffer(seg)}
                disabled={Boolean(busyOrderId) || expired}
                accessibilityRole="button"
              >
                <Text style={styles.dangerButtonText}>Tolak</Text>
              </TouchableOpacity>
            </View>
          );
        })
      )}

      <Text style={styles.sectionTitle}>Riwayat Shift Selesai</Text>
      {finished.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.body}>Belum ada shift selesai yang tercatat.</Text>
        </View>
      ) : (
        finished.map((seg) => (
          <View key={seg.id} style={styles.card}>
            {segmentText(seg)}
          </View>
        ))
      )}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Pendapatan dan Saldo</Text>
        <Text style={styles.body}>
          Hak Anda 85% dari harga tiap segmen, platform 15% (rincian persis per segmen tampil di kartu tugas dari snapshot server). Hak masuk saldo sesudah shift selesai dan pesanan ditutup sesuai alur.
        </Text>
        <Text style={styles.body}>Saldo bisa ditarik, dari ledger saldo mitra</Text>
        <Text style={styles.balance}>{formatRupiahMobile(mitra.balance)}</Text>
        <Text style={styles.body}>Minimum penarikan Rp100.000. Penarikan diajukan lewat Pendapatan di web mitra.</Text>
        <Button
          title="Buka Pendapatan dan Tarik Saldo di Web"
          type="outline"
          onPress={() => void openWebMitra(MITRA_WEB_URLS.pendapatan)}
          style={styles.fullButton}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Fitur yang Belum Ada di Aplikasi Ini</Text>
        <Text style={styles.body}>
          Konfirmasi serah terima checklist, absensi berkala 6 jam, jadwal ketersediaan, dokumen dan profil, serta penarikan saldo saat ini hanya bisa dilakukan di web mitra. Buka dari tombol berikut dan login dengan akun yang sama.
        </Text>
        <Button title="Tugas, Serah Terima, dan Absensi di Web" type="outline" onPress={() => void openWebMitra(MITRA_WEB_URLS.pesanan)} style={styles.fullButton} />
        <Button title="Jadwal Saya di Web" type="outline" onPress={() => void openWebMitra(MITRA_WEB_URLS.jadwal)} style={styles.fullButton} />
        <Button title="Dokumen dan Profil di Web" type="outline" onPress={() => void openWebMitra(MITRA_WEB_URLS.profil)} style={styles.fullButton} />
        <Button title="Riwayat Lengkap di Web" type="outline" onPress={() => void openWebMitra(MITRA_WEB_URLS.riwayat)} style={styles.fullButton} />
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={() => void onLogout()} accessibilityRole="button">
        <Text style={styles.logoutText}>Keluar</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: theme.page, gap: 12 },
  container: { flexGrow: 1, padding: 16, paddingBottom: 40, backgroundColor: theme.page },
  eyebrow: { fontSize: 13, fontWeight: '800', color: theme.brandStrong, letterSpacing: 0.8, textTransform: 'uppercase' },
  title: { fontSize: theme.fontTitle, lineHeight: 34, fontWeight: '800', color: theme.ink, letterSpacing: -0.6, marginTop: 4 },
  sectionTitle: { fontSize: theme.fontSection, lineHeight: 26, fontWeight: '800', color: theme.ink, marginTop: 16, marginBottom: 10 },
  body: { fontSize: theme.fontBase, lineHeight: 24, color: theme.muted, marginTop: 4 },
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radiusCard,
    padding: 18,
    marginBottom: 12,
  },
  // Kartu tawaran besar: satu keputusan, jam dan hak terbaca dulu.
  offerCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radiusHero,
    padding: 20,
    borderWidth: 1.5,
    borderColor: theme.brand,
    marginBottom: 12,
  },
  cardTitle: { fontSize: 18, lineHeight: 24, fontWeight: '800', color: theme.ink },
  earning: { fontSize: 18, lineHeight: 25, fontWeight: '800', color: theme.brandDeep, marginTop: 10 },
  countdown: { fontSize: 15, fontWeight: '800', color: theme.warning, backgroundColor: theme.warningSoft, borderRadius: theme.radiusPill, paddingHorizontal: 12, paddingVertical: 7, marginTop: 12, alignSelf: 'flex-start', overflow: 'hidden' },
  warning: { fontSize: theme.fontBase, lineHeight: 24, color: theme.warning, marginTop: 8 },
  notice: { fontSize: theme.fontBase, lineHeight: 24, color: theme.brandStrong, marginTop: 8 },
  balance: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: theme.brandDeep, marginTop: 4 },
  fullButton: { width: '100%', marginTop: 12, minHeight: theme.buttonPrimaryHeight },
  dangerButton: {
    minHeight: theme.buttonPrimaryHeight,
    borderRadius: theme.radiusPill,
    borderWidth: 1.5,
    borderColor: theme.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingHorizontal: 18,
    backgroundColor: theme.surface,
  },
  dangerButtonText: { fontSize: theme.fontBase, fontWeight: '800', color: theme.danger },
  proofPreview: { width: '100%', height: 220, borderRadius: theme.radiusControl, marginTop: 12 },
  noteInput: {
    minHeight: 72,
    borderWidth: 1.5,
    borderColor: theme.line,
    borderRadius: theme.radiusControl,
    padding: 14,
    marginTop: 12,
    fontSize: theme.fontBase,
    lineHeight: 24,
    color: theme.ink,
    backgroundColor: theme.surface,
    textAlignVertical: 'top',
  },
  logoutButton: { minHeight: theme.buttonPrimaryHeight, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  logoutText: { fontSize: theme.fontBase, fontWeight: '700', color: theme.muted },
});
