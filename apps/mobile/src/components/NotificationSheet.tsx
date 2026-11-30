import React from 'react';
import { StyleSheet, Text, View, Modal, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import type { AppNotification } from '../utils/notifications';

interface NotificationSheetProps {
  visible: boolean;
  loading: boolean;
  items: AppNotification[];
  onClose: () => void;
  onPressItem?: (n: AppNotification) => void;
}

function relativeTime(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} menit lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} hari lalu`;
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function NotificationSheet({ visible, loading, items, onClose, onPressItem }: NotificationSheetProps) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} onPress={onClose} activeOpacity={1} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.headerIcon}>
                <Ionicons name="notifications" size={17} color="#0F766E" />
              </View>
              <View>
                <Text style={styles.title}>Notifikasi</Text>
                <Text style={styles.subtitle}>
                  {items.length > 0 ? `${items.length} pemberitahuan` : 'Semua terbaru'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="Tutup notifikasi">
              <Ionicons name="close" size={19} color={colors.textLight} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 40 }} />
          ) : items.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIconWrap}>
                <Ionicons name="notifications-off-outline" size={30} color="#94A3B8" />
              </View>
              <Text style={styles.emptyText}>Belum ada notifikasi.</Text>
              <Text style={styles.emptyHint}>
                Pemberitahuan akan muncul di sini saat pembayaran diverifikasi, mitra ditugaskan,
                atau layanan selesai.
              </Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} style={styles.list}>
              {items.map((n) => (
                <TouchableOpacity
                  key={n.id}
                  style={styles.card}
                  onPress={() => onPressItem?.(n)}
                  activeOpacity={0.75}
                >
                  <View style={[styles.iconWrap, { backgroundColor: `${n.color}1A` }]}>
                    <Ionicons name={n.icon as any} size={18} color={n.color} />
                  </View>
                  <View style={styles.cardBody}>
                    <View style={styles.cardTopRow}>
                      <Text style={styles.cardTitle} numberOfLines={1}>{n.title}</Text>
                      <Text style={styles.cardTime}>{relativeTime(n.createdAt)}</Text>
                    </View>
                    <Text style={styles.cardMsg} numberOfLines={2}>{n.message}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={15} color="#CBD5E1" />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,23,42,0.5)' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 26,
  },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.gray300, alignSelf: 'center', marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '900', color: colors.textDark },
  subtitle: { fontSize: 11, color: colors.textLight, marginTop: 1, fontWeight: '600' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  empty: { alignItems: 'center', paddingVertical: 34, paddingHorizontal: 12 },
  emptyIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: { fontSize: 14, fontWeight: '700', color: colors.textDark, marginTop: 14 },
  emptyHint: { fontSize: 12, lineHeight: 18, color: colors.textLight, textAlign: 'center', marginTop: 6 },
  list: { maxHeight: 430 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: 13,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconWrap: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1 },
  cardTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 13.5, fontWeight: '800', color: colors.textDark, flexShrink: 1, marginRight: 8 },
  cardTime: { fontSize: 10.5, color: colors.gray300, fontWeight: '600' },
  cardMsg: { fontSize: 12, lineHeight: 17, color: colors.textLight, marginTop: 3 },
});
