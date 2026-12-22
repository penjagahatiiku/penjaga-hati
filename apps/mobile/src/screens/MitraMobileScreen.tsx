/**
 * Layar mitra mobile nyata (#18). Menggantikan mockup MitraHomeScreen yang
 * tidak terpakai: status Aktif menulis is_available ke DB, GPS foreground
 * disimpan saat Aktif + tiap 5 menit selama layar tampil, tawaran adalah
 * order waiting_mitra yang ditugaskan ke mitra ini (auto/manual).
 *
 * Terima order memakai CAS update langsung (status accepted hanya bila
 * masih waiting_mitra dan mitra_id cocok). RPC accept_order_transaction
 * sengaja hanya service_role; tidak ada grant authenticated baru di sini.
 * Tolak order tidak dibuat di layar ini: penolakan berjalan di alur
 * pesanan mitra yang sudah ada (web) agar tidak ada dua jalur tolak.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../utils/supabase';
import { captureAndSaveMitraLocation, mitraLocationDenyText } from '../utils/mitraLocation';
import { colors } from '../theme/colors';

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
  location_updated_at: string | null;
};

type OfferRow = {
  id: string;
  order_number: string | null;
  patient_name: string | null;
  start_datetime: string | null;
  created_at: string | null;
  hospitals: { name: string | null } | { name: string | null }[] | null;
  service_packages: { name: string | null } | { name: string | null }[] | null;
};

function firstJoin<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default function MitraMobileScreen({ userId, onLogout }: Props) {
  const [mitra, setMitra] = useState<MitraRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingOnline, setSavingOnline] = useState(false);
  const [offers, setOffers] = useState<OfferRow[]>([]);
  const [timeoutMinutes, setTimeoutMinutes] = useState(30);
  const [locationMsg, setLocationMsg] = useState<string | null>(null);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [nowTick, setNowTick] = useState(() => Date.now());

  const loadMitra = useCallback(async () => {
    const { data } = await supabase
      .from('mitras')
      .select('id, is_available, is_verified, bank_name, bank_account_number, bank_account_name, location_updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    setMitra((data as MitraRow | null) ?? null);
    return (data as MitraRow | null) ?? null;
  }, [userId]);

  const loadOffers = useCallback(async (mitraId: string) => {
    const { data } = await supabase
      .from('orders')
      .select('id, order_number, patient_name, start_datetime, created_at, hospitals(name), service_packages(name)')
      .eq('mitra_id', mitraId)
      .eq('status', 'waiting_mitra')
      .order('created_at', { ascending: true });
    setOffers((data as OfferRow[] | null) ?? []);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const row = await loadMitra();
      if (!alive) return;
      if (row) await loadOffers(row.id);
      const { data: setting } = await supabase
        .from('system_settings')
        .select('setting_value')
        .eq('setting_key', 'order_acceptance_timeout_minutes')
        .maybeSingle();
      const parsed = setting?.setting_value ? parseInt(setting.setting_value, 10) : NaN;
      if (Number.isFinite(parsed) && parsed > 0) setTimeoutMinutes(parsed);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [loadMitra, loadOffers]);

  // Realtime tawaran + detak mundur
  useEffect(() => {
    if (!mitra?.id) return;
    const channel = supabase
      .channel(`mitra-offers-${mitra.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `mitra_id=eq.${mitra.id}` }, () => {
        loadOffers(mitra.id);
      })
      .subscribe();
    const tick = setInterval(() => setNowTick(Date.now()), 30000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(tick);
    };
  }, [mitra?.id, loadOffers]);

  const refreshLocation = useCallback(async () => {
    const res = await captureAndSaveMitraLocation(userId);
    if (res.ok) {
      setLocationMsg('Titik lokasi tersimpan. Anda siap menerima tawaran otomatis.');
      loadMitra();
    } else {
      setLocationMsg(mitraLocationDenyText(res.reason));
    }
    return res.ok;
  }, [userId, loadMitra]);

  // Segarkan titik tiap 5 menit selama layar mitra terbuka dan Aktif.
  useEffect(() => {
    if (!mitra?.is_available) return;
    const timer = setInterval(() => { void refreshLocation(); }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [mitra?.is_available, refreshLocation]);

  const handleToggleOnline = async (next: boolean) => {
    if (!mitra || savingOnline) return;
    if (next) {
      if (!mitra.is_verified) {
        Alert.alert('Belum terverifikasi', 'Akun Anda belum diverifikasi admin. Koordinasi dengan admin terlebih dahulu.');
        return;
      }
      if (!mitra.bank_name?.trim() || !mitra.bank_account_number?.trim() || !mitra.bank_account_name?.trim()) {
        Alert.alert('Lengkapi rekening dulu', 'Anda wajib melengkapi data rekening bank sebelum mengaktifkan status mitra.');
        return;
      }
    }
    setSavingOnline(true);
    try {
      const { error } = await supabase.from('mitras').update({ is_available: next }).eq('id', mitra.id);
      if (error) throw error;
      setMitra((prev) => (prev ? { ...prev, is_available: next } : prev));
      if (next) {
        // Gagal GPS tidak membatalkan Aktif (parity web #15).
        await refreshLocation();
      } else {
        setLocationMsg('Status nonaktif. Anda tidak akan menerima tawaran baru.');
      }
    } catch {
      Alert.alert('Gagal mengubah status', 'Coba lagi beberapa saat.');
    } finally {
      setSavingOnline(false);
    }
  };

  const handleAccept = async (order: OfferRow) => {
    if (!mitra) return;
    setAcceptingId(order.id);
    try {
      const { data, error } = await supabase
        .from('orders')
        .update({ status: 'accepted' })
        .eq('id', order.id)
        .eq('mitra_id', mitra.id)
        .eq('status', 'waiting_mitra')
        .select('id');
      if (error) throw error;
      if (!data?.length) {
        Alert.alert('Status berubah', 'Pesanan ini sudah tidak menunggu Anda. Muat ulang layar.');
        await loadOffers(mitra.id);
        return;
      }
      await loadOffers(mitra.id);
    } catch {
      Alert.alert('Gagal menerima', 'Coba lagi beberapa saat.');
    } finally {
      setAcceptingId(null);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Memuat data mitra…</Text>
      </View>
    );
  }

  if (!mitra) {
    return (
      <View style={styles.center}>
        <Ionicons name="person-outline" size={44} color={colors.primary} />
        <Text style={styles.title}>Profil mitra tidak ditemukan</Text>
        <Text style={styles.subtitle}>Akun ini belum terhubung ke data mitra. Hubungi admin.</Text>
        <TouchableOpacity style={styles.primaryButton} onPress={() => void onLogout()}>
          <Text style={styles.primaryButtonText}>Keluar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isOnline = Boolean(mitra.is_available);

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Text style={styles.eyebrow}>Mode Mitra</Text>
      <Text style={styles.title}>Siap bertugas?</Text>
      <Text style={styles.subtitle}>
        {isOnline
          ? 'Anda aktif dan dapat menerima tawaran otomatis maupun pilihan manual pelanggan.'
          : 'Anda nonaktif dan tidak menerima tawaran baru.'}
      </Text>

      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.cardTitle}>{isOnline ? 'Status: Online' : 'Status: Offline'}</Text>
            <Text style={styles.cardText}>
              {mitra.location_updated_at
                ? `Titik terakhir ${new Date(mitra.location_updated_at).toLocaleString('id-ID')}`
                : 'Belum ada titik GPS tersimpan.'}
            </Text>
            {locationMsg ? <Text style={styles.locationMsg}>{locationMsg}</Text> : null}
          </View>
          <Switch
            value={isOnline}
            onValueChange={(v) => void handleToggleOnline(v)}
            disabled={savingOnline}
            trackColor={{ false: '#CBD5E1', true: '#A7F3D0' }}
            thumbColor={isOnline ? colors.primary : '#64748B'}
          />
        </View>
        <TouchableOpacity style={styles.gpsButton} onPress={() => void refreshLocation()}>
          <Ionicons name="locate-outline" size={18} color={colors.primaryDark} />
          <Text style={styles.gpsButtonText}>Aktifkan / Perbarui GPS</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>Tawaran untuk Anda ({offers.length})</Text>
      {offers.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.cardText}>
            {isOnline ? 'Belum ada tawaran. Jaga GPS tetap segar agar masuk kandidat otomatis.' : 'Aktifkan status online untuk menerima tawaran.'}
          </Text>
        </View>
      ) : (
        offers.map((order) => {
          const hospital = firstJoin(order.hospitals);
          const pkg = firstJoin(order.service_packages);
          const createdMs = order.created_at ? new Date(order.created_at).getTime() : nowTick;
          const remaining = Math.max(0, timeoutMinutes * 60 * 1000 - (nowTick - createdMs));
          const remainingMin = Math.ceil(remaining / 60000);
          const busy = acceptingId === order.id;
          return (
            <View key={order.id} style={styles.card}>
              <Text style={styles.offerNumber}>{order.order_number ?? 'Pesanan baru'}</Text>
              <Text style={styles.cardText}>
                {pkg?.name ?? 'Paket layanan'} • {hospital?.name ?? 'Rumah sakit'} • Pasien {order.patient_name ?? '-'}
              </Text>
              {order.start_datetime ? (
                <Text style={styles.cardText}>Mulai: {new Date(order.start_datetime).toLocaleString('id-ID')}</Text>
              ) : null}
              <Text style={remaining <= 0 ? styles.deadlineOver : styles.deadline}>
                {remaining <= 0 ? 'Batas penerimaan sudah lewat, menunggu pelepasan sistem.' : `Sisa waktu terima: ±${remainingMin} menit`}
              </Text>
              <TouchableOpacity
                style={[styles.primaryButton, (busy || remaining <= 0) && styles.disabled]}
                disabled={busy || remaining <= 0}
                onPress={() => void handleAccept(order)}
              >
                <Text style={styles.primaryButtonText}>{busy ? 'Memproses…' : 'Terima Pesanan'}</Text>
              </TouchableOpacity>
            </View>
          );
        })
      )}

      <TouchableOpacity style={styles.logoutButton} onPress={() => void onLogout()}>
        <Text style={styles.logoutText}>Keluar</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: colors.background },
  loadingText: { marginTop: 12, color: colors.textLight, fontSize: 14 },
  container: { flexGrow: 1, padding: 22, paddingBottom: 40, backgroundColor: colors.background },
  eyebrow: { fontSize: 11, fontWeight: '900', letterSpacing: 2, color: colors.primary },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '900', color: colors.textDark, marginTop: 8 },
  subtitle: { fontSize: 14, lineHeight: 21, color: colors.textLight, marginTop: 8, marginBottom: 20 },
  card: { backgroundColor: colors.white, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 17, fontWeight: '800', color: colors.textDark },
  cardText: { fontSize: 13, lineHeight: 19, color: colors.textLight, marginTop: 4 },
  locationMsg: { fontSize: 12, lineHeight: 18, color: colors.primaryDark, marginTop: 8, fontWeight: '700' },
  gpsButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: colors.border, marginTop: 14, backgroundColor: colors.gray100 },
  gpsButtonText: { fontSize: 13, fontWeight: '800', color: colors.primaryDark },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: colors.textDark, marginTop: 10, marginBottom: 12 },
  offerNumber: { fontSize: 17, fontWeight: '900', color: colors.textDark },
  deadline: { fontSize: 13, fontWeight: '800', color: colors.primaryDark, marginTop: 8 },
  deadlineOver: { fontSize: 13, fontWeight: '800', color: colors.error, marginTop: 8 },
  primaryButton: { minHeight: 48, borderRadius: 12, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 14, paddingHorizontal: 18 },
  primaryButtonText: { color: colors.white, fontSize: 14, fontWeight: '800' },
  disabled: { opacity: 0.55 },
  logoutButton: { alignItems: 'center', paddingVertical: 16 },
  logoutText: { fontSize: 13, fontWeight: '700', color: colors.textLight },
});
