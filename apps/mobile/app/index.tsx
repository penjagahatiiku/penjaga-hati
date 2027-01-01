import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Linking, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ExpoLinking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useAuth } from '../src/providers/AuthProvider';
import { supabase } from '../src/utils/supabase';
import LoadingScreen from '../src/components/LoadingScreen';
import BottomNav, { TabKey } from '../src/components/BottomNav';
import UserHomeScreen from '../src/screens/UserHomeScreen';
import BookingScreen from '../src/screens/BookingScreen';
import TrackingScreen from '../src/screens/TrackingScreen';
import UserProfileScreen from '../src/screens/UserProfileScreen';
import MitraDirectoryScreen from '../src/screens/MitraDirectoryScreen';
import MitraMobileScreen from '../src/screens/MitraMobileScreen';
import ChatScreen from '../src/screens/ChatScreen';
import RegisterScreen from '../src/screens/RegisterScreen';
import NotificationSheet from '../src/components/NotificationSheet';
import PenjagaHatiAssistant from '../src/components/PenjagaHatiAssistant';
import { colors, theme } from '../src/theme/colors';
import { officialWhatsAppUrl } from '../src/config/official';
import { fetchNotifications, AppNotification } from '../src/utils/notifications';
import { ACTIVE_ORDER_STATUSES } from '@penjaga-hati/utils';

WebBrowser.maybeCompleteAuthSession();

// Nomor CS resmi dari config; null berarti tombol WhatsApp disembunyikan.
const WHATSAPP_URL = officialWhatsAppUrl();
type Tab = 'home' | 'booking' | 'activity' | 'directory' | 'profile';

export default function MobileApp() {
  const { session, role, isLoading, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('home');
  const [showChat, setShowChat] = useState(false);
  const [activeOrder, setActiveOrder] = useState<any>(null);
  const [notifVisible, setNotifVisible] = useState(false);
  const [notifs, setNotifs] = useState<AppNotification[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [lastSeen, setLastSeen] = useState<number>(0);

  const loadActiveOrder = useCallback(async () => {
    if (!session?.user.id) return;
    const { data } = await supabase.from('orders')
      .select('*, mitras(id, user_id, average_rating, users(full_name, phone)), hospitals(name)')
      .eq('user_id', session.user.id)
      .in('status', [...ACTIVE_ORDER_STATUSES])
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    setActiveOrder(data ?? null);
  }, [session?.user.id]);

  const loadNotifs = useCallback(async () => {
    if (!session?.user.id) return;
    setNotifLoading(true);
    const data = await fetchNotifications(session.user.id);
    setNotifs(data);
    setNotifLoading(false);
  }, [session?.user.id]);

  useEffect(() => {
    if (!session?.user.id) return;
    loadActiveOrder();
    loadNotifs();
    AsyncStorage.getItem(`notif_seen_${session.user.id}`).then((v) => setLastSeen(v ? Number(v) : 0));
    const channel = supabase.channel(`mobile-orders-${session.user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `user_id=eq.${session.user.id}` }, () => { loadActiveOrder(); loadNotifs(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [session?.user.id, loadActiveOrder, loadNotifs]);

  const unreadCount = notifs.filter((n) => new Date(n.createdAt).getTime() > lastSeen).length;

  const openNotifs = async () => {
    setNotifVisible(true);
    await loadNotifs();
    if (session?.user.id) {
      const now = Date.now();
      setLastSeen(now);
      AsyncStorage.setItem(`notif_seen_${session.user.id}`, String(now));
    }
  };

  if (isLoading) return <LoadingScreen />;
  if (!session) return <AuthScreen />;
  if (role === 'mitra') return <View style={styles.app}><MitraMobileScreen userId={session.user.id} onLogout={signOut} /></View>;
  if (role && role !== 'user') return <RoleNotice role={role} onLogout={signOut} />;

  // Chat hanya relevan bila ada pesanan aktif dengan mitra yang sudah ditugaskan.
  if (showChat && activeOrder?.id) {
    return (
      <View style={styles.app}>
        <ChatScreen
          orderId={activeOrder.id}
          userId={session.user.id}
          mitraName={activeOrder.mitras?.users?.full_name}
          onBack={() => setShowChat(false)}
        />
      </View>
    );
  }

  const content = tab === 'booking' ? (
    <BookingScreen
      userId={session.user.id}
      onSubmit={() => {
        loadActiveOrder();
        setTab('activity');
      }}
    />
  ) : tab === 'activity' ? (
    <TrackingScreen
      activeOrder={activeOrder}
      userId={session.user.id}
      onContactWhatsApp={WHATSAPP_URL ? () => Linking.openURL(WHATSAPP_URL) : undefined}
      onOpenChat={activeOrder?.mitra_id || activeOrder?.mitras ? () => setShowChat(true) : undefined}
      onRefresh={loadActiveOrder}
    />
  ) : tab === 'directory' ? (
    <MitraDirectoryScreen onBack={() => setTab('home')} />
  ) : tab === 'profile' ? (
    <UserProfileScreen userId={session.user.id} onLogout={signOut} />
  ) : (
    <UserHomeScreen
      activeOrder={activeOrder}
      userName={session.user.user_metadata?.full_name || session.user.email?.split('@')[0]}
      onNavigateToBooking={() => setTab('booking')}
      onNavigateToTracking={() => setTab('activity')}
      onNavigateToWhatsApp={WHATSAPP_URL ? () => Linking.openURL(WHATSAPP_URL) : undefined}
      onNavigateToDirectory={() => setTab('directory')}
      onNavigateToProfile={() => setTab('profile')}
    />
  );

  const tabs: { key: TabKey; icon: any; label: string; center?: boolean; badge?: boolean }[] = [
    { key: 'home', icon: 'home', label: 'Beranda' },
    { key: 'activity', icon: 'pulse', label: 'Aktivitas', badge: !!activeOrder },
    { key: 'booking', icon: 'add', label: 'Pesan', center: true },
    { key: 'directory', icon: 'people', label: 'Mitra' },
    { key: 'profile', icon: 'person', label: 'Profil' },
  ];

  const titleMap: Record<Tab, string> = {
    home: 'Penjaga Hati',
    booking: 'Buat Pesanan',
    activity: 'Aktivitas Layanan',
    directory: 'Mitra Pendamping',
    profile: 'Profil Saya',
  };

  return (
    <KeyboardAvoidingView
      style={styles.app}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
        <View style={styles.topBarLeft}>
          <View style={styles.topLogoWrap}>
            <Image source={require('../assets/logo.png')} style={styles.topLogo} resizeMode="contain" />
          </View>
          <Text style={styles.topTitle}>{titleMap[tab]}</Text>
        </View>
        <View style={styles.topBarActions}>
          <TouchableOpacity style={styles.topBell} onPress={openNotifs} accessibilityLabel="Notifikasi">
            <Ionicons name="notifications-outline" size={20} color={colors.textDark} />
            {unreadCount > 0 && (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>
      <View style={styles.content}>{content}</View>
      <BottomNav tabs={tabs} active={tab} onTab={(k) => setTab(k as Tab)} />

      <NotificationSheet
        visible={notifVisible}
        loading={notifLoading}
        items={notifs}
        onClose={() => setNotifVisible(false)}
        onPressItem={() => { setNotifVisible(false); setTab('activity'); }}
      />

      {/* Asisten AI mengambang — tersedia di semua tab */}
      <PenjagaHatiAssistant />
    </KeyboardAvoidingView>
  );
}

function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgotVisible, setForgotVisible] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  if (mode === 'register') {
    return (
      <RegisterScreen
        onRegisterSuccess={() => setMode('login')}
        onNavigateToLogin={() => setMode('login')}
      />
    );
  }

  const login = async () => {
    if (!email || !password) return Alert.alert('Lengkapi data', 'Masukkan email dan kata sandi Anda.');
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) Alert.alert('Belum berhasil masuk', error.message);
  };

  const sendReset = async () => {
    if (!forgotEmail.trim()) return Alert.alert('Email kosong', 'Masukkan email akun Anda.');
    setSendingReset(true);
    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail.trim(), {
      redirectTo: ExpoLinking.createURL('/reset-password'),
    });
    setSendingReset(false);
    if (error) {
      Alert.alert('Gagal', error.message);
    } else {
      setForgotVisible(false);
      setForgotEmail('');
      Alert.alert('Email Terkirim', 'Tautan atur ulang kata sandi telah dikirim. Silakan cek kotak masuk email Anda.');
    }
  };

  const googleLogin = async () => {
    setBusy(true);
    try {
      const redirectTo = ExpoLinking.createURL('/');
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo, skipBrowserRedirect: true },
      });
      if (error || !data.url) {
        setBusy(false);
        return Alert.alert('Google login gagal', error?.message ?? 'URL OAuth tidak tersedia.');
      }
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type === 'success' && result.url) {
        const parsed = ExpoLinking.parse(result.url);
        const code = parsed.queryParams?.code;
        // Alur PKCE (query ?code=...)
        if (typeof code === 'string') {
          await supabase.auth.exchangeCodeForSession(code);
        } else {
          // Alur implicit (#access_token=...&refresh_token=...)
          const hash = result.url.includes('#') ? result.url.split('#')[1] : '';
          const params = new URLSearchParams(hash);
          const access_token = params.get('access_token');
          const refresh_token = params.get('refresh_token');
          if (access_token && refresh_token) {
            await supabase.auth.setSession({ access_token, refresh_token });
          }
        }
      }
    } catch (e: any) {
      Alert.alert('Google login gagal', e?.message ?? 'Terjadi kesalahan.');
    } finally {
      setBusy(false);
    }
  };

  return <KeyboardAvoidingView style={styles.authPage} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView contentContainerStyle={styles.authScroll} keyboardShouldPersistTaps="handled">
      <View style={styles.brandMark}><Image source={require('../assets/logo.png')} style={styles.brandLogo} resizeMode="contain" /></View>
      <Text style={styles.eyebrow}>PENJAGA HATI INDONESIA</Text>
      <Text style={styles.authTitle}>Tenang, kami bantu{`\n`}menjaga yang tersayang.</Text>
      <Text style={styles.authSubtitle}>Akses pendamping pasien terverifikasi, pantau status layanan, dan bantuan keluarga dalam satu aplikasi.</Text>
      <View style={styles.authCard}>
        <Text style={styles.cardTitle}>Masuk ke akun</Text>
        <Text style={styles.label}>Alamat email</Text>
        <View style={styles.inputWrap}><Ionicons name="mail-outline" size={19} color={theme.muted} /><TextInput value={email} onChangeText={setEmail} placeholder="nama@email.com" autoCapitalize="none" keyboardType="email-address" style={styles.input} /></View>
        <Text style={styles.label}>Kata sandi</Text>
        <View style={styles.inputWrap}><Ionicons name="lock-closed-outline" size={19} color={theme.muted} /><TextInput value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry style={styles.input} /></View>
        <TouchableOpacity style={styles.forgotLink} onPress={() => { setForgotEmail(email); setForgotVisible(true); }}><Text style={styles.forgotText}>Lupa kata sandi?</Text></TouchableOpacity>
        <TouchableOpacity style={[styles.primaryButton, busy && styles.disabled]} disabled={busy} onPress={login}><Text style={styles.primaryText}>{busy ? 'Mohon tunggu…' : 'Masuk dengan email'}</Text><Ionicons name="arrow-forward" size={18} color={theme.surface} /></TouchableOpacity>
        <View style={styles.divider}><View style={styles.line}/><Text style={styles.or}>atau</Text><View style={styles.line}/></View>
        <TouchableOpacity style={styles.googleButton} disabled={busy} onPress={googleLogin}><Ionicons name="logo-google" size={19} color={theme.brandDeep}/><Text style={styles.googleText}>Lanjutkan dengan Google</Text></TouchableOpacity>
        <TouchableOpacity style={styles.registerLink} onPress={() => setMode('register')}><Text style={styles.registerText}>Belum punya akun? <Text style={styles.registerTextBold}>Daftar sekarang</Text></Text></TouchableOpacity>
      </View>
      <Text style={styles.privacy}>Dengan masuk, Anda menyetujui Ketentuan Layanan dan Kebijakan Privasi.</Text>

      <Modal visible={forgotVisible} transparent animationType="fade" onRequestClose={() => setForgotVisible(false)}>
        <View style={styles.forgotOverlay}>
          <View style={styles.forgotSheet}>
            <Text style={styles.forgotTitle}>Atur Ulang Kata Sandi</Text>
            <Text style={styles.forgotDesc}>Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat kata sandi baru.</Text>
            <View style={styles.inputWrap}><Ionicons name="mail-outline" size={19} color={theme.muted} /><TextInput value={forgotEmail} onChangeText={setForgotEmail} placeholder="nama@email.com" autoCapitalize="none" keyboardType="email-address" style={styles.input} /></View>
            <TouchableOpacity style={[styles.primaryButton, sendingReset && styles.disabled]} disabled={sendingReset} onPress={sendReset}><Text style={styles.primaryText}>{sendingReset ? 'Mengirim…' : 'Kirim Tautan'}</Text></TouchableOpacity>
            <TouchableOpacity style={styles.forgotCancel} onPress={() => setForgotVisible(false)}><Text style={styles.forgotCancelText}>Batal</Text></TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  </KeyboardAvoidingView>;
}

function RoleNotice({ role, onLogout }: { role: string; onLogout: () => Promise<void> }) {
  return <View style={styles.loading}>
    <Ionicons name="laptop-outline" size={44} color={theme.brand} />
    <Text style={styles.authTitle}>Portal {role}</Text>
    <Text style={styles.authSubtitle}>Akun ini dikelola melalui dashboard web.</Text>
    <TouchableOpacity style={styles.primaryButton} onPress={onLogout}><Text style={styles.primaryText}>Keluar</Text></TouchableOpacity>
  </View>;
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: theme.page },
  content: { flex: 1 },
  topBar: { paddingBottom: 12, paddingHorizontal: 18, backgroundColor: theme.surface, borderBottomWidth: 1, borderBottomColor: theme.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  topBarLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  topLogoWrap: { width: 40, height: 40, borderRadius: 12, backgroundColor: theme.brandSoft, alignItems: 'center', justifyContent: 'center' },
  topLogo: { width: 26, height: 26 },
  topTitle: { fontSize: 20, fontWeight: '800', color: theme.ink, letterSpacing: -0.4 },
  topBarActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  topBell: { width: 44, height: 44, borderRadius: theme.radiusPill, backgroundColor: theme.brandTint, alignItems: 'center', justifyContent: 'center' },
  bellBadge: { position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: theme.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: theme.surface },
  bellBadgeText: { color: theme.surface, fontSize: 11, fontWeight: '800' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: theme.page },
  authPage: { flex: 1, backgroundColor: theme.page },
  authScroll: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 64, paddingBottom: 36 },
  brandMark: { width: 64, height: 64, borderRadius: theme.radiusCard, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center' },
  brandLogo: { width: 42, height: 42 },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.6, color: theme.brand, marginTop: 22 },
  authTitle: { fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.6, color: theme.ink, marginTop: 9 },
  authSubtitle: { fontSize: 16, lineHeight: 24, color: theme.muted, marginTop: 12, marginBottom: 24 },
  authCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 20 },
  cardTitle: { fontSize: 20, fontWeight: '800', color: theme.ink, marginBottom: 18 },
  label: { fontSize: 14, fontWeight: '700', color: theme.ink, marginBottom: 7 },
  inputWrap: { minHeight: 52, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 15, backgroundColor: theme.surface },
  input: { flex: 1, fontSize: 16, color: theme.ink, marginLeft: 10, minHeight: 48 },
  primaryButton: { minHeight: theme.buttonPrimaryHeight, borderRadius: theme.radiusPill, backgroundColor: theme.brand, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 22, marginTop: 4 },
  primaryText: { color: theme.surface, fontSize: 16, fontWeight: '800' },
  disabled: { opacity: .6 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 17 },
  line: { flex: 1, height: 1, backgroundColor: theme.line },
  or: { fontSize: 13, color: theme.muted },
  googleButton: { minHeight: theme.buttonPrimaryHeight, borderRadius: theme.radiusPill, borderWidth: 1.5, borderColor: theme.line, backgroundColor: theme.surface, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10 },
  googleText: { fontSize: 15, fontWeight: '700', color: theme.ink },
  registerLink: { marginTop: 10, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  registerText: { fontSize: 14, color: theme.muted },
  registerTextBold: { color: theme.brandStrong, fontWeight: '800' },
  privacy: { fontSize: 13, lineHeight: 19, textAlign: 'center', color: theme.muted, marginTop: 18, paddingHorizontal: 16 },
  forgotLink: { alignSelf: 'flex-end', marginTop: -6, marginBottom: 8, minHeight: 44, justifyContent: 'center' },
  forgotText: { fontSize: 14, fontWeight: '700', color: theme.brandStrong },
  forgotOverlay: { flex: 1, backgroundColor: 'rgba(6,59,36,0.55)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  forgotSheet: { width: '100%', backgroundColor: theme.surface, borderRadius: theme.radiusModal, padding: 22 },
  forgotTitle: { fontSize: 20, fontWeight: '800', color: theme.ink },
  forgotDesc: { fontSize: 14, lineHeight: 21, color: theme.muted, marginTop: 8, marginBottom: 18 },
  forgotCancel: { marginTop: 8, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  forgotCancelText: { fontSize: 14, fontWeight: '700', color: theme.muted },
});
