/**
 * Layar mitra mobile (PR-30, Bagian 6.3). Urutan dan label sama
 * dengan beranda mitra web: tanggal WIB, status Saya Tersedia atau
 * Saya Tidak Tersedia, GPS dan umur titik, tawaran masuk dengan
 * hitung mundur dan hak segmen, tugas berikutnya, saldo ledger.
 * Terima dan tolak lewat server web agar segmen, timeline, dan
 * strike adil sama persis dengan web. Target sentuh minimum 44px,
 * tombol utama 48px, warna dari token theme.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
} from '../utils/mitraDisplay';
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
  offer_expires_at: string | null;
};

type OrderRow = {
  id: string;
  order_number: string | null;
  patient_name: string | null;
  patient_age: number | null;
  patient_condition: string | null;
  status: string;
  hospitals: { name: string | null } | { name: string | null }[] | null;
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

  const loadAll = useCallback(async () => {
    const { data, error: mitraError } = await supabase
      .from('mitras')
      .select('id, is_available, is_verified, bank_name, bank_account_number, bank_account_name, balance, location_updated_at, location_accuracy_meters')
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
    const { data: segmentData } = await supabase
      .from('order_segments')
      .select('id, order_id, segment_index, status, starts_at, ends_at, mitra_earning, offer_expires_at')
      .eq('mitra_id', row.id)
      .in('status', ['ditawarkan', 'diterima', 'berangkat', 'tiba', 'berlangsung', 'serah_terima'])
      .order('starts_at', { ascending: true });
    const segs = (segmentData as SegmentRow[] | null) ?? [];
    setSegments(segs);
    const orderIds = [...new Set(segs.map((seg) => seg.order_id))];
    if (orderIds.length) {
      const { data: orderData } = await supabase
        .from('orders')
        .select('id, order_number, patient_name, patient_age, patient_condition, status, hospitals(name)')
        .in('id', orderIds);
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

  const advanceStep = async (seg: SegmentRow) => {
    const order = orders.get(seg.order_id);
    const next = mitraNextStep(order?.status);
    if (!next || busyOrderId) return;
    setBusyOrderId(seg.order_id);
    try {
      let photoPath: string | undefined;
      if (next.photoRequired) {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Izin Diperlukan', 'Foto bukti wajib untuk langkah ini. Beri izin akses galeri.');
          return;
        }
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
        if (picked.canceled || !picked.assets?.[0]?.uri) return;
        const uri = picked.assets[0].uri;
        const ext = (uri.split('.').pop()?.split('?')[0] || 'jpg').toLowerCase();
        photoPath = `${userId}/${seg.order_id}-${next.status}-${Date.now()}.${ext}`;
        const bytes = await new File(uri).bytes();
        const { error: uploadError } = await supabase.storage
          .from('order_photos')
          .upload(photoPath, bytes, { contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`, upsert: false });
        if (uploadError) throw new Error(`Foto bukti gagal diunggah: ${uploadError.message}`);
      }
      const res = await advanceMitraStepViaServer(seg.order_id, next.status, photoPath);
      if (!res.success) {
        Alert.alert('Langkah belum bisa dilanjutkan', res.error);
        return;
      }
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
      Alert.alert('Tugas diterima', 'Status berubah menjadi Mitra Menerima. Langkah berikutnya: Mulai Perjalanan.');
      await loadAll();
    } finally {
      setBusyOrderId(null);
    }
  };

  const rejectOffer = (seg: SegmentRow) => {
    Alert.alert(
      'Tolak Tawaran Ini?',
      'Segmen ditawarkan ke mitra berikutnya. Menolak tawaran tidak dikenai strike. Pilih alasan penolakan.',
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
  const blockedReason = !mitra.is_verified
    ? 'Akun Anda belum terverifikasi, jadi status Tersedia belum bisa diaktifkan.'
    : !mitra.bank_name?.trim() || !mitra.bank_account_number?.trim() || !mitra.bank_account_name?.trim()
      ? 'Data rekening belum lengkap, jadi status Tersedia belum bisa diaktifkan.'
      : null;

  const segmentText = (seg: SegmentRow) => {
    const order = orders.get(seg.order_id);
    const hospital = firstJoin(order?.hospitals ?? null);
    return (
      <>
        <Text style={styles.cardTitle}>{hospital?.name ?? 'Rumah sakit belum tercatat'} · Shift {seg.segment_index}</Text>
        <Text style={styles.body}>
          {formatTanggalJamWibMobile(seg.starts_at)} sampai {formatTanggalJamWibMobile(seg.ends_at)}
        </Text>
        <Text style={styles.body}>
          Pasien {order?.patient_name ?? 'belum tercatat'}
          {order?.patient_age ? `, ${order.patient_age} tahun` : ''}
          {order?.patient_condition ? `. Kebutuhan: ${order.patient_condition}` : ''}
        </Text>
        <Text style={styles.earning}>Hak Anda segmen ini: {formatRupiahMobile(seg.mitra_earning)}</Text>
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

      <Text style={styles.sectionTitle}>Tawaran Masuk</Text>
      {offers.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Belum ada tawaran</Text>
          <Text style={styles.body}>Belum ada tawaran. Pastikan status Anda Tersedia dan jadwal Anda terisi.</Text>
        </View>
      ) : (
        offers.map((seg) => (
          <View key={seg.id} style={styles.card}>
            {segmentText(seg)}
            <Text style={styles.countdown}>{formatSisaTawaranMobile(seg.offer_expires_at, now)}</Text>
            <Text style={styles.body}>Menolak tawaran tidak dikenai strike.</Text>
            <Button
              title={busyOrderId === seg.order_id ? 'Memproses...' : 'Terima Tugas'}
              onPress={() => void acceptOffer(seg)}
              disabled={busyOrderId === seg.order_id}
              style={styles.fullButton}
            />
            <TouchableOpacity
              style={styles.dangerButton}
              onPress={() => rejectOffer(seg)}
              disabled={busyOrderId === seg.order_id}
              accessibilityRole="button"
            >
              <Text style={styles.dangerButtonText}>Tolak</Text>
            </TouchableOpacity>
          </View>
        ))
      )}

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
                  {next.photoRequired ? 'Langkah ini wajib disertai foto bukti.' : 'Tekan tombol saat Anda mulai berangkat ke rumah sakit.'}
                </Text>
                <Button
                  title={busyOrderId === focus.order_id ? 'Memproses...' : next.label}
                  onPress={() => void advanceStep(focus)}
                  disabled={busyOrderId === focus.order_id}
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

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Pendapatan dan Saldo</Text>
        <Text style={styles.body}>Saldo bisa ditarik, dari ledger saldo mitra</Text>
        <Text style={styles.balance}>{formatRupiahMobile(mitra.balance)}</Text>
        <Text style={styles.body}>Minimum penarikan Rp100.000 lewat Pendapatan di web mitra.</Text>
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
  eyebrow: { fontSize: 13, fontWeight: '700', color: theme.brandStrong },
  title: { fontSize: theme.fontTitle, lineHeight: 30, fontWeight: '700', color: theme.ink, marginTop: 4 },
  sectionTitle: { fontSize: theme.fontSection, fontWeight: '700', color: theme.ink, marginTop: 8, marginBottom: 8 },
  body: { fontSize: theme.fontBase, lineHeight: 24, color: theme.muted, marginTop: 4 },
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radiusCard,
    padding: 16,
    borderWidth: 1,
    borderColor: theme.line,
    marginBottom: 12,
  },
  cardTitle: { fontSize: theme.fontBase, fontWeight: '700', color: theme.ink },
  earning: { fontSize: theme.fontBase, fontWeight: '700', color: theme.brandStrong, marginTop: 6 },
  countdown: { fontSize: theme.fontBase, fontWeight: '700', color: theme.warning, marginTop: 8 },
  warning: { fontSize: theme.fontBase, lineHeight: 24, color: theme.warning, marginTop: 8 },
  notice: { fontSize: theme.fontBase, lineHeight: 24, color: theme.brandStrong, marginTop: 8 },
  balance: { fontSize: 28, fontWeight: '700', color: theme.brandStrong, marginTop: 4 },
  fullButton: { width: '100%', marginTop: 12, minHeight: theme.buttonPrimaryHeight },
  dangerButton: {
    minHeight: theme.touchMin,
    borderRadius: theme.radiusControl,
    borderWidth: 1,
    borderColor: theme.danger,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    paddingHorizontal: 18,
    backgroundColor: theme.surface,
  },
  dangerButtonText: { fontSize: theme.fontBase, fontWeight: '600', color: theme.danger },
  logoutButton: { minHeight: theme.touchMin, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  logoutText: { fontSize: theme.fontBase, fontWeight: '600', color: theme.muted },
});
