import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, theme, tone } from '../theme/colors';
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





/**
 * Empat ubin layanan Arah B (maksimal 4, tanpa banner): Pesan
 * 8/12/24 jam dengan harga nyata dari service_packages (sumber
 * yang sama dengan BookingScreen) plus Bantuan Admin.
 */
const PACKAGE_TILES = [
  { hours: 8, icon: 'time-outline', title: 'Pesan 8 Jam', desc: 'Satu shift, satu mitra.' },
  { hours: 12, icon: 'people-outline', title: 'Pesan 12 Jam', desc: 'Dua shift bergantian.' },
  { hours: 24, icon: 'moon-outline', title: 'Pesan 24 Jam', desc: 'Tiga shift bergantian.' },
];

function formatRupiah(n: number) {
  return `Rp${n.toLocaleString('id-ID')}`;
}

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
  const [packagePrices, setPackagePrices] = useState<Record<number, number>>({});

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

  const loadPackagePrices = useCallback(async () => {
    const { data } = await supabase
      .from('service_packages')
      .select('duration_hours, customer_price')
      .order('duration_hours');
    const prices: Record<number, number> = {};
    for (const row of data ?? []) {
      const hours = Number(row.duration_hours);
      const price = Number(row.customer_price);
      if (hours > 0 && price > 0 && prices[hours] == null) prices[hours] = price;
    }
    setPackagePrices(prices);
  }, []);

  useEffect(() => {
    loadPackagePrices();
  }, [loadPackagePrices]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadProfile(), loadTestimoni(), loadPackagePrices()]);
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
          <View style={styles.liveTopRow}>
            <View style={styles.liveChip}>
              <Text style={styles.liveChipText}>Pesanan berjalan</Text>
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
              <Ionicons name="business-outline" size={13} color={theme.brandSoft} />
              <Text style={styles.liveMetaText} numberOfLines={1}>
                {activeOrder.hospitals?.name || 'Rumah sakit'}
              </Text>
            </View>
            <View style={styles.liveMeta}>
              <Ionicons name="person-outline" size={13} color={theme.brandSoft} />
              <Text style={styles.liveMetaText} numberOfLines={1}>
                {activeOrder.patient_name || 'Pasien'}
              </Text>
            </View>
          </View>

          <View style={styles.liveCta}>
            <Text style={styles.liveCtaText}>Lacak pesanan</Text>
            <Ionicons name="arrow-forward" size={15} color={theme.brandDeep} />
          </View>
        </TouchableOpacity>
      ) : (
        <View style={styles.heroCard}>
          <View style={styles.heroBadge}>
            <Ionicons name="shield-checkmark" size={12} color={theme.brandDeep} />
            <Text style={styles.heroBadgeText}>Pendamping terverifikasi</Text>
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
              <Ionicons name="arrow-forward" size={17} color={theme.brandDeep} />
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* ── 4 UBIN LAYANAN ─────────────────────────────── */}
      <SectionHead eyebrow="Layanan" title="Pesan pendamping" />
      <View style={styles.tileGrid}>
        {PACKAGE_TILES.map((t) => (
          <TouchableOpacity
            key={t.hours}
            style={styles.tile}
            onPress={onNavigateToBooking}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`${t.title}${packagePrices[t.hours] ? `, ${formatRupiah(packagePrices[t.hours])}` : ''}`}
          >
            <View style={styles.tileIcon}>
              <Ionicons name={t.icon as any} size={24} color={theme.brandStrong} />
            </View>
            <Text style={styles.tileTitle}>{t.title}</Text>
            <Text style={styles.tileDesc}>{t.desc}</Text>
            <Text style={styles.tilePrice}>
              {packagePrices[t.hours] ? formatRupiah(packagePrices[t.hours]) : 'Harga tampil saat memesan'}
            </Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={[styles.tile, styles.tileHelp, !onNavigateToWhatsApp && styles.tileDisabled]}
          onPress={onNavigateToWhatsApp}
          disabled={!onNavigateToWhatsApp}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Bantuan admin lewat WhatsApp"
          accessibilityState={{ disabled: !onNavigateToWhatsApp }}
        >
          <View style={[styles.tileIcon, styles.tileIconHelp]}>
            <Ionicons name="chatbubbles-outline" size={24} color={theme.brandDeep} />
          </View>
          <Text style={[styles.tileTitle, styles.tileTitleHelp]}>Bantuan Admin</Text>
          <Text style={[styles.tileDesc, styles.tileDescHelp]}>
            {onNavigateToWhatsApp
              ? 'Tanya lewat WhatsApp resmi.'
              : 'Nomor bantuan belum tersedia di aplikasi.'}
          </Text>
        </TouchableOpacity>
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

      <Text style={styles.footNote}>Penjaga Hati Indonesia</Text>
    </ScrollView>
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
  scroll: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 40, backgroundColor: theme.page },

  // Sapaan
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  greetSmall: { fontSize: 16, color: theme.muted, fontWeight: '600' },
  greetName: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: theme.ink, letterSpacing: -0.6, marginTop: 2 },
  greetAvatar: {
    width: 48,
    height: 48,
    borderRadius: theme.radiusTile,
    backgroundColor: theme.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  greetAvatarText: { fontSize: 20, fontWeight: '800', color: theme.brandDeep },
  greetAvatarImage: { width: '100%', height: '100%' },

  // Kartu pesanan aktif: satu bidang hijau pekat, tanpa glow/gradien
  liveCard: {
    backgroundColor: theme.brandDeep,
    borderRadius: theme.radiusHero,
    padding: 20,
  },
  liveTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  liveChip: {
    backgroundColor: theme.brandSoft,
    borderRadius: theme.radiusPill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  liveChipText: { fontSize: 13, fontWeight: '800', color: theme.brandDeep },
  liveOrderNo: { fontSize: 13, fontWeight: '700', color: theme.brandSoft },
  liveStatus: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: theme.surface, letterSpacing: -0.5, marginTop: 16 },
  liveHint: { fontSize: 15, color: theme.brandSoft, marginTop: 6, lineHeight: 22 },
  liveTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginTop: 16,
    overflow: 'hidden',
  },
  liveTrackFill: { height: '100%', borderRadius: 4, backgroundColor: theme.brandSoft },
  liveMetaRow: { flexDirection: 'row', gap: 16, marginTop: 14 },
  liveMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  liveMetaText: { fontSize: 14, color: theme.brandSoft, fontWeight: '600', flex: 1 },
  liveCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: theme.buttonPrimaryHeight,
    backgroundColor: theme.surface,
    borderRadius: theme.radiusPill,
    marginTop: 18,
  },
  liveCtaText: { fontSize: 16, fontWeight: '800', color: theme.brandDeep },

  // Hero ajakan pesan
  heroCard: {
    backgroundColor: theme.brandDeep,
    borderRadius: theme.radiusHero,
    padding: 22,
  },
  heroBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: theme.brandSoft,
    borderRadius: theme.radiusPill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  heroBadgeText: { fontSize: 13, fontWeight: '800', color: theme.brandDeep },
  heroTitle: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: theme.surface, letterSpacing: -0.6, marginTop: 16 },
  heroDesc: { fontSize: 16, lineHeight: 24, color: theme.brandSoft, marginTop: 10 },
  // Tombol pesan: satu-satunya kuning di beranda.
  heroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: theme.buttonPrimaryHeight,
    backgroundColor: theme.accent,
    borderRadius: theme.radiusPill,
    paddingHorizontal: 22,
    marginTop: 20,
  },
  heroBtnText: { fontSize: 16, fontWeight: '800', color: theme.brandDeep },
  heroBtnIcon: { alignItems: 'center', justifyContent: 'center' },

  // Judul seksi
  sectionHead: { marginTop: 28, marginBottom: 14 },
  sectionEyebrow: {
    fontSize: 13,
    fontWeight: '800',
    color: theme.brandStrong,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  sectionTitle: { fontSize: 20, lineHeight: 26, fontWeight: '800', color: theme.ink, letterSpacing: -0.4, marginTop: 4 },

  // 4 ubin layanan
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    width: '47.8%',
    flexGrow: 1,
    minHeight: 148,
    backgroundColor: theme.surface,
    borderRadius: theme.radiusTile,
    padding: 16,
    shadowColor: theme.brandDeep,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  tileHelp: { backgroundColor: theme.brandDeep },
  tileDisabled: { opacity: 0.75 },
  tileIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.radiusTile,
    backgroundColor: theme.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileIconHelp: { backgroundColor: theme.brandSoft },
  tileTitle: { fontSize: 17, fontWeight: '800', color: theme.ink, marginTop: 12 },
  tileTitleHelp: { color: theme.surface },
  tileDesc: { fontSize: 14, lineHeight: 20, color: theme.muted, marginTop: 4 },
  tileDescHelp: { color: theme.brandSoft },
  tilePrice: { fontSize: 18, fontWeight: '800', color: theme.brandDeep, marginTop: 10 },

  // Langkah
  stepsCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radiusCard,
    padding: 18,
  },
  stepRow: { flexDirection: 'row', gap: 13 },
  stepRail: { alignItems: 'center', width: 32 },
  stepDot: {
    width: 32,
    height: 32,
    borderRadius: theme.radiusPill,
    backgroundColor: theme.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotText: { fontSize: 14, fontWeight: '800', color: theme.brandDeep },
  stepLine: { flex: 1, width: 2, backgroundColor: theme.line, marginVertical: 4 },
  stepBody: { flex: 1, paddingBottom: 20 },
  stepTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  stepTitle: { fontSize: 16, fontWeight: '800', color: theme.ink, flex: 1 },
  stepDesc: { fontSize: 14, lineHeight: 21, color: theme.muted, marginTop: 4 },

  // Keunggulan
  advCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radiusCard,
    paddingHorizontal: 16,
  },
  advRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: theme.line,
  },
  advIcon: {
    width: 48,
    height: 48,
    borderRadius: theme.radiusTile,
    backgroundColor: theme.brandSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  advTitle: { fontSize: 16, fontWeight: '800', color: theme.ink },
  advDesc: { fontSize: 14, lineHeight: 21, color: theme.muted, marginTop: 3 },

  // Testimoni nyata dari RPC; kosong = seksi disembunyikan
  testiScroll: { gap: 12, paddingRight: 4 },
  testiCard: {
    width: 270,
    backgroundColor: theme.surface,
    borderRadius: theme.radiusCard,
    padding: 18,
  },
  testiStars: { flexDirection: 'row', gap: 2 },
  testiText: { fontSize: 15, lineHeight: 22, color: theme.ink, marginTop: 10 },
  testiName: { fontSize: 14, fontWeight: '800', color: theme.brandDeep, marginTop: 12 },

  footNote: {
    fontSize: 13,
    color: theme.muted,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 28,
  },
});
