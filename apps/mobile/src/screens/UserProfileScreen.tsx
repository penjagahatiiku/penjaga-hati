import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, Alert, ActivityIndicator, Modal, TextInput, KeyboardAvoidingView, Platform, Image, RefreshControl, Linking, Switch } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { colors } from '../theme/colors';
import Button from '../components/Button';
import FullScreenSheet from '../components/FullScreenSheet';
import { supabase } from '../utils/supabase';
import { orderStatusLabel } from '@penjaga-hati/utils';
import { LEGAL_NAME, officialWhatsAppUrl } from '../config/official';

interface UserProfileScreenProps {
  userId: string;
  onLogout: () => void;
}

// Label & warna status pesanan (samakan dengan status di web)
const STATUS_META: Record<string, { color: string; bg: string }> = {
  pending_payment: { color: '#B45309', bg: '#FEF3C7' },
  waiting_mitra: { color: '#B45309', bg: '#FEF3C7' },
  accepted: { color: '#1D4ED8', bg: '#DBEAFE' },
  in_transit: { color: '#1D4ED8', bg: '#DBEAFE' },
  arrived: { color: '#1D4ED8', bg: '#DBEAFE' },
  in_progress: { color: '#086257', bg: '#ECFDF5' },
  service_done: { color: '#086257', bg: '#ECFDF5' },
  completed: { color: '#086257', bg: '#ECFDF5' },
  cancelled: { color: '#EF4444', bg: '#FEE2E2' },
  rejected: { color: '#EF4444', bg: '#FEE2E2' },
};

const TERMS_TEXT = `1. Ketentuan Umum
Penjaga Hati (PT Penjaga Hati Indonesia) adalah platform yang menghubungkan keluarga pasien dengan mitra pendamping terverifikasi. Dengan menggunakan aplikasi ini, Anda menyetujui seluruh ketentuan berikut.

2. Layanan Pendampingan
Mitra pendamping bertugas menemani dan membantu pasien selama proses berobat (administrasi, antar-jemput area rumah sakit, dan pendampingan non-medis). Mitra BUKAN tenaga medis dan tidak melakukan tindakan medis apa pun.

3. Pemesanan & Pembayaran
Pesanan dianggap sah setelah bukti pembayaran diverifikasi oleh tim kami. Harga mengikuti paket layanan yang dipilih pada saat pemesanan.

4. Pembatalan & Pengembalian Dana
Pembatalan sebelum layanan berjalan berhak atas pengembalian dana penuh (100%). Pembatalan setelah mitra menuju lokasi dapat dikenakan biaya operasional.

5. Kewajiban Pengguna
Anda wajib memberikan informasi pasien yang benar dan memperlakukan mitra dengan hormat. Segala bentuk pelecehan akan mengakibatkan pemblokiran akun.

6. Batasan Tanggung Jawab
Penjaga Hati tidak bertanggung jawab atas keputusan medis yang diambil oleh pihak rumah sakit maupun keluarga pasien.

7. Perubahan Ketentuan
Kami dapat memperbarui ketentuan ini kapan saja. Perubahan penting akan diinformasikan melalui aplikasi.`;

const PRIVACY_TEXT = `1. Data yang Kami Kumpulkan
Kami mengumpulkan nama, email, nomor telepon, foto profil, serta data pasien yang Anda masukkan saat membuat pesanan. Selama layanan berjalan, aplikasi juga memproses titik lokasi GPS mitra (untuk penugasan dan bukti kehadiran), foto bukti langkah layanan dan absensi, bukti transfer pembayaran, serta isi chat dalam aplikasi antara keluarga dan mitra.

2. Penggunaan Data
Data digunakan untuk memproses pesanan, menghubungkan Anda dengan mitra pendamping, verifikasi pembayaran, dan peningkatan kualitas layanan.

3. Data Pasien
Informasi kondisi pasien hanya dibagikan kepada mitra yang ditugaskan pada pesanan Anda dan tim operasional terkait.

4. Keamanan Data
Data disimpan pada infrastruktur terenkripsi dengan kontrol akses berlapis. Kata sandi tidak pernah disimpan dalam bentuk teks biasa.

5. Berbagi dengan Pihak Ketiga
Kami tidak menjual data Anda. Data diproses oleh penyedia infrastruktur yang kami pakai untuk menjalankan layanan (basis data dan penyimpanan berkas, hosting web, serta layanan notifikasi perangkat). Nama lokasi dari titik GPS dapat diterjemahkan lewat layanan peta pihak ketiga. Data juga dibagikan bila diwajibkan oleh hukum.

6. Hak Anda
Anda dapat mengubah data profil kapan saja, atau meminta penghapusan akun dengan menghubungi tim bantuan kami.

7. Kontak
Pertanyaan seputar privasi dapat diajukan melalui menu Pusat Bantuan di aplikasi.`;

// Baris menu profil (module scope agar tidak re-create tiap render)
function MenuRow({
  icon,
  tint,
  label,
  desc,
  trailing,
  onPress,
  last,
}: {
  icon: any;
  tint: string;
  label: string;
  desc?: string;
  trailing?: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <TouchableOpacity style={[styles.menuItem, last && { borderBottomWidth: 0 }]} onPress={onPress} activeOpacity={0.7}>
      <View style={[styles.menuIcon, { backgroundColor: tint + '1A' }]}>
        <Ionicons name={icon} size={19} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuText}>{label}</Text>
        {!!desc && <Text style={styles.menuDesc}>{desc}</Text>}
      </View>
      {trailing ? <Text style={styles.menuVersion}>{trailing}</Text> : <Ionicons name="chevron-forward" size={16} color={colors.textLight} />}
    </TouchableOpacity>
  );
}

export default function UserProfileScreen({ userId, onLogout }: UserProfileScreenProps) {
  const [historyOrders, setHistoryOrders] = useState<any[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [profileName, setProfileName] = useState('Pengguna Penjaga Hati');
  const [profileEmail, setProfileEmail] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [favorites, setFavorites] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const [editVisible, setEditVisible] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Ganti kata sandi
  const [pwVisible, setPwVisible] = useState(false);
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // Preferensi notifikasi
  const [notifVisible, setNotifVisible] = useState(false);
  const [savingNotif, setSavingNotif] = useState(false);

  // Sheet informasi (detail akun, tentang aplikasi, dokumen legal)
  const [detailVisible, setDetailVisible] = useState(false);
  const [aboutVisible, setAboutVisible] = useState(false);
  const [legalVisible, setLegalVisible] = useState<'terms' | 'privacy' | null>(null);
  const [prefs, setPrefs] = useState({
    notifications_order_update: true,
    notifications_payment: true,
    notifications_review: true,
    notifications_whatsapp: true,
    notifications_email: false,
  });

  // Load profil & riwayat pesanan dari Supabase
  const loadUserData = async () => {
      try {
        // 1. Ambil data profil
        const { data: userProfile, error: profileError } = await supabase
          .from('users')
          .select('full_name, email, phone, avatar_url, created_at')
          .eq('id', userId)
          .single();

        if (!profileError && userProfile) {
          setProfileName(userProfile.full_name || 'Pengguna');
          setProfileEmail(userProfile.email || '');
          setProfilePhone(userProfile.phone || '');
          setMemberSince(userProfile.created_at || null);
          setAvatarUrl(userProfile.avatar_url || null);
        }

        // 2. Ambil SEMUA riwayat pesanan (samakan dengan web: termasuk yang
        // masih berjalan, bukan hanya completed/cancelled).
        setIsLoadingHistory(true);
        const { data: orders, error: ordersError } = await supabase
          .from('orders')
          .select('id, order_number, created_at, status, total_amount, patient_name, start_datetime, hospitals(name), service_packages:package_id(name), mitras:mitra_id(id, users:user_id(full_name))')
          .eq('user_id', userId)
          .order('created_at', { ascending: false });

        if (ordersError) {
          console.warn('Gagal memuat riwayat pesanan:', ordersError.message);
        }
        setHistoryOrders(orders || []);
        setIsLoadingHistory(false);

        // 3. Ambil mitra favorit
        const { data: favs } = await supabase
          .from('user_favorites')
          .select('id, mitra_id, notes, added_at, mitras:mitra_id(id, average_rating, rating, gender, users:user_id(full_name, avatar_url))')
          .eq('user_id', userId)
          .order('added_at', { ascending: false });
        setFavorites(favs || []);

        // 4. Ambil preferensi notifikasi
        const { data: pref } = await supabase
          .from('user_preferences')
          .select('notifications_order_update, notifications_payment, notifications_review, notifications_whatsapp, notifications_email')
          .eq('user_id', userId)
          .maybeSingle();
        if (pref) {
          setPrefs({
            notifications_order_update: pref.notifications_order_update ?? true,
            notifications_payment: pref.notifications_payment ?? true,
            notifications_review: pref.notifications_review ?? true,
            notifications_whatsapp: pref.notifications_whatsapp ?? true,
            notifications_email: pref.notifications_email ?? false,
          });
        }
      } catch (err) {
        setIsLoadingHistory(false);
        console.warn('Gagal memuat profil/riwayat:', err);
      }
  };

  useEffect(() => {
    loadUserData();
  }, [userId]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadUserData();
    setRefreshing(false);
  };

  const handleChangeAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin Diperlukan', 'Beri izin akses galeri untuk mengganti foto profil.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.6,
    });
    if (result.canceled || !result.assets?.[0]?.uri) return;
    const uri = result.assets[0].uri;
    setUploadingAvatar(true);
    try {
      const ext = uri.split('.').pop()?.split('?')[0] || 'jpg';
      const fileName = `${userId}/avatar-${Date.now()}.${ext}`;
      const res = await fetch(uri);
      const arrayBuffer = await res.arrayBuffer();
      const { error: upErr } = await supabase.storage
        .from('avatars')
        .upload(fileName, arrayBuffer, { contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`, upsert: true });
      if (upErr) throw new Error(upErr.message);
      const { data: pub } = supabase.storage.from('avatars').getPublicUrl(fileName);
      const publicUrl = pub.publicUrl;
      const { error: updErr } = await supabase.from('users').update({ avatar_url: publicUrl }).eq('id', userId);
      if (updErr) throw new Error(updErr.message);
      setAvatarUrl(publicUrl);
      Alert.alert('Berhasil', 'Foto profil berhasil diperbarui.');
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengunggah foto profil.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveFavorite = (mitraId: string, name: string) => {
    Alert.alert('Hapus Favorit', `Hapus ${name} dari daftar favorit?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase
            .from('user_favorites')
            .delete()
            .eq('user_id', userId)
            .eq('mitra_id', mitraId);
          if (error) return Alert.alert('Gagal', error.message);
          setFavorites((prev) => prev.filter((f) => f.mitra_id !== mitraId));
        },
      },
    ]);
  };

  const handleLogout = () => {
    Alert.alert(
      'Konfirmasi Keluar',
      'Apakah Anda yakin ingin keluar dari akun Anda?',
      [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', style: 'destructive', onPress: onLogout }
      ]
    );
  };

  const openEdit = () => {
    setEditName(profileName);
    setEditPhone(profilePhone);
    setEditVisible(true);
  };

  const handleSaveProfile = async () => {
    if (!editName.trim()) {
      Alert.alert('Nama Kosong', 'Nama lengkap tidak boleh kosong.');
      return;
    }
    setIsSaving(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({ full_name: editName.trim(), phone: editPhone.trim() || null })
        .eq('id', userId);
      if (error) throw new Error(error.message);
      setProfileName(editName.trim());
      setProfilePhone(editPhone.trim());
      setEditVisible(false);
      Alert.alert('Tersimpan', 'Profil Anda berhasil diperbarui.');
    } catch (err: any) {
      Alert.alert('Gagal Menyimpan', err.message || 'Terjadi kesalahan sistem.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPw.length < 6) {
      Alert.alert('Kata Sandi Lemah', 'Kata sandi minimal 6 karakter.');
      return;
    }
    if (newPw !== confirmPw) {
      Alert.alert('Tidak Cocok', 'Konfirmasi kata sandi tidak sama.');
      return;
    }
    setSavingPw(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPw });
      if (error) throw new Error(error.message);
      setNewPw('');
      setConfirmPw('');
      setPwVisible(false);
      Alert.alert('Berhasil', 'Kata sandi berhasil diganti.');
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengganti kata sandi.');
    } finally {
      setSavingPw(false);
    }
  };

  const togglePref = (key: keyof typeof prefs) =>
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));

  const handleSaveNotif = async () => {
    setSavingNotif(true);
    try {
      const { error } = await supabase
        .from('user_preferences')
        .upsert({ user_id: userId, ...prefs }, { onConflict: 'user_id' });
      if (error) throw new Error(error.message);
      setNotifVisible(false);
      Alert.alert('Tersimpan', 'Preferensi notifikasi diperbarui.');
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal menyimpan preferensi.');
    } finally {
      setSavingNotif(false);
    }
  };

  const formatRupiah = (value: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(value);
  };

  const initials = profileName
    .split(' ')
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const totalOrders = historyOrders.length;
  const completedOrders = historyOrders.filter((o) => o.status === 'completed').length;
  const cancelledOrders = historyOrders.filter((o) => o.status === 'cancelled').length;

  return (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >

      {/* Hero profil: identitas + statistik dalam satu kartu premium */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <TouchableOpacity style={styles.avatarWrap} onPress={handleChangeAvatar} disabled={uploadingAvatar} activeOpacity={0.8}>
            {avatarUrl ? (
              <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
            ) : (
              <View style={styles.avatarCircle}>
                <Text style={styles.avatarInitials}>{initials || 'P'}</Text>
              </View>
            )}
            <View style={styles.avatarCameraBadge}>
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Ionicons name="camera" size={13} color={colors.white} />
              )}
            </View>
          </TouchableOpacity>

          <View style={styles.heroIdentity}>
            <Text style={styles.heroName} numberOfLines={1}>{profileName}</Text>
            <Text style={styles.heroEmail} numberOfLines={1}>{profileEmail || '-'}</Text>
            <View style={styles.heroRoleChip}>
              <Ionicons name="shield-checkmark" size={11} color="#A7F3D0" />
              <Text style={styles.heroRoleText}>Keluarga Pasien</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.heroEditBtn} onPress={openEdit} accessibilityLabel="Edit profil">
            <Ionicons name="create-outline" size={17} color="#FFF" />
          </TouchableOpacity>
        </View>

        {!!memberSince && (
          <Text style={styles.heroMemberSince}>
            Anggota sejak {new Date(memberSince).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
          </Text>
        )}

        <View style={styles.heroStatsRow}>
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{totalOrders}</Text>
            <Text style={styles.heroStatLabel}>Total Pesanan</Text>
          </View>
          <View style={styles.heroStatDivider} />
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{completedOrders}</Text>
            <Text style={styles.heroStatLabel}>Selesai</Text>
          </View>
          <View style={styles.heroStatDivider} />
          <View style={styles.heroStat}>
            <Text style={styles.heroStatValue}>{favorites.length}</Text>
            <Text style={styles.heroStatLabel}>Favorit</Text>
          </View>
        </View>
      </View>

      {/* Akun */}
      <Text style={styles.sectionTitle}>Akun Saya</Text>
      <View style={styles.menuContainer}>
        <MenuRow icon="person-circle-outline" tint="#0EA5E9" label="Detail Akun" desc="Nama, email, dan nomor telepon" onPress={() => setDetailVisible(true)} />
        <MenuRow icon="lock-closed-outline" tint="#8B5CF6" label="Keamanan & Sandi" desc="Ganti kata sandi akun" onPress={() => setPwVisible(true)} />
        <MenuRow icon="notifications-outline" tint="#F59E0B" label="Notifikasi" desc="Atur pemberitahuan yang diterima" onPress={() => setNotifVisible(true)} last />
      </View>

      {/* Bantuan & Informasi */}
      <Text style={styles.sectionTitle}>Bantuan & Informasi</Text>
      <View style={styles.menuContainer}>
        {officialWhatsAppUrl() ? (
          <MenuRow
            icon="chatbubble-ellipses-outline"
            tint="#059669"
            label="Pusat Bantuan"
            desc="Hubungi tim kami via WhatsApp"
            onPress={() => Linking.openURL(officialWhatsAppUrl() as string)}
          />
        ) : null}
        <MenuRow icon="document-text-outline" tint="#64748B" label="Syarat & Ketentuan" onPress={() => setLegalVisible('terms')} />
        <MenuRow icon="shield-half-outline" tint="#64748B" label="Kebijakan Privasi" onPress={() => setLegalVisible('privacy')} />
        <MenuRow icon="information-circle-outline" tint="#0F766E" label="Tentang Aplikasi" trailing="v1.0.0" onPress={() => setAboutVisible(true)} last />
      </View>

      {/* Mitra Favorit */}
      <Text style={styles.sectionTitle}>Mitra Favorit</Text>
      {favorites.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="heart-outline" size={26} color={colors.gray300} />
          <Text style={styles.emptyText}>Belum ada mitra favorit.</Text>
        </View>
      ) : (
        favorites.map((fav) => {
          const m = fav.mitras;
          const name = m?.users?.full_name || 'Mitra Pendamping';
          const rating = m?.average_rating ? Number(m.average_rating).toFixed(1) : 'Belum ada ulasan';
          return (
            <View key={fav.id} style={styles.favCard}>
              {m?.users?.avatar_url ? (
                <Image source={{ uri: m.users.avatar_url }} style={styles.favAvatar} />
              ) : (
                <View style={[styles.favAvatar, styles.favAvatarFallback]}>
                  <Text style={styles.favAvatarText}>{name.charAt(0)}</Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.favName} numberOfLines={1}>{name}</Text>
                <View style={styles.favRatingRow}>
                  <Ionicons name="star" size={12} color={colors.warning} />
                  <Text style={styles.favRatingText}>{rating}</Text>
                  {!!m?.gender && <Text style={styles.favGender}> • {m.gender}</Text>}
                </View>
              </View>
              <TouchableOpacity onPress={() => handleRemoveFavorite(fav.mitra_id, name)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="heart" size={22} color={colors.error} />
              </TouchableOpacity>
            </View>
          );
        })
      )}

      {/* Order History */}
      <Text style={styles.sectionTitle}>Riwayat Layanan Anda</Text>

      {isLoadingHistory ? (
        <ActivityIndicator color={colors.primary} size="small" style={{ marginVertical: 20 }} />
      ) : historyOrders.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons name="receipt-outline" size={26} color={colors.gray300} />
          <Text style={styles.emptyText}>Belum ada riwayat pesanan.</Text>
        </View>
      ) : (
        historyOrders.map((order) => {
          const s = STATUS_META[order.status] || { color: colors.textLight, bg: colors.gray100 };
          return (
            <View key={order.id} style={styles.historyCard}>
              <View style={styles.historyHeader}>
                <Text style={styles.historyHospital}>{order.hospitals?.name || 'Rumah Sakit'}</Text>
                <Text style={styles.historyDate}>
                  {new Date(order.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                </Text>
              </View>
              {!!order.order_number && <Text style={styles.historyOrderNo}>#{order.order_number}</Text>}
              <Text style={styles.historyDesc}>
                Pasien: {order.patient_name}
                {order.service_packages?.name ? ` • ${order.service_packages.name}` : ''}
              </Text>
              {!!order.mitras?.users?.full_name && (
                <Text style={styles.historyMitra}>Mitra: {order.mitras.users.full_name}</Text>
              )}
              <View style={styles.historyFooter}>
                <Text style={[styles.statusBadge, { color: s.color, backgroundColor: s.bg }]}>{orderStatusLabel(order.status)}</Text>
                <Text style={styles.historyPrice}>{formatRupiah(order.total_amount)}</Text>
              </View>
            </View>
          );
        })
      )}

      <Button
        title="Keluar dari Akun"
        type="outline"
        onPress={handleLogout}
        iconName="log-out-outline"
        style={styles.logoutBtn}
      />

      {/* Edit Profil */}
      <FullScreenSheet
        visible={editVisible}
        title="Edit Profil"
        onClose={() => setEditVisible(false)}
        footer={
          <>
            <Button title="Batal" type="outline" onPress={() => setEditVisible(false)} style={{ flex: 1 }} disabled={isSaving} />
            <Button title="Simpan" onPress={handleSaveProfile} loading={isSaving} style={{ flex: 1.4 }} />
          </>
        }
      >
        <Text style={styles.modalLabel}>Nama Lengkap</Text>
        <View style={styles.modalInputWrap}>
          <Ionicons name="person-outline" size={18} color={colors.textLight} />
          <TextInput value={editName} onChangeText={setEditName} placeholder="Nama lengkap" placeholderTextColor="#94A3B8" style={styles.modalInput} />
        </View>

        <Text style={styles.modalLabel}>Nomor Telepon</Text>
        <View style={styles.modalInputWrap}>
          <Ionicons name="call-outline" size={18} color={colors.textLight} />
          <TextInput value={editPhone} onChangeText={setEditPhone} placeholder="08xxxxxxxxxx" placeholderTextColor="#94A3B8" keyboardType="phone-pad" style={styles.modalInput} />
        </View>

        <Text style={styles.modalLabel}>Email</Text>
        <View style={[styles.modalInputWrap, styles.modalInputDisabled]}>
          <Ionicons name="mail-outline" size={18} color={colors.textLight} />
          <Text style={styles.modalReadonly} numberOfLines={1}>{profileEmail || '-'}</Text>
          <Ionicons name="lock-closed" size={14} color={colors.gray300} />
        </View>
        <Text style={styles.modalHint}>Email tidak dapat diubah dari aplikasi.</Text>
      </FullScreenSheet>

      {/* Ganti Kata Sandi */}
      <FullScreenSheet
        visible={pwVisible}
        title="Keamanan & Sandi"
        onClose={() => setPwVisible(false)}
        footer={
          <>
            <Button title="Batal" type="outline" onPress={() => setPwVisible(false)} style={{ flex: 1 }} disabled={savingPw} />
            <Button title="Ganti Sandi" onPress={handleChangePassword} loading={savingPw} style={{ flex: 1.4 }} />
          </>
        }
      >
        <Text style={styles.modalLabel}>Kata Sandi Baru</Text>
        <View style={styles.modalInputWrap}>
          <Ionicons name="lock-closed-outline" size={18} color={colors.textLight} />
          <TextInput value={newPw} onChangeText={setNewPw} placeholder="Minimal 6 karakter" placeholderTextColor="#94A3B8" secureTextEntry style={styles.modalInput} />
        </View>

        <Text style={styles.modalLabel}>Konfirmasi Kata Sandi</Text>
        <View style={styles.modalInputWrap}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.textLight} />
          <TextInput value={confirmPw} onChangeText={setConfirmPw} placeholder="Ulangi kata sandi baru" placeholderTextColor="#94A3B8" secureTextEntry style={styles.modalInput} />
        </View>
        <Text style={styles.modalHint}>Setelah diganti, gunakan kata sandi baru untuk login berikutnya.</Text>
      </FullScreenSheet>

      {/* Preferensi Notifikasi */}
      <FullScreenSheet
        visible={notifVisible}
        title="Notifikasi"
        onClose={() => setNotifVisible(false)}
        footer={
          <>
            <Button title="Batal" type="outline" onPress={() => setNotifVisible(false)} style={{ flex: 1 }} disabled={savingNotif} />
            <Button title="Simpan" onPress={handleSaveNotif} loading={savingNotif} style={{ flex: 1.4 }} />
          </>
        }
      >
        {([
          ['notifications_order_update', 'Update Pesanan', 'Status mitra & progres layanan'],
          ['notifications_payment', 'Pembayaran', 'Verifikasi bukti transfer & refund'],
          ['notifications_review', 'Ulasan', 'Pengingat memberi ulasan mitra'],
          ['notifications_whatsapp', 'WhatsApp', 'Belum aktif — preferensi tersimpan untuk nanti'],
          ['notifications_email', 'Email', 'Belum aktif — preferensi tersimpan untuk nanti'],
        ] as [keyof typeof prefs, string, string][]).map(([key, label, desc]) => (
          <View key={key} style={styles.notifRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.notifLabel}>{label}</Text>
              <Text style={styles.notifDesc}>{desc}</Text>
            </View>
            <Switch
              value={prefs[key]}
              onValueChange={() => togglePref(key)}
              trackColor={{ false: colors.gray300, true: colors.primary }}
              thumbColor={colors.white}
            />
          </View>
        ))}
      </FullScreenSheet>

      {/* Detail Akun */}
      <FullScreenSheet
        visible={detailVisible}
        title="Detail Akun"
        onClose={() => setDetailVisible(false)}
        footer={
          <>
            <Button title="Tutup" type="outline" onPress={() => setDetailVisible(false)} style={{ flex: 1 }} />
            <Button title="Edit" onPress={() => { setDetailVisible(false); openEdit(); }} style={{ flex: 1.4 }} iconName="create-outline" />
          </>
        }
      >
        <View style={styles.detailRow}>
          <View style={styles.detailIcon}><Ionicons name="person-outline" size={18} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailLabel}>Nama Lengkap</Text>
            <Text style={styles.detailValue}>{profileName}</Text>
          </View>
        </View>
        <View style={styles.detailRow}>
          <View style={styles.detailIcon}><Ionicons name="mail-outline" size={18} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailLabel}>Email</Text>
            <Text style={styles.detailValue}>{profileEmail || '-'}</Text>
          </View>
        </View>
        <View style={styles.detailRow}>
          <View style={styles.detailIcon}><Ionicons name="call-outline" size={18} color={colors.primary} /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.detailLabel}>Nomor Telepon</Text>
            <Text style={styles.detailValue}>{profilePhone || 'Belum diisi'}</Text>
          </View>
        </View>
        {!!memberSince && (
          <View style={styles.detailRow}>
            <View style={styles.detailIcon}><Ionicons name="calendar-outline" size={18} color={colors.primary} /></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.detailLabel}>Anggota Sejak</Text>
              <Text style={styles.detailValue}>
                {new Date(memberSince).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
              </Text>
            </View>
          </View>
        )}
      </FullScreenSheet>

      {/* Tentang Aplikasi */}
      <FullScreenSheet
        visible={aboutVisible}
        title="Tentang Aplikasi"
        onClose={() => setAboutVisible(false)}
      >
        <View style={styles.aboutLogoWrap}>
          <Ionicons name="heart-circle" size={72} color={colors.primary} />
        </View>
        <Text style={styles.aboutAppName}>Penjaga Hati</Text>
        <Text style={styles.aboutVersion}>Penjaga Hati Indonesia · Versi 1.0.0</Text>
        <Text style={styles.aboutDesc}>
          Platform pendamping pasien terverifikasi yang menghubungkan keluarga dengan
          mitra pendamping nonmedis untuk menemani proses berobat di rumah sakit.
        </Text>
        <View style={styles.aboutMetaRow}>
          <Ionicons name="business-outline" size={14} color={colors.textLight} />
          <Text style={styles.aboutMetaText}>{LEGAL_NAME}</Text>
        </View>
        <Text style={styles.aboutCopyright}>© 2026 Penjaga Hati. Seluruh hak cipta dilindungi.</Text>
      </FullScreenSheet>

      {/* Dokumen Legal (Syarat & Kebijakan) */}
      <FullScreenSheet
        visible={legalVisible !== null}
        title={legalVisible === 'terms' ? 'Syarat & Ketentuan' : 'Kebijakan Privasi'}
        onClose={() => setLegalVisible(null)}
        footer={<Button title="Saya Mengerti" onPress={() => setLegalVisible(null)} style={{ flex: 1 }} />}
      >
        <Text style={styles.legalText}>{legalVisible === 'terms' ? TERMS_TEXT : PRIVACY_TEXT}</Text>
      </FullScreenSheet>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  // Hero profil (kartu gelap premium)
  heroCard: {
    backgroundColor: colors.primaryDark,
    borderRadius: 24,
    padding: 18,
    marginBottom: 22,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center' },
  heroIdentity: { flex: 1, marginLeft: 14 },
  heroName: { fontSize: 17, fontWeight: '900', color: '#FFF', letterSpacing: -0.3 },
  heroEmail: { fontSize: 12, color: '#A7F3D0', marginTop: 2 },
  heroRoleChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 7,
  },
  heroRoleText: { fontSize: 10, fontWeight: '800', color: '#D1FAE5' },
  heroEditBtn: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroMemberSince: { fontSize: 10.5, color: '#A7F3D0', marginTop: 14, fontWeight: '600' },
  heroStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderRadius: 16,
    paddingVertical: 12,
    marginTop: 12,
  },
  heroStat: { flex: 1, alignItems: 'center' },
  heroStatValue: { fontSize: 19, fontWeight: '900', color: '#FFF' },
  heroStatLabel: { fontSize: 9.5, color: '#A7F3D0', marginTop: 2, fontWeight: '600' },
  heroStatDivider: { width: 1, height: 26, backgroundColor: 'rgba(255,255,255,0.18)' },
  avatarWrap: {
    position: 'relative',
  },
  avatarImage: {
    width: 66,
    height: 66,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  avatarCircle: {
    width: 66,
    height: 66,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarCameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.white,
  },
  avatarInitials: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFF',
  },
  favCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 8,
  },
  favAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: colors.border,
  },
  favAvatarFallback: {
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  favAvatarText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  favName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textDark,
  },
  favRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
  },
  favRatingText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textDark,
  },
  favGender: {
    fontSize: 12,
    color: colors.textLight,
  },
  // Menu
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  menuDesc: {
    fontSize: 11,
    color: colors.textLight,
    marginTop: 1.5,
  },
  // Detail akun sheet
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  detailIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  detailLabel: { fontSize: 10.5, color: colors.textLight, fontWeight: '700', letterSpacing: 0.3 },
  detailValue: { fontSize: 14, color: colors.textDark, fontWeight: '600', marginTop: 2 },
  // Tentang aplikasi sheet
  aboutLogoWrap: { alignItems: 'center', marginTop: 4 },
  aboutAppName: { fontSize: 20, fontWeight: '900', color: colors.textDark, textAlign: 'center', marginTop: 8 },
  aboutVersion: { fontSize: 12, color: colors.textLight, textAlign: 'center', marginTop: 2 },
  aboutDesc: { fontSize: 13, color: '#475569', textAlign: 'center', lineHeight: 20, marginTop: 14 },
  aboutMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 16 },
  aboutMetaText: { fontSize: 12, color: colors.textLight, fontWeight: '600' },
  aboutCopyright: { fontSize: 10.5, color: colors.gray300, textAlign: 'center', marginTop: 6, marginBottom: 4 },
  // Legal sheet
  legalText: { fontSize: 13, color: '#475569', lineHeight: 21 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: colors.textDark,
    marginBottom: 12,
    marginLeft: 4,
  },
  menuContainer: {
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 24,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  menuText: {
    flex: 1,
    fontSize: 14,
    color: colors.textDark,
    marginLeft: 12,
    fontWeight: 'medium',
  },
  historyCard: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },
  historyHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  historyHospital: {
    fontSize: 14,
    fontWeight: 'bold',
    color: colors.textDark,
  },
  historyDate: {
    fontSize: 11,
    color: colors.textLight,
  },
  historyDesc: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 8,
  },
  historyFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 8,
  },
  statusBadge: {
    fontSize: 11,
    fontWeight: 'bold',
    paddingVertical: 2,
    paddingHorizontal: 8,
    borderRadius: 6,
    overflow: 'hidden',
  },
  statusSelesai: {
    color: colors.primaryDark,
    backgroundColor: colors.primaryLight,
  },
  statusBatal: {
    color: '#EF4444',
    backgroundColor: '#FEE2E2',
  },
  historyPrice: {
    fontSize: 13,
    fontWeight: 'bold',
    color: colors.textDark,
  },
  emptyCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  emptyText: {
    fontSize: 13,
    color: colors.textLight,
  },
  logoutBtn: {
    marginTop: 20,
    borderColor: '#EF4444',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 34,
  },
  modalHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.border,
    alignSelf: 'center',
    marginBottom: 18,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: colors.textDark,
    marginBottom: 18,
  },
  modalLabel: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#334155',
    marginBottom: 6,
  },
  modalInputWrap: {
    height: 50,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginBottom: 16,
    backgroundColor: '#F8FAFC',
    gap: 8,
  },
  modalInput: {
    flex: 1,
    fontSize: 14,
    color: colors.textDark,
  },
  modalInputDisabled: {
    backgroundColor: colors.gray100,
    marginBottom: 6,
  },
  modalReadonly: {
    flex: 1,
    fontSize: 14,
    color: colors.textLight,
  },
  modalHint: {
    fontSize: 11,
    lineHeight: 16,
    color: colors.textLight,
    marginBottom: 16,
  },
  modalBtnRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  notifLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textDark,
  },
  notifDesc: {
    fontSize: 11,
    color: colors.textLight,
    marginTop: 2,
  },
  historyOrderNo: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: 4,
  },
  historyMitra: {
    fontSize: 12,
    color: colors.textLight,
    marginBottom: 8,
  },
  menuVersion: {
    fontSize: 11,
    color: colors.textLight,
  },
});
