import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Image, TextInput, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, theme } from '../theme/colors';
import { fetchOrderHistory, fetchOrderPhotos } from '../utils/orders';
import { isActiveOrderStatus, orderStatusLabel } from '@penjaga-hati/utils';
import FullScreenSheet from './FullScreenSheet';

const STATUS_META: Record<string, { color: string; bg: string }> = {
  pending_payment: { color: '#8A5A00', bg: '#FFF3D6' },
  waiting_mitra: { color: '#8A5A00', bg: '#FFF3D6' },
  accepted: { color: '#0B7A3E', bg: '#D9F2DF' },
  in_transit: { color: '#0B7A3E', bg: '#D9F2DF' },
  arrived: { color: '#0B7A3E', bg: '#D9F2DF' },
  in_progress: { color: '#0B7A3E', bg: '#EEFAF0' },
  service_done: { color: '#0B7A3E', bg: '#EEFAF0' },
  completed: { color: '#0B7A3E', bg: '#EEFAF0' },
  cancelled: { color: '#C62828', bg: '#FDECEA' },
};

const formatRupiah = (n: number) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

const formatDate = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
    : '-';

const formatDateTime = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '-';

function InfoRow({ icon, label, value }: { icon: any; label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <View style={styles.infoIcon}>
        <Ionicons name={icon} size={17} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue}>{value}</Text>
      </View>
    </View>
  );
}

/**
 * Daftar riwayat pesanan + halaman detail pesanan (full screen).
 * Dipakai di tab Aktivitas, baik saat ada pesanan aktif maupun tidak.
 */
export default function OrderHistoryList({
  userId,
  refreshKey = 0,
}: {
  userId: string;
  /** Ubah nilainya untuk memaksa reload (mis. setelah pull-to-refresh induk). */
  refreshKey?: number;
}) {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<any>(null);
  const [photos, setPhotos] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'completed' | 'cancelled'>('all');


  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (filter === 'active' && !isActiveOrderStatus(o.status)) return false;
      if (filter === 'completed' && o.status !== 'completed') return false;
      if (filter === 'cancelled' && o.status !== 'cancelled') return false;
      if (!q) return true;
      const haystack = [
        o.order_number,
        o.hospitals?.name,
        o.patient_name,
        o.service_packages?.name,
        o.mitras?.users?.full_name,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [orders, filter, query]);

  const countByFilter = (f: typeof filter) => {
    if (f === 'all') return orders.length;
    if (f === 'completed') return orders.filter((o) => o.status === 'completed').length;
    if (f === 'cancelled') return orders.filter((o) => o.status === 'cancelled').length;
    return orders.filter((o) => isActiveOrderStatus(o.status)).length;
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchOrderHistory(userId).then((data) => {
      if (!active) return;
      setOrders(data);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [userId, refreshKey]);

  const openDetail = useCallback(async (order: any) => {
    setSelected(order);
    setPhotos(await fetchOrderPhotos(order.id));
  }, []);

  const closeDetail = () => {
    setSelected(null);
    setPhotos([]);
  };

  const selMeta = selected
    ? STATUS_META[selected.status] || { color: colors.textLight, bg: colors.gray100 }
    : null;
  const selPayment = selected
    ? Array.isArray(selected.payments)
      ? selected.payments[0]
      : selected.payments
    : null;
  const selCancellation = selected
    ? Array.isArray(selected.order_cancellations)
      ? selected.order_cancellations[0]
      : selected.order_cancellations
    : null;

  return (
    <>
      <Text style={styles.sectionTitle}>Riwayat Pesanan</Text>

      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color={colors.textLight} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Cari no. pesanan, RS, pasien..."
            placeholderTextColor={colors.gray300}
            style={styles.searchInput}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} accessibilityLabel="Hapus pencarian">
              <Ionicons name="close-circle" size={16} color={colors.gray300} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
      >
        {([
          { key: 'all', label: 'Semua' },
          { key: 'active', label: 'Berlangsung' },
          { key: 'completed', label: 'Selesai' },
          { key: 'cancelled', label: 'Dibatalkan' },
        ] as const).map((f) => {
          const active = filter === f.key;
          const count = countByFilter(f.key);
          return (
            <TouchableOpacity
              key={f.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setFilter(f.key)}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>
                {f.label}
              </Text>
              <View style={[styles.chipCount, active && styles.chipCountActive]}>
                <Text style={[styles.chipCountText, active && styles.chipCountTextActive]}>{count}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator color={colors.primary} style={{ marginVertical: 20 }} />
      ) : filtered.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons
            name={query ? 'search-outline' : filter === 'cancelled' ? 'close-circle-outline' : filter === 'completed' ? 'checkmark-circle-outline' : 'receipt-outline'}
            size={30}
            color={colors.gray300}
          />
          <Text style={styles.emptyText}>
            {query ? 'Tidak ada pesanan yang cocok.' : filter === 'active' ? 'Tidak ada pesanan berlangsung.' : filter === 'completed' ? 'Belum ada pesanan selesai.' : filter === 'cancelled' ? 'Belum ada pesanan dibatalkan.' : 'Belum ada riwayat pesanan.'}
          </Text>
        </View>
      ) : (
        filtered.map((order) => {
          const meta = STATUS_META[order.status] || {
            color: colors.textLight,
            bg: colors.gray100,
          };
          return (
            <TouchableOpacity
              key={order.id}
              style={styles.card}
              onPress={() => openDetail(order)}
              activeOpacity={0.7}
            >
              <View style={styles.cardTop}>
                <Text style={styles.cardOrderNo}>#{order.order_number || '—'}</Text>
                <Text style={[styles.badge, { color: meta.color, backgroundColor: meta.bg }]}>{orderStatusLabel(order.status)}</Text>
              </View>
              <Text style={styles.cardHospital} numberOfLines={1}>
                {order.hospitals?.name || 'Rumah Sakit'}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={1}>
                {order.patient_name}
                {order.service_packages?.name ? ` • ${order.service_packages.name}` : ''}
              </Text>
              <View style={styles.cardBottom}>
                <Text style={styles.cardDate}>{formatDate(order.created_at)}</Text>
                <View style={styles.cardPriceRow}>
                  <Text style={styles.cardPrice}>{formatRupiah(order.total_amount)}</Text>
                  <Ionicons name="chevron-forward" size={15} color={colors.textLight} />
                </View>
              </View>
            </TouchableOpacity>
          );
        })
      )}

      <FullScreenSheet
        visible={!!selected}
        title={selected ? `Pesanan #${selected.order_number || ''}` : 'Detail Pesanan'}
        onClose={closeDetail}
      >
        {selected && selMeta && (
          <>
            <View style={styles.detailHero}>
              <Text style={styles.detailHeroLabel}>Status Pesanan</Text>
              <Text style={styles.detailHeroStatus}>{orderStatusLabel(selected.status)}</Text>
              <Text style={styles.detailHeroAmount}>{formatRupiah(selected.total_amount)}</Text>
            </View>

            <Text style={styles.groupTitle}>Informasi Pasien</Text>
            <View style={styles.groupCard}>
              <InfoRow icon="person-outline" label="Nama Pasien" value={selected.patient_name || '-'} />
              <InfoRow
                icon="hourglass-outline"
                label="Usia"
                value={selected.patient_age ? `${selected.patient_age} tahun` : '-'}
              />
              {!!selected.patient_condition && (
                <InfoRow icon="medkit-outline" label="Kondisi" value={selected.patient_condition} />
              )}
            </View>

            <Text style={styles.groupTitle}>Detail Layanan</Text>
            <View style={styles.groupCard}>
              <InfoRow
                icon="business-outline"
                label="Rumah Sakit"
                value={selected.hospitals?.name || '-'}
              />
              <InfoRow
                icon="cube-outline"
                label="Paket Layanan"
                value={selected.service_packages?.name || '-'}
              />
              <InfoRow
                icon="calendar-outline"
                label="Jadwal Mulai"
                value={formatDateTime(selected.start_datetime)}
              />
              <InfoRow
                icon="shield-checkmark-outline"
                label="Mitra Pendamping"
                value={selected.mitras?.users?.full_name || 'Belum ditugaskan'}
              />
            </View>

            <Text style={styles.groupTitle}>Pembayaran</Text>
            <View style={styles.groupCard}>
              <InfoRow icon="cash-outline" label="Total" value={formatRupiah(selected.total_amount)} />
              <InfoRow
                icon="receipt-outline"
                label="Status Pembayaran"
                value={selPayment?.status === 'verified' ? 'Terverifikasi' : selPayment?.status === 'rejected' ? 'Ditolak' : 'Menunggu Verifikasi'}
              />
              {!!selPayment?.proof_of_transfer_url && (
                <Image source={{ uri: selPayment.proof_of_transfer_url }} style={styles.proofImage} resizeMode="cover" />
              )}
            </View>

            {!!selCancellation && (
              <>
                <Text style={styles.groupTitle}>Pembatalan</Text>
                <View style={styles.groupCard}>
                  <InfoRow icon="close-circle-outline" label="Alasan" value={selCancellation.reason || '-'} />
                  <InfoRow
                    icon="wallet-outline"
                    label="Refund"
                    value={
                      selCancellation.refund_amount
                        ? `${formatRupiah(selCancellation.refund_amount)} (${selCancellation.refund_status || 'diproses'})`
                        : 'Tidak ada'
                    }
                  />
                </View>
              </>
            )}

            {photos.length > 0 && (
              <>
                <Text style={styles.groupTitle}>Foto Bukti Layanan</Text>
                <View style={styles.photoGrid}>
                  {photos.map((p) => (
                    <Image key={p.id} source={{ uri: p.photo_url }} style={styles.photoThumb} resizeMode="cover" />
                  ))}
                </View>
              </>
            )}
          </>
        )}
      </FullScreenSheet>
    </>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 17, fontWeight: '800', color: theme.ink, marginBottom: 12, marginTop: 8 },
  emptyCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 24, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 14, lineHeight: 21, color: theme.muted, marginTop: 6, textAlign: 'center' },
  searchWrap: { marginTop: 8, marginBottom: 10 },
  searchBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: theme.surface, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, paddingHorizontal: 14, minHeight: 52 },
  searchInput: { flex: 1, fontSize: 16, color: theme.ink, minHeight: 48 },
  filterScroll: { flexGrow: 0, marginBottom: 10 },
  filterRow: { gap: 8, paddingBottom: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.line, borderRadius: theme.radiusPill, paddingHorizontal: 14, paddingVertical: 8 },
  chipActive: { backgroundColor: colors.primaryDark, borderColor: colors.primaryDark },
  chipText: { fontSize: 13, fontWeight: '700', color: theme.muted },
  chipTextActive: { color: '#FFF' },
  chipCount: {
    minWidth: 20,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.gray100,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  chipCountActive: { backgroundColor: 'rgba(255,255,255,0.22)' },
  chipCountText: { fontSize: 10, fontWeight: '800', color: colors.textLight },
  chipCountTextActive: { color: '#FFF' },
  card: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 16, marginBottom: 10 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  cardOrderNo: { fontSize: 12, fontWeight: '800', color: theme.muted, letterSpacing: 0.4 },
  badge: { fontSize: 12, fontWeight: '800', paddingHorizontal: 10, paddingVertical: 5, borderRadius: theme.radiusPill, overflow: 'hidden' },
  cardHospital: { fontSize: 16, fontWeight: '800', color: theme.ink },
  cardMeta: { fontSize: 13, color: theme.muted, marginTop: 3 },
  cardBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#D7E4D8',
  },
  cardDate: { fontSize: 13, color: theme.muted },
  cardPriceRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardPrice: { fontSize: 16, fontWeight: '800', color: theme.brandDeep },
  // Detail
  detailHero: { backgroundColor: theme.brandDeep, borderRadius: theme.radiusHero, padding: 20, marginBottom: 18 },
  detailHeroLabel: { fontSize: 12, color: theme.brandSoft, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  detailHeroStatus: { fontSize: 20, fontWeight: '800', color: theme.surface, marginTop: 4 },
  detailHeroAmount: { fontSize: 14, color: theme.brandSoft, marginTop: 6, fontWeight: '700' },
  groupTitle: { fontSize: 15, fontWeight: '800', color: theme.ink, marginBottom: 8 },
  groupCard: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, paddingHorizontal: 16, marginBottom: 18 },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#D7E4D8',
  },
  infoIcon: { width: 40, height: 40, borderRadius: theme.radiusTile, backgroundColor: theme.brandSoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  infoLabel: { fontSize: 12, color: theme.muted, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  infoValue: { fontSize: 15, color: theme.ink, fontWeight: '600', marginTop: 2 },
  proofImage: { width: '100%', height: 200, borderRadius: 12, marginVertical: 12 },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 },
  photoThumb: { width: '31.5%', aspectRatio: 1, borderRadius: 12 },
});
