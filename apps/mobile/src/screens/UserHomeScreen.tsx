import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, tone } from '../theme/colors';
import { supabase } from '../utils/supabase';
import { orderStatusLabel } from '@penjaga-hati/utils';

interface UserHomeScreenProps {
  activeOrder: any;
  userName?: string;
  onNavigateToBooking: () => void;
  onNavigateToTracking: () => void;
  onNavigateToWhatsApp?: () => void;
  onNavigateToDirectory: () => void;
  onNavigateToProfile?: () => void;
}





const SERVICES = [
  { icon: 'bed-outline', title: 'Rawat Inap', desc: 'Pendamping siaga di kamar rawat inap.', tint: tone.tintMint, ink: colors.primaryDark },
  { icon: 'accessibility-outline', title: 'Pendampingan Lansia', desc: 'Menemani dan membantu kebutuhan harian lansia, nonmedis.', tint: tone.tintBlue, ink: '#1D4ED8' },
  { icon: 'heart-outline', title: 'Teman di Sisi Pasien', desc: 'Menemani pasien agar tidak merasa sendiri di rumah sakit.', tint: tone.tintPink, ink: '#BE185D' },
  { icon: 'time-outline', title: 'Shift Bergantian', desc: 'Paket 12 dan 24 jam dipegang mitra bergantian per shift.', tint: tone.tintAmber, ink: '#B45309' },
];

/** Alur pemesanan sesuai proses aplikasi. */
const STEPS = [
  { icon: 'add-circle-outline', title: 'Mulai Pesan', desc: 'Buka menu Pesan untuk membuat permintaan pendampingan.' },
  { icon: 'document-text-outline', title: 'Isi Informasi Pasien', desc: 'Lengkapi nama, usia, dan kondisi pasien yang akan didampingi.' },
  { icon: 'people-outline', title: 'Cari Mitra, Jadwal & Pembayaran', desc: 'Pilih mitra pendamping, tentukan jadwal, lalu selesaikan pembayaran.' },
  { icon: 'navigate-outline', title: 'Pantau Pesanan', desc: 'Ikuti status layanan di menu Aktivitas.' },
];

const ADVANTAGES = [
  { icon: 'shield-checkmark', title: 'Mitra Terverifikasi', desc: 'Dokumen mitra diperiksa admin sebelum mitra bisa bertugas.' },
  { icon: 'navigate', title: 'Status Pesanan', desc: 'Pantau progres layanan langsung dari aplikasi.' },
  { icon: 'chatbubbles', title: 'Foto Bukti Langkah', desc: 'Foto saat mitra tiba, mulai mendampingi, dan selesai shift.' },
];

// Petunjuk, ikon, dan langkah lokal; label status dari kamus bersama
// web+mobile (PR-21) agar tidak beda istilah dengan web.
const STATUS_META: Record<string, { hint: string; icon: string; step: number }> = {
  pending_payment: { hint: 'Selesaikan pembayaran agar pesanan diproses', icon: 'card-outline', step: 1 },
  verifying_payment: { hint: 'Bukti pembayaran diterima, admin sedang memeriksa', icon: 'hourglass-outline', step: 1 },
  waiting_mitra: { hint: 'Kami sedang mencarikan mitra pendamping', icon: 'search-outline', step: 2 },
  accepted: { hint: 'Pendamping Anda telah ditugaskan', icon: 'checkmark-circle-outline', step: 3 },
  in_transit: { hint: 'Mitra sedang dalam perjalanan', icon: 'car-outline', step: 3 },
  arrived: { hint: 'Pendamping sudah sampai di rumah sakit', icon: 'location-outline', step: 4 },
  in_progress: { hint: 'Layanan sedang berlangsung', icon: 'pulse-outline', step: 4 },
  service_done: { hint: 'Konfirmasi penyelesaian layanan Anda', icon: 'hourglass-outline', step: 5 },
  disputed: { hint: 'Laporan masalah Anda sedang diproses admin', icon: 'alert-circle-outline', step: 5 },
};

const TOTAL_STEPS = 5;

function greeting() {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat pagi';
  if (h < 15) return 'Selamat siang';
  if (h < 19) return 'Selamat sore';
  return 'Selamat malam';
}

/** Titik berdenyut untuk kartu pesanan aktif. */
function PulseDot() {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 850, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 850, easing: Easing.in(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] });
  const opacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });
  return (
    <View style={styles.pulseWrap}>
      <Animated.View style={[styles.pulseRing, { transform: [{ scale }], opacity }]} />
      <View style={styles.pulseCore} />
    </View>
  );
}

export default function UserHomeScreen({
  activeOrder,
  userName,
  onNavigateToBooking,
  onNavigateToTracking,
  onNavigateToWhatsApp,
  onNavigateToDirectory,
  onNavigateToProfile,
}: UserHomeScreenProps) {
  const [testimoni, setTestimoni] = useState<any[]>([]);
  const [profile, setProfile] = useState<{ full_name: string | null; avatar_url: string | null; email: string | null } | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfile = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return;
    const { data } = await supabase
      .from('users')
      .select('full_name, email, avatar_url')
      .eq('id', userId)
      .single();
    if (data) {
      setProfile({ full_name: data.full_name, email: data.email, avatar_url: data.avatar_url });
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const loadTestimoni = useCallback(async () => {
    // Testimoni publik hanya lewat RPC kolom aman (PR-04): tabel reviews
    // tidak lagi terbaca anon dan ulasan hidden tidak bocor.
    const { data } = await supabase.rpc('get_public_reviews', { p_limit: 6 });

    // Tidak ada data cadangan fiktif: bila kosong, seksi testimoni disembunyikan.
    setTestimoni(
      (data ?? []).map((r: any) => ({
        rating: Number(r.rating) || 0,
        comment: r.comment,
        name: r.reviewer_name || 'Keluarga Pasien',
      })),
    );
  }, []);

  useEffect(() => {
    loadTestimoni();
  }, [loadTestimoni]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadProfile(), loadTestimoni()]);
    setRefreshing(false);
  };

  const firstName = ((profile?.full_name || userName || '') as string).trim().split(' ')[0];
  const displayName = firstName || 'Keluarga Penjaga Hati';
  const statusMeta = activeOrder ? STATUS_META[activeOrder.status] : null;
  const statusLabel = activeOrder ? orderStatusLabel(activeOrder.status) : '';
  const progress = statusMeta ? Math.round((statusMeta.step / TOTAL_STEPS) * 100) : 0;

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {/* ── SAPAAN ─────────────────────────────────────── */}
      <View style={styles.greetRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greetSmall}>{greeting()},</Text>
          <Text style={styles.greetName} numberOfLines={1}>
            {displayName}
          </Text>
        </View>
        {onNavigateToProfile && (
          <TouchableOpacity
            style={styles.greetAvatar}
            onPress={onNavigateToProfile}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Buka profil saya"
          >
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.greetAvatarImage} resizeMode="cover" />
            ) : (
              <Text style={styles.greetAvatarText}>{displayName.charAt(0).toUpperCase()}</Text>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* ── KARTU UTAMA: pesanan aktif ATAU ajakan memesan ── */}
      {activeOrder && statusMeta ? (
        <TouchableOpacity
          style={styles.liveCard}
          onPress={onNavigateToTracking}
          activeOpacity={0.9}
          accessibilityRole="button"
          accessibilityLabel={`Pesanan aktif: ${statusLabel}. Ketuk untuk melacak.`}
        >
          <View style={styles.liveGlowA} />
          <View style={styles.liveGlowB} />

          <View style={styles.liveTopRow}>
            <View style={styles.liveChip}>
              <PulseDot />
              <Text style={styles.liveChipText}>PESANAN BERJALAN</Text>
            </View>
            <Text style={styles.liveOrderNo}>#{activeOrder.order_number || '—'}</Text>
          </View>

          <Text style={styles.liveStatus}>{statusLabel}</Text>
          <Text style={styles.liveHint}>{statusMeta.hint}</Text>

          <View style={styles.liveTrack}>
            <View style={[styles.liveTrackFill, { width: `${progress}%` }]} />
          </View>

          <View style={styles.liveMetaRow}>
            <View style={styles.liveMeta}>
              <Ionicons name="business-outline" size={13} color={tone.mintSoft} />
              <Text style={styles.liveMetaText} numberOfLines={1}>
                {activeOrder.hospitals?.name || 'Rumah sakit'}
              </Text>
            </View>
            <View style={styles.liveMeta}>
              <Ionicons name="person-outline" size={13} color={tone.mintSoft} />
              <Text style={styles.liveMetaText} numberOfLines={1}>
                {activeOrder.patient_name || 'Pasien'}
              </Text>
            </View>
          </View>

          <View style={styles.liveCta}>
            <Text style={styles.liveCtaText}>Lacak pesanan</Text>
            <Ionicons name="arrow-forward" size={15} color={tone.heroDeep} />
          </View>
        </TouchableOpacity>
      ) : (
        <View style={styles.heroCard}>
          <View style={styles.heroGlowA} />
          <View style={styles.heroGlowB} />

          <View style={styles.heroBadge}>
            <Ionicons name="shield-checkmark" size={12} color={tone.mintBright} />
            <Text style={styles.heroBadgeText}>PENDAMPING TERVERIFIKASI</Text>
          </View>

          <Text style={styles.heroTitle}>
            Tenang, ada yang{'\n'}menjaga tersayang.
          </Text>
          <Text style={styles.heroDesc}>
            Pesan pendamping pasien nonmedis, pantau layanannya langsung dari ponsel Anda.
          </Text>

          <TouchableOpacity
            style={styles.heroBtn}
            onPress={onNavigateToBooking}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Mulai pesan pendamping"
          >
            <Text style={styles.heroBtnText}>Mulai Pesan</Text>
            <View style={styles.heroBtnIcon}>
              <Ionicons name="arrow-forward" size={15} color={tone.onDark} />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* ── AKSI CEPAT ─────────────────────────────────── */}
      <View style={styles.quickRow}>
        <QuickAction icon="add-circle" label="Pesan Jaga" onPress={onNavigateToBooking} primary />
        <QuickAction icon="people" label="Cari Mitra" onPress={onNavigateToDirectory} />
        <QuickAction icon="pulse" label="Aktivitas" onPress={onNavigateToTracking} />
      </View>

      {/* ── LAYANAN ────────────────────────────────────── */}
      <SectionHead eyebrow="Layanan" title="Yang bisa kami bantu" />
      <View style={styles.serviceGrid}>
        {SERVICES.map((s) => (
          <View key={s.title} style={styles.serviceCard}>
            <View style={[styles.serviceIcon, { backgroundColor: s.tint }]}>
              <Ionicons name={s.icon as any} size={19} color={s.ink} />
            </View>
            <Text style={styles.serviceTitle}>{s.title}</Text>
            <Text style={styles.serviceDesc}>{s.desc}</Text>
          </View>
        ))}
      </View>

      {/* ── CARA KERJA ─────────────────────────────────── */}
      <SectionHead eyebrow="Cara kerja" title="Empat langkah saja" />
      <View style={styles.stepsCard}>
        {STEPS.map((s, i) => (
          <View key={s.title} style={styles.stepRow}>
            <View style={styles.stepRail}>
              <View style={styles.stepDot}>
                <Text style={styles.stepDotText}>{i + 1}</Text>
              </View>
              {i < STEPS.length - 1 && <View style={styles.stepLine} />}
            </View>
            <View style={styles.stepBody}>
              <View style={styles.stepTitleRow}>
                <Ionicons name={s.icon as any} size={15} color={colors.primary} />
                <Text style={styles.stepTitle}>{s.title}</Text>
              </View>
              <Text style={styles.stepDesc}>{s.desc}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* ── KEUNGGULAN ─────────────────────────────────── */}
      <SectionHead eyebrow="Keunggulan" title="Kenapa memilih Penjaga Hati" />
      <View style={styles.advCard}>
        {ADVANTAGES.map((a, i) => (
          <View key={a.title} style={[styles.advRow, i === ADVANTAGES.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={styles.advIcon}>
              <Ionicons name={a.icon as any} size={18} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.advTitle}>{a.title}</Text>
              <Text style={styles.advDesc}>{a.desc}</Text>
            </View>
          </View>
        ))}
      </View>

      {/* ── TESTIMONI (disembunyikan bila belum ada ulasan) ── */}
      {testimoni.length > 0 && (
        <>
          <SectionHead eyebrow="Testimoni" title="Kata keluarga pasien" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.testiScroll}
            snapToInterval={280}
            decelerationRate="fast"
          >
            {testimoni.map((t, i) => (
              <View key={i} style={styles.testiCard}>
                <View style={styles.testiStars}>
                  {Array.from({ length: 5 }).map((_, s) => (
                    <Ionicons
                      key={s}
                      name={s < t.rating ? 'star' : 'star-outline'}
                      size={12}
                      color={tone.star}
                    />
                  ))}
                </View>
                <Text style={styles.testiText} numberOfLines={5}>
                  “{t.comment}”
                </Text>
                <Text style={styles.testiName}>{t.name}</Text>
              </View>
            ))}
          </ScrollView>
        </>
      )}

      {/* ── BANTUAN: tombol CS, hanya bila nomor resmi terkonfigurasi ──── */}
      {onNavigateToWhatsApp ? (
      <TouchableOpacity
        style={styles.helpCard}
        onPress={onNavigateToWhatsApp}
        activeOpacity={0.9}
        accessibilityRole="button"
        accessibilityLabel="Hubungi layanan pelanggan lewat WhatsApp"
      >
        <View style={styles.helpIcon}>
          <Ionicons name="logo-whatsapp" size={20} color={colors.primaryDark} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.helpTitle}>Butuh bantuan?</Text>
          <Text style={styles.helpDesc}>Tim kami siap membantu lewat WhatsApp.</Text>
        </View>
        <Ionicons name="chevron-forward" size={17} color={colors.textLight} />
      </TouchableOpacity>
      ) : null}

      <Text style={styles.footNote}>Penjaga Hati Indonesia</Text>
    </ScrollView>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
  primary,
}: {
  icon: any;
  label: string;
  onPress: () => void;
  primary?: boolean;
}) {
  return (
    <TouchableOpacity
      style={styles.quickItem}
      onPress={onPress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={[styles.quickIcon, primary && styles.quickIconPrimary]}>
        <Ionicons name={icon} size={21} color={primary ? tone.onDark : colors.primaryDark} />
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

function SectionHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionEyebrow}>{eyebrow}</Text>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 120 },

  // Sapaan
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  greetSmall: { fontSize: 12.5, color: colors.textLight, fontWeight: '600' },
  greetName: { fontSize: 21, fontWeight: '900', color: colors.textDark, letterSpacing: -0.6, marginTop: 2 },
  greetAvatar: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetAvatarText: { fontSize: 17, fontWeight: '900', color: colors.primaryDark },
  greetAvatarImage: { width: '100%', height: '100%', borderRadius: 14, overflow: 'hidden' },

  // Kartu pesanan aktif
  liveCard: {
    backgroundColor: tone.heroDeep,
    borderRadius: 26,
    padding: 20,
    overflow: 'hidden',
    shadowColor: tone.heroDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 8,
  },
  liveGlowA: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: colors.primary,
    opacity: 0.32,
  },
  liveGlowB: {
    position: 'absolute',
    bottom: -70,
    left: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: tone.mintBright,
    opacity: 0.1,
  },
  liveTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingLeft: 9,
    paddingRight: 12,
    paddingVertical: 6,
  },
  liveChipText: { fontSize: 9.5, fontWeight: '900', color: tone.mintBright, letterSpacing: 1.1 },
  liveOrderNo: { fontSize: 11, fontWeight: '800', color: tone.onDarkMuted },
  liveStatus: { fontSize: 22, fontWeight: '900', color: tone.onDark, letterSpacing: -0.7, marginTop: 16 },
  liveHint: { fontSize: 12.5, color: tone.onDarkMuted, marginTop: 5, lineHeight: 18 },
  liveTrack: {
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginTop: 16,
    overflow: 'hidden',
  },
  liveTrackFill: { height: '100%', borderRadius: 3, backgroundColor: tone.mintBright },
  liveMetaRow: { flexDirection: 'row', gap: 16, marginTop: 14 },
  liveMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1 },
  liveMetaText: { fontSize: 11.5, color: tone.mintSoft, fontWeight: '600', flex: 1 },
  liveCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: tone.mintBright,
    borderRadius: 15,
    paddingVertical: 13,
    marginTop: 18,
  },
  liveCtaText: { fontSize: 13.5, fontWeight: '900', color: tone.heroDeep, letterSpacing: -0.2 },

  // Hero
  heroCard: {
    backgroundColor: tone.heroDeep,
    borderRadius: 26,
    padding: 22,
    overflow: 'hidden',
    shadowColor: tone.heroDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 8,
  },
  heroGlowA: {
    position: 'absolute',
    top: -70,
    right: -50,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: colors.primary,
    opacity: 0.35,
  },
  heroGlowB: {
    position: 'absolute',
    bottom: -80,
    left: -60,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: tone.mintBright,
    opacity: 0.09,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  heroBadgeText: { fontSize: 9.5, fontWeight: '900', color: tone.mintBright, letterSpacing: 1.1 },
  heroTitle: { fontSize: 27, lineHeight: 33, fontWeight: '900', color: tone.onDark, letterSpacing: -1, marginTop: 16 },
  heroDesc: { fontSize: 13, lineHeight: 20, color: tone.onDarkMuted, marginTop: 10 },
  heroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 6,
    marginTop: 20,
  },
  heroBtnText: { fontSize: 14, fontWeight: '900', color: tone.onDark, letterSpacing: -0.2 },
  heroBtnIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Aksi cepat
  quickRow: { flexDirection: 'row', gap: 10, marginTop: 18 },
  quickItem: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 15,
    alignItems: 'center',
    gap: 9,
  },
  quickIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickIconPrimary: { backgroundColor: colors.primary },
  quickLabel: { fontSize: 11.5, fontWeight: '800', color: colors.textDark },

  // Judul seksi
  sectionHead: { marginTop: 28, marginBottom: 13 },
  sectionEyebrow: {
    fontSize: 10,
    fontWeight: '900',
    color: colors.primary,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
  },
  sectionTitle: { fontSize: 18.5, fontWeight: '900', color: colors.textDark, letterSpacing: -0.5, marginTop: 4 },

  // Layanan
  serviceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  serviceCard: {
    width: '47.6%',
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 15,
  },
  serviceIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  serviceTitle: { fontSize: 13.5, fontWeight: '900', color: colors.textDark, marginTop: 12 },
  serviceDesc: { fontSize: 11.5, lineHeight: 17, color: colors.textLight, marginTop: 4 },

  // Langkah
  stepsCard: {
    backgroundColor: colors.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
  },
  stepRow: { flexDirection: 'row', gap: 13 },
  stepRail: { alignItems: 'center', width: 28 },
  stepDot: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotText: { fontSize: 12, fontWeight: '900', color: colors.primaryDark },
  stepLine: { flex: 1, width: 2, backgroundColor: colors.border, marginVertical: 4 },
  stepBody: { flex: 1, paddingBottom: 20 },
  stepTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  stepTitle: { fontSize: 13.5, fontWeight: '900', color: colors.textDark, flex: 1 },
  stepDesc: { fontSize: 11.5, lineHeight: 17.5, color: colors.textLight, marginTop: 4 },

  // Keunggulan
  advCard: {
    backgroundColor: colors.white,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 16,
  },
  advRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray100,
  },
  advIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  advTitle: { fontSize: 13.5, fontWeight: '900', color: colors.textDark },
  advDesc: { fontSize: 11.5, lineHeight: 17, color: colors.textLight, marginTop: 3 },

  // Testimoni
  testiScroll: { gap: 11, paddingRight: 4 },
  testiCard: {
    width: 270,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
  },
  testiStars: { flexDirection: 'row', gap: 2 },
  testiText: { fontSize: 12.5, lineHeight: 19, color: colors.textDark, marginTop: 10, fontStyle: 'italic' },
  testiName: { fontSize: 11.5, fontWeight: '800', color: colors.primaryDark, marginTop: 11 },

  // Bantuan
  helpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    backgroundColor: colors.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginTop: 28,
  },
  helpIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpTitle: { fontSize: 13.5, fontWeight: '900', color: colors.textDark },
  helpDesc: { fontSize: 11.5, color: colors.textLight, marginTop: 3 },

  footNote: {
    fontSize: 10.5,
    color: colors.gray300,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 26,
    letterSpacing: 0.5,
  },

  // Pulse
  pulseWrap: { width: 9, height: 9, alignItems: 'center', justifyContent: 'center' },
  pulseRing: { position: 'absolute', width: 9, height: 9, borderRadius: 5, backgroundColor: tone.mintBright },
  pulseCore: { width: 7, height: 7, borderRadius: 4, backgroundColor: tone.mintBright },
});
