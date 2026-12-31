import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Alert, ScrollView, ActivityIndicator, Linking, RefreshControl, Modal, TextInput, Platform, KeyboardAvoidingView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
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
  created: { label: 'Pesanan Dibuat', icon: 'document-text-outline', color: '#475569' },
  payment_pending: { label: 'Bukti Pembayaran Diunggah', icon: 'card-outline', color: '#B45309' },
  payment_verified: { label: 'Pembayaran Diverifikasi', icon: 'shield-checkmark-outline', color: '#168273' },
  payment_rejected: { label: 'Pembayaran Ditolak', icon: 'close-circle-outline', color: '#EF4444' },
  mitra_assigned: { label: 'Ditawarkan ke Mitra', icon: 'person-add-outline', color: '#1D4ED8' },
  mitra_offer_expired: { label: 'Tawaran Kedaluwarsa, Mencari Kandidat Berikutnya', icon: 'hourglass-outline', color: '#B45309' },
  dispatch_exhausted: { label: 'Pencarian Otomatis Habis, Admin Memilih Mitra', icon: 'alert-circle-outline', color: '#B45309' },
  dispatch_escalated: { label: 'Admin Diberi Tahu Segmen Belum Ada Mitra', icon: 'notifications-outline', color: '#B45309' },
  handover_checkin: { label: 'Mitra Pengganti Check-in Serah Terima', icon: 'swap-horizontal-outline', color: '#168273' },
  handover_escalated: { label: 'Admin Dieskalasi Soal Serah Terima', icon: 'alert-circle-outline', color: '#B45309' },
  mitra_accepted: { label: 'Mitra Menerima Tugas', icon: 'checkmark-circle-outline', color: '#168273' },
  mitra_rejected: { label: 'Mitra Menolak Tugas', icon: 'close-outline', color: '#EF4444' },
  in_transit: { label: 'Mitra Menuju Lokasi', icon: 'car-outline', color: '#1D4ED8' },
  arrived: { label: 'Mitra Tiba di Lokasi', icon: 'location-outline', color: '#1D4ED8' },
  in_progress: { label: 'Pendampingan Dimulai', icon: 'pulse-outline', color: '#168273' },
  completed: { label: 'Pendampingan Selesai', icon: 'flag-outline', color: '#168273' },
  cancelled: { label: 'Pesanan Dibatalkan', icon: 'close-circle-outline', color: '#EF4444' },
  refund_processed: { label: 'Refund Terkirim', icon: 'cash-outline', color: '#168273' },
  reviewed: { label: 'Ulasan Dikirim', icon: 'star-outline', color: '#F59E0B' },
  // Event hasil trigger DB (session19): event_type = status baru.
  accepted: { label: 'Mitra Menerima Tugas', icon: 'checkmark-circle-outline', color: '#168273' },
  waiting_mitra: { label: 'Mencari Mitra', icon: 'hourglass-outline', color: '#B45309' },
  service_done: { label: 'Menunggu Konfirmasi Selesai', icon: 'flag-outline', color: '#B45309' },
  pending_payment: { label: 'Menunggu Pembayaran', icon: 'card-outline', color: '#B45309' },
};

const ACTOR_LABEL: Record<string, string> = { user: 'Anda', mitra: 'Mitra', admin: 'Admin', owner: 'Owner', system: 'Sistem' };

/** Ikon/label/warna per event — fallback untuk event tak dikenal. */
function getEventMeta(ev: any) {
  return EVENT_META[ev.event_type]
    || { label: ev.status_after ? getStatusLabel(ev.status_after) : 'Update Pesanan', icon: 'ellipse-outline', color: '#168273' };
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
            <View style={styles.pulseDot} />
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

      {/* Kartu Mitra */}
      <View style={styles.mitraCard}>
        <View style={styles.avatarPlaceholderLarge}>
          <Ionicons name="person" size={26} color={colors.primary} />
        </View>
        <View style={styles.mitraMeta}>
          <Text style={styles.mitraCardLabel}>MITRA PENDAMPING</Text>
          <Text style={styles.companionName} numberOfLines={1}>{mitraName}</Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color="#F59E0B" />
            <Text style={styles.ratingText}> {mitraRating} • Terverifikasi</Text>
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
            <Ionicons name="logo-whatsapp" size={20} color="#059669" />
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
              <Ionicons key={s} name={s <= review.rating ? 'star' : 'star-outline'} size={18} color="#F59E0B" />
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
              placeholderTextColor="#94A3B8"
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
  emptyHero: {
    backgroundColor: colors.white,
    borderRadius: 20,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 18, fontWeight: 'bold', color: colors.textDark, marginTop: 16 },
  emptyDesc: { fontSize: 13, color: colors.textLight, textAlign: 'center', marginTop: 8, lineHeight: 18 },
  statusHero: {
    backgroundColor: colors.primaryDark,
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 6,
  },
  statusHeroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  statusHeroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusHeroPillText: { fontSize: 11, fontWeight: '800', color: '#D1FAE5' },
  statusHeroOrderNo: { fontSize: 11, fontWeight: '700', color: '#A7F3D0' },
  statusHeroPatient: { fontSize: 20, fontWeight: '900', color: '#FFF', letterSpacing: -0.4 },
  statusHeroHospital: { fontSize: 12, color: '#A7F3D0', marginTop: 3 },
  heroProgressTrack: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.18)', marginTop: 16, overflow: 'hidden' },
  heroProgressFill: { height: '100%', borderRadius: 3, backgroundColor: '#6EE7B7' },
  heroProgressLabel: { fontSize: 10.5, color: '#A7F3D0', marginTop: 7, fontWeight: '600' },
  orderHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  orderNumber: { fontSize: 12, fontWeight: 'bold', color: colors.primary, letterSpacing: 0.5 },
  orderPatient: { fontSize: 18, fontWeight: '900', color: colors.textDark, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primaryLight, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20 },
  statusPillText: { fontSize: 11, fontWeight: 'bold', color: colors.primaryDark },
  pulseDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#34D399' },
  mitraCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: colors.border },
  mitraCardLabel: { fontSize: 9.5, fontWeight: '900', color: colors.textLight, letterSpacing: 0.8, marginBottom: 3 },
  avatarPlaceholderLarge: { width: 52, height: 52, borderRadius: 18, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' },
  companionName: { fontSize: 16, fontWeight: 'bold', color: colors.textDark },
  mitraMeta: { flex: 1, marginLeft: 12 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  ratingText: { fontSize: 12, color: '#475569' },
  actionRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  btnHalf: { flex: 1, height: 46, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnIcon: { width: 46, height: 46, borderRadius: 12, borderWidth: 1.5, borderColor: '#D1FAE5', backgroundColor: '#F0FDF4', alignItems: 'center', justifyContent: 'center' },
  chatBadge: { position: 'absolute', top: 4, right: 8, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  chatBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
  btnHalfText: { fontSize: 14, fontWeight: 'bold', color: colors.white },
  btnOutline: { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.white },
  textPrimary: { color: colors.primary },
  btnPrimary: { backgroundColor: colors.primary },
  tabSelector: { flexDirection: 'row', height: 46, backgroundColor: colors.white, borderRadius: 12, marginTop: 20, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  tabBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  tabBtnActive: { backgroundColor: colors.primaryLight },
  tabBtnText: { fontSize: 13, color: colors.textLight, fontWeight: '500' },
  tabBtnTextActive: { color: colors.primaryDark, fontWeight: 'bold' },
  timelineCard: { backgroundColor: colors.white, borderRadius: 18, padding: 18, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  timelineRow: { flexDirection: 'row' },
  timelineIconCol: { alignItems: 'center', width: 34 },
  timelineDot: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  timelineDotDone: { backgroundColor: colors.primary },
  timelineLine: { width: 2, flex: 1, backgroundColor: '#E2E8F0', minHeight: 24 },
  timelineLineDone: { backgroundColor: colors.primary },
  timelineContent: { flex: 1, marginLeft: 12, paddingBottom: 22 },
  timelineLabel: { fontSize: 14, fontWeight: '600', color: colors.textLight },
  timelineLabelDone: { color: colors.textDark, fontWeight: 'bold' },
  timelineTime: { fontSize: 11, color: colors.textLight, marginTop: 3 },
  emptyPhotos: { alignItems: 'center', padding: 30, backgroundColor: colors.white, borderRadius: 18, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  emptyPhotosText: { fontSize: 13, color: colors.textLight, marginTop: 10 },
  photoCard: { backgroundColor: colors.white, borderRadius: 18, marginTop: 16, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  photoImg: { width: '100%', height: 200, backgroundColor: '#F1F5F9' },
  photoMeta: { padding: 14 },
  photoStep: { fontSize: 14, fontWeight: 'bold', color: colors.primaryDark },
  photoNotes: { fontSize: 13, color: '#475569', marginTop: 4, lineHeight: 18 },
  photoTime: { fontSize: 11, color: colors.textLight, marginTop: 8 },
  confirmBtn: { marginTop: 20, height: 52, borderRadius: 14, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  confirmBtnText: { color: '#FFF', fontWeight: 'bold', fontSize: 15 },
  reviewDone: { marginTop: 20, backgroundColor: colors.white, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: colors.border, alignItems: 'center' },
  reviewDoneStars: { flexDirection: 'row', gap: 4 },
  reviewDoneText: { fontSize: 14, color: colors.textDark, marginTop: 10, fontStyle: 'italic', textAlign: 'center' },
  reviewDoneLabel: { fontSize: 12, color: colors.primaryDark, marginTop: 8, fontWeight: '600' },
  cancelBtn: { marginTop: 14, height: 48, borderRadius: 14, borderWidth: 1.5, borderColor: colors.error, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  cancelBtnText: { color: colors.error, fontWeight: 'bold', fontSize: 14 },
  cancelInfoCard: { marginTop: 20, backgroundColor: '#FEF2F2', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#FECACA' },
  cancelInfoHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cancelInfoTitle: { fontSize: 14, fontWeight: '800', color: colors.error },
  cancelInfoReason: { fontSize: 13, color: '#7F1D1D', marginTop: 8, lineHeight: 19 },
  cancelInfoRefund: { fontSize: 12, fontWeight: '700', color: '#B91C1C', marginTop: 8 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.55)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: colors.white, borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 22, paddingBottom: 32 },
  modalHandle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.gray300, alignSelf: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 19, fontWeight: '900', color: colors.textDark, marginBottom: 8 },
  modalDesc: { fontSize: 13, lineHeight: 19, color: colors.textLight, marginBottom: 18 },
  modalLabel: { fontSize: 12, fontWeight: '700', color: colors.textDark, marginBottom: 8 },
  modalTextarea: { minHeight: 96, borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 14, fontSize: 14, color: colors.textDark, backgroundColor: '#F8FAFC', textAlignVertical: 'top', marginBottom: 20 },
  modalBtnRow: { flexDirection: 'row', gap: 12 },
  modalBtn: { flex: 1, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  modalBtnOutline: { borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white },
  modalBtnOutlineText: { fontSize: 14, fontWeight: '700', color: colors.textDark },
  modalBtnDanger: { backgroundColor: colors.error, flex: 1 },
  modalBtnDangerText: { fontSize: 14, fontWeight: '800', color: colors.white },
  detailCard: { backgroundColor: colors.white, borderRadius: 20, padding: 18, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  detailTitle: { fontSize: 15, fontWeight: '900', color: colors.textDark, marginBottom: 14, letterSpacing: -0.2 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 6 },
  detailLabel: { fontSize: 13, color: colors.textLight, width: 108, fontWeight: '600' },
  detailValue: { flex: 1, fontSize: 13.5, color: colors.textDark, fontWeight: '600' },
  detailValueStrong: { fontWeight: '800', fontSize: 14.5 },
  detailDivider: { height: 1, backgroundColor: colors.border, marginVertical: 10 },
  logCard: { backgroundColor: colors.white, borderRadius: 20, padding: 18, marginTop: 16, borderWidth: 1, borderColor: colors.border },
  logHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  logCount: { fontSize: 11.5, fontWeight: '700', color: colors.textLight, backgroundColor: colors.gray100, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  dayChip: { backgroundColor: colors.primaryLight, alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10, marginTop: 8, marginBottom: 4 },
  dayChipText: { fontSize: 11, fontWeight: '800', color: colors.primaryDark, letterSpacing: 0.3 },
  logTimelineCol: { alignItems: 'center', width: 30 },
  logLine: { width: 2, flex: 1, backgroundColor: colors.border, minHeight: 18, marginTop: 2 },
  logTransition: { fontSize: 12, color: colors.primaryDark, fontWeight: '700', marginTop: 3 },
  logDetailText: { fontSize: 12.5, color: '#475569', marginTop: 4, lineHeight: 18 },
  logRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 8 },
  logIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  logBody: { flex: 1 },
  logLabel: { fontSize: 13.5, fontWeight: '700', color: colors.textDark },
  logMeta: { fontSize: 11.5, color: colors.textLight, marginTop: 2 },
});
