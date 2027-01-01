import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, ScrollView, ActivityIndicator, Linking, RefreshControl, Modal, TextInput, Platform, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, theme } from '../theme/colors';
import { fetchOrderDetail, fetchOrderPhotos, confirmCompletion, cancelOrder, CANCELLABLE_STATUSES, subscribeOrderTimeline, subscribeOrderPhotos, subscribeOrderUpdates } from '../utils/orders';
import { countUnreadMessages, subscribeMessages } from '../utils/messages';
import ReviewForm from '../components/ReviewForm';
import OrderHistoryList from '../components/OrderHistoryList';
import OrderTrackingFlow from '../components/OrderTrackingFlow';
import { normalizeOrderStatus, orderStatusLabel } from '@penjaga-hati/utils';

interface TrackingScreenProps {
  activeOrder: any;
  userId: string;
  onContactWhatsApp?: () => void;
  onOpenChat?: () => void;
  onRefresh?: () => void;
}

// Meta tampilan untuk log aktivitas (per event_type pada order_timeline).
const EVENT_META: Record<string, { label: string; icon: string; color: string }> = {
  created: { label: 'Pesanan Dibuat', icon: 'document-text-outline', color: '#4E6155' },
  payment_pending: { label: 'Bukti Pembayaran Diunggah', icon: 'card-outline', color: '#8A5A00' },
  payment_verified: { label: 'Pembayaran Diverifikasi', icon: 'shield-checkmark-outline', color: '#0B7A3E' },
  payment_rejected: { label: 'Pembayaran Ditolak', icon: 'close-circle-outline', color: '#C62828' },
  mitra_assigned: { label: 'Ditawarkan ke Mitra', icon: 'person-add-outline', color: '#0B7A3E' },
  mitra_offer_expired: { label: 'Tawaran Kedaluwarsa, Mencari Kandidat Berikutnya', icon: 'hourglass-outline', color: '#8A5A00' },
  dispatch_exhausted: { label: 'Pencarian Otomatis Habis, Admin Memilih Mitra', icon: 'alert-circle-outline', color: '#8A5A00' },
  dispatch_escalated: { label: 'Admin Diberi Tahu Segmen Belum Ada Mitra', icon: 'notifications-outline', color: '#8A5A00' },
  handover_checkin: { label: 'Mitra Pengganti Check-in Serah Terima', icon: 'swap-horizontal-outline', color: '#0B7A3E' },
  handover_escalated: { label: 'Admin Dieskalasi Soal Serah Terima', icon: 'alert-circle-outline', color: '#8A5A00' },
  mitra_accepted: { label: 'Mitra Menerima Tugas', icon: 'checkmark-circle-outline', color: '#0B7A3E' },
  mitra_rejected: { label: 'Mitra Menolak Tugas', icon: 'close-outline', color: '#C62828' },
  in_transit: { label: 'Mitra Menuju Lokasi', icon: 'car-outline', color: '#0B7A3E' },
  arrived: { label: 'Mitra Tiba di Lokasi', icon: 'location-outline', color: '#0B7A3E' },
  in_progress: { label: 'Pendampingan Dimulai', icon: 'pulse-outline', color: '#0B7A3E' },
  completed: { label: 'Pendampingan Selesai', icon: 'flag-outline', color: '#0B7A3E' },
  cancelled: { label: 'Pesanan Dibatalkan', icon: 'close-circle-outline', color: '#C62828' },
  refund_processed: { label: 'Refund Terkirim', icon: 'cash-outline', color: '#0B7A3E' },
  reviewed: { label: 'Ulasan Dikirim', icon: 'star-outline', color: '#B7791F' },
  // Event hasil trigger DB (session19): event_type = status baru.
  accepted: { label: 'Mitra Menerima Tugas', icon: 'checkmark-circle-outline', color: '#0B7A3E' },
  waiting_mitra: { label: 'Mencari Mitra', icon: 'hourglass-outline', color: '#8A5A00' },
  service_done: { label: 'Menunggu Konfirmasi Selesai', icon: 'flag-outline', color: '#8A5A00' },
  pending_payment: { label: 'Menunggu Pembayaran', icon: 'card-outline', color: '#8A5A00' },
};

const ACTOR_LABEL: Record<string, string> = { user: 'Anda', mitra: 'Mitra', admin: 'Admin', owner: 'Owner', system: 'Sistem' };

/** Ikon/label/warna per event — fallback untuk event tak dikenal. */
function getEventMeta(ev: any) {
  return EVENT_META[ev.event_type]
    || { label: ev.status_after ? getStatusLabel(ev.status_after) : 'Update Pesanan', icon: 'ellipse-outline', color: '#0B7A3E' };
}

/** Detail tambahan dari kolom details (jsonb) untuk konteks lebih kaya. */
function getEventDetail(ev: any): string | null {
  const d = ev?.details;
  if (!d) return null;
  if (typeof d === 'string') return d;
  if (d.cancellation_reason) return `Alasan: ${d.cancellation_reason}`;
  if (d.reason) return `Alasan: ${d.reason}`;
  if (d.note || d.notes) return String(d.note || d.notes);
  return null;
}

/** Waktu relatif ringkas bahasa Indonesia. */
function relativeTime(dateStr?: string): string {
  if (!dateStr) return '';
  const diff = Date.now() - new Date(dateStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} mnt lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} hr lalu`;
  return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
}

/** Jam presisi (HH.mm) untuk meta baris. */
function exactTime(dateStr?: string): string {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function sameDay(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const da = new Date(a);
  const db = new Date(b);
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}

function dayLabel(dateStr?: string): string {
  if (!dateStr) return '';
  const today = new Date();
  if (sameDay(dateStr, today.toISOString())) return 'Hari Ini';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (sameDay(dateStr, yesterday.toISOString())) return 'Kemarin';
  return new Date(dateStr).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' });
}

export default function TrackingScreen({ activeOrder, userId, onContactWhatsApp, onOpenChat, onRefresh }: TrackingScreenProps) {
  const [order, setOrder] = useState<any>(activeOrder);
  const [photos, setPhotos] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [cancelVisible, setCancelVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);

  const orderId = activeOrder?.id;

  const loadData = useCallback(async () => {
    if (!orderId) return;
    const [detail, photoList, unread] = await Promise.all([
      fetchOrderDetail(orderId),
      fetchOrderPhotos(orderId),
      countUnreadMessages(orderId, userId),
    ]);
    if (detail) setOrder(detail);
    setPhotos(photoList);
    setUnreadChat(unread);
  }, [orderId, userId]);

  // Badge chat ikut update realtime saat mitra mengirim pesan baru.
  useEffect(() => {
    if (!orderId) return;
    return subscribeMessages(orderId, (msg) => {
      if (msg.sender_id !== userId) setUnreadChat((n) => n + 1);
    });
  }, [orderId, userId]);

  useEffect(() => {
    setOrder(activeOrder);
    if (orderId) {
      setLoading(true);
      loadData().finally(() => setLoading(false));
    }
  }, [orderId, activeOrder, loadData]);

  // Realtime: status berubah ATAU foto laporan mitra baru -> muat ulang otomatis.
  useEffect(() => {
    if (!orderId) return;
    const reload = () => {
      fetchOrderDetail(orderId).then((d) => d && setOrder(d));
      fetchOrderPhotos(orderId).then(setPhotos);
    };
    const unsubTimeline = subscribeOrderTimeline(orderId, reload);
    const unsubPhotos = subscribeOrderPhotos(orderId, reload);
    // UPDATE langsung pada orders (menutup celah event tanpa timeline).
    const unsubOrders = subscribeOrderUpdates(orderId, userId, () => {
      reload();
      onRefresh?.();
    });
    return () => {
      unsubTimeline();
      unsubPhotos();
      unsubOrders();
    };
  }, [orderId, userId, onRefresh]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadData();
    onRefresh?.();
    setRefreshing(false);
  };

  const handleConfirmCompletion = async () => {
    Alert.alert('Konfirmasi Selesai', 'Apakah Anda yakin pendampingan ini telah selesai?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Ya, Selesai',
        onPress: async () => {
          setConfirming(true);
          const res = await confirmCompletion(orderId, userId);
          setConfirming(false);
          if (res.success) {
            Alert.alert('Berhasil', 'Terima kasih telah mengonfirmasi penyelesaian tugas.');
            await loadData();
            onRefresh?.();
          } else {
            Alert.alert('Gagal', res.error || 'Tidak dapat mengonfirmasi.');
          }
        },
      },
    ]);
  };

  const handleCancelOrder = async () => {
    if (cancelReason.trim().length < 5) {
      Alert.alert('Alasan Kurang Jelas', 'Mohon tuliskan alasan pembatalan minimal 5 karakter.');
      return;
    }
    setCancelling(true);
    const res = await cancelOrder(orderId, userId, cancelReason);
    setCancelling(false);
    if (res.success) {
      setCancelVisible(false);
      setCancelReason('');
      Alert.alert('Pesanan Dibatalkan', res.message || 'Pesanan berhasil dibatalkan.');
      await loadData();
      onRefresh?.();
    } else {
      Alert.alert('Gagal', res.error || 'Tidak dapat membatalkan pesanan.');
    }
  };

  if (!activeOrder) {
    return (
      <ScrollView
        style={styles.flexContainer}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.emptyHero}>
          <Ionicons name="pulse-outline" size={56} color={colors.primary} />
          <Text style={styles.emptyTitle}>Tidak Ada Layanan Aktif</Text>
          <Text style={styles.emptyDesc}>Anda belum memiliki pesanan pendamping yang sedang berjalan saat ini.</Text>
        </View>
        <OrderHistoryList userId={userId} refreshKey={refreshing ? 1 : 0} />
      </ScrollView>
    );
  }

  const status = order?.status || activeOrder.status;
  const payment = Array.isArray(order?.payments) ? order.payments[0] : order?.payments || null;
  const timeline = order?.order_timeline || [];
  const review = Array.isArray(order?.reviews) ? order.reviews[0] : order?.reviews || null;
  const cancellation = Array.isArray(order?.order_cancellations)
    ? order.order_cancellations[0]
    : order?.order_cancellations || null;

  const mitra = order?.mitras || null;
  const mitraName = mitra?.users?.full_name || 'Mencari Mitra';
  const mitraPhone = mitra?.users?.phone || null;
  const mitraRating = mitra?.average_rating ? Number(mitra.average_rating).toFixed(1) : 'Belum ada ulasan';

  const isCompleted = status === 'completed';
  const isServiceDone = status === 'service_done';

  const formatTime = (dateStr?: string) => {
    if (!dateStr) return null;
    return new Date(dateStr).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ' •');
  };

  // Progres 4 fase (selaras dengan OrderTrackingFlow & alur kerja mitra).
  const STATUS_RANK: Record<string, number> = {
    pending_payment: 0, verifying_payment: 0, waiting_mitra: 0, accepted: 1, in_transit: 1,
    arrived: 2, in_progress: 3, service_done: 4, completed: 4,
  };
  const TOTAL_PHASES = 4;
  const donePhases = status === 'cancelled' ? 0 : Math.max(0, STATUS_RANK[normalizeOrderStatus(status)] ?? 0);

  const pkg = order?.service_packages || null;
  const hospital = order?.hospitals || activeOrder.hospitals || null;

  // Estimasi selesai = jadwal mulai + durasi paket.
  const etaText = (() => {
    const start = order?.start_datetime;
    const hours = pkg?.duration_hours ? Number(pkg.duration_hours) : null;
    if (!start || !hours) return null;
    const end = new Date(new Date(start).getTime() + hours * 3600 * 1000);
    return end.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ' •');
  })();

  const fmtRupiah = (n: any) => (n == null ? '-' : `Rp ${Number(n).toLocaleString('id-ID')}`);

  // Bilah segmen shift Arah B: jam dari jadwal mulai + durasi paket
  // nyata, dibagi per 8 jam (pola shift yang sama dengan penjelasan
  // paket di Booking). Nama mitra hanya segmen pertama yang datanya
  // ada di pesanan; segmen lanjutan jujur "Mitra bergantian" sampai
  // penugasan segmennya tampil, bukan nama karangan.
  const shiftSegments = (() => {
    const start = order?.start_datetime || activeOrder.start_datetime;
    const hours = pkg?.duration_hours ? Number(pkg.duration_hours) : null;
    if (!start || !hours || status === 'cancelled') return [];
    const startMs = new Date(start).getTime();
    if (!Number.isFinite(startMs)) return [];
    const jam = (ms: number) =>
      new Date(ms).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
    const now = Date.now();
    const cells: { label: string; name: string; state: 'done' | 'active' | 'todo'; stateLabel: string }[] = [];
    let offset = 0;
    let index = 0;
    while (offset < hours) {
      const span = Math.min(8, hours - offset);
      const segStart = startMs + offset * 3600 * 1000;
      const segEnd = segStart + span * 3600 * 1000;
      const state = isCompleted || now >= segEnd ? 'done' : now >= segStart ? 'active' : 'todo';
      cells.push({
        label: `${jam(segStart)}–${jam(segEnd)}`,
        name: index === 0 ? (mitra ? mitraName : 'Belum ada mitra') : 'Mitra bergantian',
        state,
        stateLabel: state === 'done' ? 'Selesai' : state === 'active' ? 'Berlangsung' : 'Berikutnya',
      });
      offset += span;
      index += 1;
    }
    return cells;
  })();

  return (
    <ScrollView
      style={styles.flexContainer}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Status hero: fokus utama halaman (gaya Grab) */}
      <View style={styles.statusHero}>
        <View style={styles.statusHeroTop}>
          <View style={styles.statusHeroPill}>
            <Text style={styles.statusHeroPillText}>{getStatusLabel(status)}</Text>
          </View>
          <Text style={styles.statusHeroOrderNo}>#{order?.order_number || '...'}</Text>
        </View>
        <Text style={styles.statusHeroPatient} numberOfLines={1}>
          {order?.patient_name || activeOrder.patient_name}
        </Text>
        <Text style={styles.statusHeroHospital} numberOfLines={1}>
          {order?.hospitals?.name || activeOrder.hospitals?.name || 'Rumah sakit'}
        </Text>
        <View style={styles.heroProgressTrack}>
          <View
            style={[
              styles.heroProgressFill,
              { width: `${(donePhases / TOTAL_PHASES) * 100}%` },
            ]}
          />
        </View>
        <Text style={styles.heroProgressLabel}>
          {donePhases} dari {TOTAL_PHASES} fase selesai
        </Text>
      </View>

      {shiftSegments.length > 0 && (
        <View style={styles.segmentCard}>
          <Text style={styles.segmentTitle}>Segmen shift</Text>
          <View style={styles.segmentRow}>
            {shiftSegments.map((seg, i) => (
              <View
                key={`${seg.label}-${i}`}
                style={[
                  styles.segmentCell,
                  seg.state === 'active' && styles.segmentCellActive,
                  seg.state === 'done' && styles.segmentCellDone,
                ]}
              >
                <Text style={[styles.segmentJam, seg.state === 'active' && styles.segmentTextOnBrand]}>{seg.label}</Text>
                <Text
                  style={[styles.segmentName, seg.state === 'active' && styles.segmentTextOnBrand]}
                  numberOfLines={1}
                >
                  {seg.name}
                </Text>
                <Text style={[styles.segmentState, seg.state === 'active' && styles.segmentTextOnBrand]}>
                  {seg.stateLabel}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Kartu Mitra */}
      <View style={styles.mitraCard}>
        <View style={styles.avatarPlaceholderLarge}>
          {mitra ? (
            <Text style={styles.avatarInitial}>{mitraName.charAt(0).toUpperCase()}</Text>
          ) : (
            <Ionicons name="person-outline" size={26} color={theme.brandStrong} />
          )}
        </View>
        <View style={styles.mitraMeta}>
          <Text style={styles.mitraCardLabel}>Mitra pendamping</Text>
          <Text style={styles.companionName} numberOfLines={1}>{mitraName}</Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color={theme.focus} />
            <Text style={styles.ratingText}> {mitra ? `${mitraRating} • Terverifikasi` : 'Admin sedang mencarikan mitra'}</Text>
          </View>
        </View>
      </View>

      <View style={styles.actionRow}>
        {/* Chat in-app jadi kanal utama; WhatsApp tetap tersedia sebagai cadangan */}
        <TouchableOpacity
          style={[styles.btnHalf, styles.btnOutline]}
          onPress={onOpenChat}
          disabled={!onOpenChat}
        >
          <Ionicons name="chatbubble-ellipses" size={18} color={colors.primary} />
          <Text style={[styles.btnHalfText, styles.textPrimary]}>Chat</Text>
          {unreadChat > 0 && (
            <View style={styles.chatBadge}>
              <Text style={styles.chatBadgeText}>{unreadChat > 9 ? '9+' : unreadChat}</Text>
            </View>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.btnHalf, styles.btnPrimary, !mitraPhone && { opacity: 0.5 }]}
          onPress={() => mitraPhone ? Linking.openURL(`tel:${mitraPhone}`) : Alert.alert('Info', 'Nomor mitra belum tersedia.')}
          disabled={!mitraPhone}
        >
          <Ionicons name="call" size={18} color="#FFF" />
          <Text style={styles.btnHalfText}>Telepon</Text>
        </TouchableOpacity>
        {onContactWhatsApp ? (
          <TouchableOpacity style={styles.btnIcon} onPress={onContactWhatsApp} accessibilityLabel="Hubungi lewat WhatsApp">
            <Ionicons name="logo-whatsapp" size={20} color={theme.brand} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Alur layanan animasi 4 fase (foto laporan mitra tampil di dalam tiap fase) */}
      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
      ) : (
        <OrderTrackingFlow
          status={status}
          mitraName={mitraName}
          timeline={timeline}
          photos={photos}
        />
      )}

      {/* Kartu Detail Pesanan */}
      <View style={styles.detailCard}>
        <Text style={styles.detailTitle}>Detail Pesanan</Text>

        <View style={styles.detailRow}>
          <Ionicons name="person-outline" size={16} color={colors.textLight} />
          <Text style={styles.detailLabel}>Pasien</Text>
          <Text style={styles.detailValue} numberOfLines={1}>
            {order?.patient_name || '-'}
            {order?.patient_age ? ` • ${order.patient_age} th` : ''}
          </Text>
        </View>
        {!!order?.patient_condition && (
          <View style={styles.detailRow}>
            <Ionicons name="medkit-outline" size={16} color={colors.textLight} />
            <Text style={styles.detailLabel}>Kondisi</Text>
            <Text style={styles.detailValue} numberOfLines={2}>{order.patient_condition}</Text>
          </View>
        )}
        <View style={styles.detailRow}>
          <Ionicons name="business-outline" size={16} color={colors.textLight} />
          <Text style={styles.detailLabel}>Lokasi</Text>
          <Text style={styles.detailValue} numberOfLines={2}>
            {hospital?.name || '-'}{hospital?.city ? `, ${hospital.city}` : ''}
          </Text>
        </View>
        {!!pkg?.name && (
          <View style={styles.detailRow}>
            <Ionicons name="ribbon-outline" size={16} color={colors.textLight} />
            <Text style={styles.detailLabel}>Paket</Text>
            <Text style={styles.detailValue} numberOfLines={1}>
              {pkg.name}{pkg.duration_hours ? ` • ${pkg.duration_hours} jam` : ''}
            </Text>
          </View>
        )}
        {!!order?.start_datetime && (
          <View style={styles.detailRow}>
            <Ionicons name="calendar-outline" size={16} color={colors.textLight} />
            <Text style={styles.detailLabel}>Mulai</Text>
            <Text style={styles.detailValue}>{formatTime(order.start_datetime)}</Text>
          </View>
        )}
        {!!etaText && !isCompleted && status !== 'cancelled' && (
          <View style={styles.detailRow}>
            <Ionicons name="time-outline" size={16} color={colors.primary} />
            <Text style={[styles.detailLabel, { color: colors.primaryDark }]}>Estimasi Selesai</Text>
            <Text style={[styles.detailValue, { color: colors.primaryDark }]}>{etaText}</Text>
          </View>
        )}

        <View style={styles.detailDivider} />

        <View style={styles.detailRow}>
          <Ionicons name="wallet-outline" size={16} color={colors.textLight} />
          <Text style={styles.detailLabel}>Total</Text>
          <Text style={[styles.detailValue, styles.detailValueStrong]}>{fmtRupiah(order?.total_amount)}</Text>
        </View>
        <View style={styles.detailRow}>
          <Ionicons name="receipt-outline" size={16} color={colors.textLight} />
          <Text style={styles.detailLabel}>Pembayaran</Text>
          <Text style={[styles.detailValue, { color: payment?.status === 'verified' ? colors.primaryDark : colors.textLight }]}> 
            {payment?.status === 'verified' ? 'Terverifikasi' : payment?.status === 'pending' ? 'Menunggu Verifikasi' : payment?.status || 'Belum ada'}
          </Text>
        </View>
      </View>

      {/* Log aktivitas pesanan — dikelompokkan per hari, transisi status, alasan */}
      {timeline.length > 0 && (
        <View style={styles.logCard}>
          <View style={styles.logHeader}>
            <Text style={styles.detailTitle}>Riwayat Aktivitas</Text>
            <Text style={styles.logCount}>{timeline.length} kejadian</Text>
          </View>
          {[...timeline].reverse().map((ev: any, idx: number, arr: any[]) => {
            const meta = getEventMeta(ev);
            const prev = arr[idx - 1];
            const showDay = !prev || !sameDay(prev.created_at, ev.created_at);
            return (
              <View key={ev.id ?? idx}>
                {showDay && (
                  <View style={styles.dayChip}>
                    <Text style={styles.dayChipText}>{dayLabel(ev.created_at)}</Text>
                  </View>
                )}
                <View style={styles.logRow}>
                  <View style={styles.logTimelineCol}>
                    <View style={[styles.logIcon, { backgroundColor: `${meta.color}18` }]}>
                      <Ionicons name={meta.icon as any} size={14} color={meta.color} />
                    </View>
                    {idx < arr.length - 1 && <View style={styles.logLine} />}
                  </View>
                  <View style={styles.logBody}>
                    <Text style={styles.logLabel}>{meta.label}</Text>
                    {ev.status_before && ev.status_after && ev.status_before !== ev.status_after && (
                      <Text style={styles.logTransition}>
                        {getStatusLabel(ev.status_before)} → {getStatusLabel(ev.status_after)}
                      </Text>
                    )}
                    {getEventDetail(ev) ? (
                      <Text style={styles.logDetailText}>{getEventDetail(ev)}</Text>
                    ) : null}
                    <Text style={styles.logMeta}>
                      {relativeTime(ev.created_at)}
                      {ev.triggered_by ? ` • oleh ${ACTOR_LABEL[ev.triggered_by] || ev.triggered_by}` : ''}
                      {` • ${exactTime(ev.created_at)}`}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {/* Konfirmasi Selesai */}
      {isServiceDone && (
        <TouchableOpacity style={styles.confirmBtn} onPress={handleConfirmCompletion} disabled={confirming}>
          {confirming ? <ActivityIndicator color="#FFF" size="small" /> : <Ionicons name="checkmark-circle" size={18} color="#FFF" />}
          <Text style={styles.confirmBtnText}>Konfirmasi Selesai</Text>
        </TouchableOpacity>
      )}

      {/* Form Review setelah selesai */}
      {isCompleted && !review && mitra?.id && (
        <View style={{ marginTop: 20 }}>
          <ReviewForm orderId={orderId} mitraId={mitra.id} userId={userId} onSuccess={loadData} />
        </View>
      )}

      {isCompleted && review && (
        <View style={styles.reviewDone}>
          <View style={styles.reviewDoneStars}>
            {[1, 2, 3, 4, 5].map((s) => (
              <Ionicons key={s} name={s <= review.rating ? 'star' : 'star-outline'} size={18} color={theme.focus} />
            ))}
          </View>
          <Text style={styles.reviewDoneText}>"{review.comment}"</Text>
          <Text style={styles.reviewDoneLabel}>Ulasan Anda telah dikirim. Terima kasih!</Text>
        </View>
      )}

      {/* Info Pembatalan (jika sudah dibatalkan) */}
      {status === 'cancelled' && cancellation && (
        <View style={styles.cancelInfoCard}>
          <View style={styles.cancelInfoHeader}>
            <Ionicons name="close-circle" size={18} color={colors.error} />
            <Text style={styles.cancelInfoTitle}>Pesanan Dibatalkan</Text>
          </View>
          <Text style={styles.cancelInfoReason}>Alasan: {cancellation.reason}</Text>
          {Number(cancellation.refund_amount) > 0 && (
            <Text style={styles.cancelInfoRefund}>
              Refund Rp {Number(cancellation.refund_amount).toLocaleString('id-ID')} •{' '}
              {cancellation.refund_status === 'processed' ? 'Selesai' : 'Diproses'}
            </Text>
          )}
        </View>
      )}

      {/* Tombol Batalkan Pesanan (hanya sebelum layanan berjalan) */}
      {CANCELLABLE_STATUSES.includes(status) && (
        <TouchableOpacity style={styles.cancelBtn} onPress={() => setCancelVisible(true)}>
          <Ionicons name="close-circle-outline" size={18} color={colors.error} />
          <Text style={styles.cancelBtnText}>Batalkan Pesanan</Text>
        </TouchableOpacity>
      )}

      {/* Modal Pembatalan */}
      <Modal visible={cancelVisible} transparent animationType="slide" onRequestClose={() => setCancelVisible(false)}>
        <KeyboardAvoidingView style={styles.modalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Batalkan Pesanan</Text>
            <Text style={styles.modalDesc}>
              Pembatalan sebelum layanan berjalan akan diproses. Jika pembayaran sudah diverifikasi,
              refund penuh (100%) akan dikembalikan sesuai kebijakan.
            </Text>
            <Text style={styles.modalLabel}>Alasan Pembatalan</Text>
            <TextInput
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="Tuliskan alasan pembatalan Anda…"
              placeholderTextColor={theme.muted}
              multiline
              style={styles.modalTextarea}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={[styles.modalBtn, styles.modalBtnOutline]} onPress={() => setCancelVisible(false)} disabled={cancelling}>
                <Text style={styles.modalBtnOutlineText}>Kembali</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, styles.modalBtnDanger]} onPress={handleCancelOrder} disabled={cancelling}>
                {cancelling ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.modalBtnDangerText}>Ya, Batalkan</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Riwayat pesanan sebelumnya */}
      <View style={{ marginTop: 8 }}>
        <OrderHistoryList userId={userId} />
      </View>
    </ScrollView>
  );
}

// Label status satu kamus bersama web+mobile (PR-21).
const getStatusLabel = orderStatusLabel;

const styles = StyleSheet.create({
  flexContainer: { flex: 1, backgroundColor: colors.background },
  emptyContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: colors.background },
  emptyHero: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, paddingVertical: 32, paddingHorizontal: 20, alignItems: 'center', marginBottom: 20 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: theme.ink, marginTop: 16, textAlign: 'center' },
  emptyDesc: { fontSize: 15, color: theme.muted, textAlign: 'center', marginTop: 8, lineHeight: 22 },
  statusHero: { backgroundColor: theme.brandDeep, borderRadius: theme.radiusHero, padding: 20, marginBottom: 16 },
  statusHeroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  statusHeroPill: { backgroundColor: theme.brandSoft, paddingHorizontal: 12, paddingVertical: 6, borderRadius: theme.radiusPill },
  statusHeroPillText: { fontSize: 13, fontWeight: '800', color: theme.brandDeep },
  statusHeroOrderNo: { fontSize: 13, fontWeight: '700', color: theme.brandSoft },
  statusHeroPatient: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: theme.surface, letterSpacing: -0.5 },
  statusHeroHospital: { fontSize: 14, color: theme.brandSoft, marginTop: 4 },
  heroProgressTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 16, overflow: 'hidden' },
  heroProgressFill: { height: '100%', borderRadius: 4, backgroundColor: theme.brandSoft },
  heroProgressLabel: { fontSize: 13, color: theme.brandSoft, marginTop: 8, fontWeight: '600' },
  orderHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  orderNumber: { fontSize: 12, fontWeight: 'bold', color: colors.primary, letterSpacing: 0.5 },
  orderPatient: { fontSize: 18, fontWeight: '900', color: colors.textDark, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  statusPillText: { fontSize: 11, fontWeight: 'bold', color: colors.primaryDark },
  mitraCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 16 },
  mitraCardLabel: { fontSize: 13, fontWeight: '800', color: theme.brandStrong, letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 3 },
  avatarPlaceholderLarge: { width: 56, height: 56, borderRadius: theme.radiusTile, backgroundColor: theme.brandSoft, alignItems: 'center', justifyContent: 'center' },
  avatarInitial: { fontSize: 24, fontWeight: '800', color: theme.brandDeep },
  companionName: { fontSize: 18, fontWeight: '800', color: theme.ink },
  mitraMeta: { flex: 1, marginLeft: 12 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  ratingText: { fontSize: 14, color: theme.muted },
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  btnHalf: { flex: 1, minHeight: theme.buttonPrimaryHeight, borderRadius: theme.radiusPill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnIcon: { width: 52, height: 52, borderRadius: theme.radiusPill, backgroundColor: theme.brandSoft, alignItems: 'center', justifyContent: 'center' },
  chatBadge: { position: 'absolute', top: 4, right: 8, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  chatBadgeText: { color: theme.surface, fontSize: 11, fontWeight: '800' },
  btnHalfText: { fontSize: 15, fontWeight: '800', color: theme.surface },
  btnOutline: { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.white },
  textPrimary: { color: colors.primary },
  btnPrimary: { backgroundColor: colors.primary },
  tabSelector: { flexDirection: 'row', height: 46, backgroundColor: colors.white, borderRadius: 12, marginTop: 20, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tabBtnActive: { backgroundColor: colors.primaryLight },
  tabBtnText: { fontSize: 13, color: colors.textLight, fontWeight: '500' },
  tabBtnTextActive: { color: colors.primaryDark, fontWeight: 'bold' },
  timelineCard: { backgroundColor: colors.white, borderRadius: theme.radiusCard, padding: 18, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  timelineRow: { flexDirection: 'row' },
  timelineIconCol: { alignItems: 'center', width: 34 },
  timelineDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#D7E4D8', alignItems: 'center', justifyContent: 'center' },
  timelineDotDone: { backgroundColor: colors.primary },
  timelineLine: { width: 2, flex: 1, backgroundColor: '#D7E4D8', minHeight: 24 },
  timelineLineDone: { backgroundColor: colors.primary },
  timelineContent: { flex: 1, marginLeft: 12, paddingBottom: 22 },
  timelineLabel: { fontSize: 14, fontWeight: '600', color: colors.textLight },
  timelineLabelDone: { color: colors.textDark, fontWeight: 'bold' },
  timelineTime: { fontSize: 11, color: colors.textLight, marginTop: 3 },
  emptyPhotos: { alignItems: 'center', padding: 30, backgroundColor: colors.white, borderRadius: theme.radiusCard, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  emptyPhotosText: { fontSize: 13, color: colors.textLight, marginTop: 10 },
  photoCard: { backgroundColor: colors.white, borderRadius: theme.radiusCard, marginTop: 16, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  photoImg: { width: '100%', height: 200, backgroundColor: '#D7E4D8' },
  photoMeta: { padding: 14 },
  photoStep: { fontSize: 14, fontWeight: 'bold', color: colors.primaryDark },
  photoNotes: { fontSize: 13, color: '#4E6155', marginTop: 4, lineHeight: 18 },
  photoTime: { fontSize: 11, color: colors.textLight, marginTop: 8 },
  confirmBtn: { marginTop: 20, minHeight: theme.buttonPrimaryHeight, borderRadius: theme.radiusPill, backgroundColor: theme.brand, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  confirmBtnText: { color: theme.surface, fontWeight: '800', fontSize: 16 },
  reviewDone: { marginTop: 20, backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 18, alignItems: 'center' },
  reviewDoneStars: { flexDirection: 'row', gap: 4 },
  reviewDoneText: { fontSize: 15, lineHeight: 22, color: theme.ink, marginTop: 10, textAlign: 'center' },
  reviewDoneLabel: { fontSize: 14, color: theme.brandDeep, marginTop: 8, fontWeight: '700' },
  cancelBtn: { marginTop: 14, minHeight: theme.buttonPrimaryHeight, borderRadius: theme.radiusPill, borderWidth: 1.5, borderColor: theme.danger, backgroundColor: theme.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  cancelBtnText: { color: theme.danger, fontWeight: '800', fontSize: 15 },
  cancelInfoCard: { marginTop: 20, backgroundColor: theme.dangerSoft, borderRadius: theme.radiusCard, padding: 16 },
  cancelInfoHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cancelInfoTitle: { fontSize: 16, fontWeight: '800', color: theme.danger },
  cancelInfoReason: { fontSize: 14, color: theme.danger, marginTop: 8, lineHeight: 21 },
  cancelInfoRefund: { fontSize: 14, fontWeight: '700', color: theme.danger, marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(6, 59, 36, 0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: theme.surface, borderTopLeftRadius: theme.radiusModal, borderTopRightRadius: theme.radiusModal, padding: 22, paddingBottom: 32 },
  modalHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.gray300, alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '800', color: theme.ink, marginBottom: 8 },
  modalDesc: { fontSize: 14, lineHeight: 21, color: theme.muted, marginBottom: 18 },
  modalLabel: { fontSize: 14, fontWeight: '700', color: theme.ink, marginBottom: 8 },
  modalTextarea: { minHeight: 96, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, padding: 14, fontSize: 16, color: theme.ink, backgroundColor: theme.surface, textAlignVertical: 'top', marginBottom: 20 },
  modalBtnRow: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1, minHeight: theme.buttonPrimaryHeight, borderRadius: theme.radiusPill, alignItems: 'center', justifyContent: 'center' },
  modalBtnOutline: { borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white },
  modalBtnOutlineText: { fontSize: 15, fontWeight: '700', color: theme.ink },
  modalBtnDanger: { backgroundColor: colors.error, flex: 1 },
  modalBtnDangerText: { fontSize: 15, fontWeight: '800', color: theme.surface },
  segmentCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 16, marginBottom: 16 },
  segmentTitle: { fontSize: 17, fontWeight: '800', color: theme.ink, marginBottom: 12 },
  segmentRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segmentCell: { flexGrow: 1, flexBasis: 96, minHeight: 72, borderRadius: theme.radiusControl, borderWidth: 1, borderColor: theme.line, backgroundColor: theme.surface, padding: 10 },
  segmentCellActive: { backgroundColor: theme.brand, borderColor: theme.brand },
  segmentCellDone: { backgroundColor: theme.brandSoft, borderColor: theme.brandSoft },
  segmentJam: { fontSize: 15, fontWeight: '800', color: theme.ink },
  segmentName: { fontSize: 13, fontWeight: '700', color: theme.ink, marginTop: 3 },
  segmentState: { fontSize: 12, fontWeight: '600', color: theme.muted, marginTop: 2 },
  segmentTextOnBrand: { color: theme.surface },
  detailCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 18, marginTop: 16 },
  detailTitle: { fontSize: 17, fontWeight: '800', color: theme.ink, marginBottom: 14 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
  detailLabel: { fontSize: 14, color: theme.muted, width: 112, fontWeight: '600' },
  detailValue: { flex: 1, fontSize: 14, color: theme.ink, fontWeight: '600' },
  detailValueStrong: { fontWeight: '800', fontSize: 16 },
  detailDivider: { height: 1, backgroundColor: colors.border, marginVertical: 10 },
  logCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 18, marginTop: 16 },
  logHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  logCount: { fontSize: 13, fontWeight: '700', color: theme.brandDeep, backgroundColor: theme.brandSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: theme.radiusPill },
  dayChip: { backgroundColor: theme.brandSoft, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: theme.radiusPill, marginTop: 8, marginBottom: 4 },
  dayChipText: { fontSize: 13, fontWeight: '800', color: theme.brandDeep },
  logTimelineCol: { alignItems: 'center', width: 30 },
  logLine: { width: 2, flex: 1, backgroundColor: colors.border, minHeight: 18, marginTop: 2 },
  logTransition: { fontSize: 13, color: theme.brandDeep, fontWeight: '700', marginTop: 3 },
  logDetailText: { fontSize: 14, color: theme.muted, marginTop: 4, lineHeight: 20 },
  logRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 },
  logIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  logBody: { flex: 1 },
  logLabel: { fontSize: 15, fontWeight: '700', color: theme.ink },
  logMeta: { fontSize: 13, color: theme.muted, marginTop: 2 },
});
