import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { normalizeOrderStatus } from '@penjaga-hati/utils';

/**
 * Stepper alur layanan gaya "tracking Shopee" — 4 fase sesuai alur kerja mitra.
 * Fase dipetakan persis ke 4 step laporan foto mitra (order_photos.step):
 *   accepted → arrived → started → completed
 * Foto laporan mitra tampil sebagai thumbnail di dalam tiap fase.
 */

export interface TimelineEvent {
  id?: string;
  event_type: string;
  status_before?: string | null;
  status_after?: string | null;
  details?: any;
  triggered_by?: string | null;
  created_at: string;
}

export interface OrderPhoto {
  id: string;
  step: string;
  photo_url: string | null;
  notes: string | null;
  created_at: string;
}

interface Phase {
  key: string;
  photoStep: string;
  title: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Ambang STATUS_RANK agar fase ini dianggap selesai. */
  doneRank: number;
  /** status_after pada timeline yang menandai waktu fase ini. */
  timeStatuses: string[];
}

// Ranking progres status order (naik = makin jauh).
const STATUS_RANK: Record<string, number> = {
  pending_payment: 0,
  verifying_payment: 0,
  waiting_mitra: 0,
  accepted: 1,
  in_transit: 1,
  arrived: 2,
  in_progress: 3,
  service_done: 4,
  completed: 4,
};

const PHASES: Phase[] = [
  {
    key: 'accepted',
    photoStep: 'accepted',
    title: 'Mitra Menerima Tugas',
    icon: 'checkmark-circle-outline',
    doneRank: 1,
    timeStatuses: ['accepted'],
  },
  {
    key: 'arrived',
    photoStep: 'arrived',
    title: 'Mitra Tiba di Lokasi',
    icon: 'location-outline',
    doneRank: 2,
    timeStatuses: ['arrived'],
  },
  {
    key: 'started',
    photoStep: 'started',
    title: 'Pendampingan Dimulai',
    icon: 'pulse-outline',
    doneRank: 3,
    timeStatuses: ['in_progress'],
  },
  {
    key: 'completed',
    photoStep: 'completed',
    title: 'Pendampingan Selesai',
    icon: 'flag-outline',
    doneRank: 4,
    timeStatuses: ['service_done', 'completed'],
  },
];

/** Petunjuk kontekstual untuk fase yang sedang aktif, per status. */
function activeHint(rawStatus: string, mitraName: string): string {
  switch (normalizeOrderStatus(rawStatus)) {
    case 'pending_payment':
      return 'Selesaikan pembayaran agar pesanan diproses.';
    case 'verifying_payment':
      return 'Bukti pembayaran diterima, admin sedang memeriksa.';
    case 'waiting_mitra':
      return 'Sedang mencarikan mitra pendamping terbaik untuk Anda.';
    case 'accepted':
    case 'in_transit':
      return `${mitraName} sedang menuju lokasi Anda.`;
    case 'arrived':
      return `${mitraName} sudah di lokasi, menunggu memulai pendampingan.`;
    case 'in_progress':
      return 'Pendampingan sedang berlangsung.';
    case 'service_done':
      return 'Menunggu konfirmasi penyelesaian dari Anda.';
    default:
      return '';
  }
}

function formatTime(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  return new Date(dateStr)
    .toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    .replace(',', ' •');
}

type PhaseState = 'done' | 'active' | 'pending';

/** Garis konektor vertikal yang "mengisi" dari atas ke bawah saat fase selesai. */
function Connector({ filled }: { filled: boolean }) {
  const anim = useRef(new Animated.Value(filled ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(anim, {
      toValue: filled ? 1 : 0,
      duration: 700,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [filled, anim]);

  const height = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={styles.connectorTrack}>
      <Animated.View style={[styles.connectorFill, { height }]} />
    </View>
  );
}

/** Node lingkaran fase: done (checkmark pop), active (pulse ring), pending. */
function PhaseNode({ state, icon }: { state: PhaseState; icon: keyof typeof Ionicons.glyphMap }) {
  const pop = useRef(new Animated.Value(state === 'done' ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (state === 'done') {
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
    }
  }, [state, pop]);

  useEffect(() => {
    if (state !== 'active') {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1100, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [state, pulse]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] });
  const popScale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });

  return (
    <View style={styles.nodeWrap}>
      {state === 'active' && (
        <Animated.View
          style={[styles.pulseRing, { transform: [{ scale: ringScale }], opacity: ringOpacity }]}
        />
      )}
      <View
        style={[
          styles.node,
          state === 'done' && styles.nodeDone,
          state === 'active' && styles.nodeActive,
        ]}
      >
        {state === 'done' ? (
          <Animated.View style={{ transform: [{ scale: popScale }] }}>
            <Ionicons name="checkmark" size={18} color="#FFF" />
          </Animated.View>
        ) : (
          <Ionicons
            name={icon}
            size={17}
            color={state === 'active' ? colors.primary : colors.gray300}
          />
        )}
      </View>
    </View>
  );
}

interface OrderTrackingFlowProps {
  status: string;
  mitraName: string;
  timeline: TimelineEvent[];
  photos: OrderPhoto[];
}

export default function OrderTrackingFlow({ status, mitraName, timeline, photos }: OrderTrackingFlowProps) {
  const rank = STATUS_RANK[normalizeOrderStatus(status)] ?? 0;
  const isCancelled = status === 'cancelled';

  // Kelompokkan foto per step laporan mitra.
  const photosByStep = useMemo(() => {
    const map: Record<string, OrderPhoto[]> = {};
    for (const p of photos) {
      if (!p.photo_url) continue;
      (map[p.step] ||= []).push(p);
    }
    return map;
  }, [photos]);

  // Index fase aktif = fase pertama yang belum selesai.
  const activeIndex = PHASES.findIndex((ph) => rank < ph.doneRank);

  const phaseTime = (ph: Phase): string | null => {
    const ev = timeline.find((t) => t.status_after && ph.timeStatuses.includes(t.status_after));
    return ev?.created_at ?? null;
  };

  const [preview, setPreview] = useState<OrderPhoto | null>(null);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Alur Layanan</Text>

      {PHASES.map((ph, idx) => {
        const done = rank >= ph.doneRank;
        const isActive = !isCancelled && idx === activeIndex;
        const state: PhaseState = done ? 'done' : isActive ? 'active' : 'pending';
        const stepPhotos = photosByStep[ph.photoStep] ?? [];
        const time = formatTime(phaseTime(ph));

        return (
          <View key={ph.key} style={styles.phaseRow}>
            <View style={styles.nodeCol}>
              <PhaseNode state={state} icon={ph.icon} />
              {idx < PHASES.length - 1 && <Connector filled={done} />}
            </View>

            <View style={styles.phaseBody}>
              <View style={styles.phaseHead}>
                <Text style={[styles.phaseTitle, state === 'pending' && styles.phaseTitlePending]}>
                  {ph.title}
                </Text>
                {time && <Text style={styles.phaseTime}>{time}</Text>}
              </View>

              {isActive && (
                <Text style={styles.phaseHint}>{activeHint(status, mitraName)}</Text>
              )}

              {stepPhotos.length > 0 && (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.photoStrip}
                >
                  {stepPhotos.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      activeOpacity={0.8}
                      onPress={() => setPreview(p)}
                      style={styles.thumbWrap}
                    >
                      <Image source={{ uri: p.photo_url! }} style={styles.thumb} resizeMode="cover" />
                      <View style={styles.thumbBadge}>
                        <Ionicons name="camera" size={11} color="#FFF" />
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        );
      })}

      {/* Modal preview foto laporan */}
      <Modal visible={!!preview} transparent animationType="fade" onRequestClose={() => setPreview(null)}>
        <View style={styles.previewOverlay}>
          <View style={styles.previewCard}>
            {preview?.photo_url && (
              <Image source={{ uri: preview.photo_url }} style={styles.previewImg} resizeMode="contain" />
            )}
            {preview?.notes && <Text style={styles.previewNotes}>{preview.notes}</Text>}
            <Text style={styles.previewTime}>{formatTime(preview?.created_at)}</Text>
            <TouchableOpacity style={styles.previewClose} onPress={() => setPreview(null)}>
              <Ionicons name="close" size={20} color="#FFF" />
              <Text style={styles.previewCloseText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '900',
    color: colors.textDark,
    marginBottom: 16,
    letterSpacing: -0.2,
  },
  phaseRow: { flexDirection: 'row' },
  nodeCol: { alignItems: 'center', width: 40 },
  nodeWrap: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  node: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.gray100,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nodeDone: { backgroundColor: colors.primary, borderColor: colors.primary },
  nodeActive: { backgroundColor: colors.white, borderColor: colors.primary },
  pulseRing: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
  },
  connectorTrack: { width: 3, flex: 1, minHeight: 34, backgroundColor: colors.border, borderRadius: 2, marginVertical: 2 },
  connectorFill: { width: '100%', backgroundColor: colors.primary, borderRadius: 2 },
  phaseBody: { flex: 1, marginLeft: 12, paddingBottom: 20 },
  phaseHead: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  phaseTitle: { fontSize: 14.5, fontWeight: '800', color: colors.textDark, flex: 1 },
  phaseTitlePending: { color: colors.textLight, fontWeight: '600' },
  phaseTime: { fontSize: 11, color: colors.textLight, fontWeight: '600', marginTop: 2 },
  phaseHint: { fontSize: 12.5, color: colors.primaryDark, marginTop: 4, lineHeight: 18, fontWeight: '600' },
  photoStrip: { gap: 8, marginTop: 10, paddingVertical: 2 },
  thumbWrap: { position: 'relative' },
  thumb: { width: 60, height: 60, borderRadius: 12, backgroundColor: colors.gray100 },
  thumbBadge: {
    position: 'absolute',
    right: 4,
    bottom: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(6,45,40,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6,45,40,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  previewCard: { backgroundColor: colors.white, borderRadius: 22, padding: 16, width: '100%', maxWidth: 420 },
  previewImg: { width: '100%', height: 340, borderRadius: 14, backgroundColor: colors.gray100 },
  previewNotes: { fontSize: 14, color: colors.textDark, marginTop: 14, lineHeight: 20 },
  previewTime: { fontSize: 12, color: colors.textLight, marginTop: 8, fontWeight: '600' },
  previewClose: {
    marginTop: 16,
    height: 46,
    borderRadius: 14,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  previewCloseText: { color: '#FFF', fontWeight: '800', fontSize: 14 },
});
