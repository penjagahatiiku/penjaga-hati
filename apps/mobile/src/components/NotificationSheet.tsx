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
            <Text style={styles.title}>Notifikasi</Text>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Tutup notifikasi">
              <Ionicons name="close" size={22} color={colors.textLight} />
            </TouchableOpacity>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: 40 }} />
          ) : items.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="notifications-off-outline" size={36} color={colors.gray300} />
              <Text style={styles.emptyText}>Belum ada notifikasi.</Text>
              <Text style={styles.emptyHint}>
                Pemberitahuan akan muncul di sini saat pembayaran diverifikasi, mitra ditugaskan,
                atau layanan selesai.
              </Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              {items.map((n) => (
                <TouchableOpacity
                  key={n.id}
                  style={styles.item}
                  onPress={() => onPressItem?.(n)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.iconWrap, { backgroundColor: `${n.color}1A` }]}>
                    <Ionicons name={n.icon as any} size={18} color={n.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemTitle}>{n.title}</Text>
                    <Text style={styles.itemMsg}>{n.message}</Text>
                    <Text style={styles.itemTime}>{relativeTime(n.createdAt)}</Text>
                  </View>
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
    backgroundColor: colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 28,
  },
  handle: { width: 44, height: 5, borderRadius: 3, backgroundColor: colors.gray300, alignSelf: 'center', marginBottom: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  title: { fontSize: 19, fontWeight: '900', color: colors.textDark },
  empty: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 12 },
  emptyText: { fontSize: 14, fontWeight: '700', color: colors.textDark, marginTop: 12 },
  emptyHint: { fontSize: 12, lineHeight: 18, color: colors.textLight, textAlign: 'center', marginTop: 6 },
  item: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  iconWrap: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { fontSize: 14, fontWeight: '800', color: colors.textDark },
  itemMsg: { fontSize: 12, lineHeight: 18, color: colors.textLight, marginTop: 3 },
  itemTime: { fontSize: 11, color: colors.gray300, marginTop: 5, fontWeight: '600' },
});
