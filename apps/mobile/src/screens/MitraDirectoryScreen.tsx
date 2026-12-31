import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { supabase } from '../utils/supabase';

interface MitraDirectoryScreenProps {
  onBack: () => void;
}

interface Mitra {
  id: string;
  bio: string;
  experience: number;
  specialization: string;
  total_orders_completed: number;
  gender: string | null;
  avatar_url: string | null;
  full_name: string;
}


export default function MitraDirectoryScreen({ onBack }: MitraDirectoryScreenProps) {
  const insets = useSafeAreaInsets();
  // Hanya data nyata dari RPC get_available_mitras (mitra terverifikasi
  // yang sedang tersedia). Tidak ada data contoh: gagal muat tampil
  // sebagai error, kosong tampil sebagai kosong.
  const [mitras, setMitras] = useState<Mitra[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadMitras = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase.rpc('get_available_mitras');
      if (error) throw error;
      const mapped: Mitra[] = (data ?? []).map((m: any) => ({
        id: m.id,
        bio: m.bio || '',
        experience: Number(m.experience) || 0,
        specialization:
          Array.isArray(m.specializations) && m.specializations.length
            ? m.specializations[0]
            : '',
        total_orders_completed: Number(m.total_orders_completed) || 0,
        gender: m.gender || null,
        avatar_url: m.avatar_url || null,
        full_name: m.full_name || 'Mitra Pendamping',
      }));
      setMitras(mapped);
    } catch {
      setMitras([]);
      setLoadError('Katalog mitra gagal dimuat. Periksa sinyal lalu coba lagi.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMitras();
  }, [loadMitras]);

  const filteredMitras = mitras.filter(
    (m) =>
      m.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.specialization.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={styles.container}>
      {/* Header — hormati safe area agar tidak bentrok status bar */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} accessibilityLabel="Kembali">
          <Ionicons name="arrow-back" size={22} color={colors.textDark} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Katalog Mitra</Text>
        <View style={{ width: 44 }} />
      </View>

      {/* Bar Pencarian */}
      <View style={styles.searchBarContainer}>
        <Ionicons name="search" size={19} color={colors.textLight} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari nama atau keahlian…"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor="#94A3B8"
        />
      </View>

      {isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator color={colors.primary} size="large" />
          <Text style={styles.loadingText}>Memuat katalog mitra…</Text>
        </View>
      ) : loadError ? (
        <View style={styles.centerContainer}>
          <Ionicons name="cloud-offline-outline" size={40} color={colors.textLight} />
          <Text style={styles.emptyTitle}>Katalog gagal dimuat</Text>
          <Text style={styles.loadingText}>{loadError}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => void loadMitras()} accessibilityRole="button">
            <Text style={styles.retryBtnText}>Coba Lagi</Text>
          </TouchableOpacity>
        </View>
      ) : mitras.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="people-outline" size={40} color={colors.textLight} />
          <Text style={styles.emptyTitle}>Belum ada mitra tersedia</Text>
          <Text style={styles.loadingText}>
            Saat ini belum ada mitra terverifikasi yang berstatus tersedia. Coba lagi nanti, atau buat pesanan dan sistem akan mencarikan mitra.
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionSubtitle}>
            {filteredMitras.length} mitra terverifikasi yang sedang tersedia
          </Text>
          {filteredMitras.length === 0 ? (
            <Text style={styles.loadingText}>Tidak ada mitra yang cocok dengan pencarian Anda.</Text>
          ) : null}

          <View style={styles.grid}>
            {filteredMitras.map((mitra) => (
              <View key={mitra.id} style={styles.tile}>
                <View style={styles.verifyBadge}>
                  <Ionicons name="shield-checkmark" size={11} color="#FFF" />
                </View>
                {mitra.avatar_url ? (
                  <Image source={{ uri: mitra.avatar_url }} style={styles.tileAvatar} />
                ) : (
                  <View
                    style={[
                      styles.tileAvatar,
                      styles.avatarFallback,
                      { backgroundColor: mitra.gender === 'Perempuan' ? '#EC4899' : '#3B82F6' },
                    ]}
                  >
                    <Text style={styles.avatarText}>{mitra.full_name.charAt(0).toUpperCase()}</Text>
                  </View>
                )}
                <Text style={styles.tileName} numberOfLines={2}>{mitra.full_name}</Text>
                {mitra.specialization ? (
                  <View style={styles.skillBadge}>
                    <Text style={styles.skillBadgeText} numberOfLines={1}>{mitra.specialization}</Text>
                  </View>
                ) : null}
                <View style={styles.tileStats}>
                  <View style={styles.tileStat}>
                    <Ionicons name="briefcase-outline" size={12} color={colors.textLight} />
                    <Text style={styles.tileStatText}>{mitra.experience > 0 ? `${mitra.experience} th pengalaman` : 'Pengalaman belum tercatat'}</Text>
                  </View>
                  <View style={styles.tileStatDivider} />
                  <View style={styles.tileStat}>
                    <Ionicons name="checkmark-done-outline" size={12} color={colors.textLight} />
                    <Text style={styles.tileStatText}>{mitra.total_orders_completed} tugas</Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.gray100,
  },
  headerTitle: { fontSize: 16, fontWeight: '800', color: colors.textDark },
  searchBarContainer: {
    margin: 16,
    height: 48,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: colors.textDark, height: '100%' },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
  sectionSubtitle: { fontSize: 12, color: colors.textLight, marginBottom: 14, marginLeft: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: {
    width: '47%',
    flexGrow: 1,
    backgroundColor: colors.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  verifyBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileAvatar: { width: 58, height: 58, borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFF', fontSize: 24, fontWeight: 'bold' },
  tileName: { fontSize: 13.5, fontWeight: '800', color: colors.textDark, textAlign: 'center', marginTop: 10, minHeight: 34 },
  skillBadge: { backgroundColor: colors.primaryLight, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, marginTop: 4, maxWidth: '100%' },
  skillBadgeText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  tileStats: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  tileStat: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tileStatText: { fontSize: 12, color: colors.textLight, fontWeight: '600' },
  tileStatDivider: { width: 1, height: 12, backgroundColor: colors.border },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { fontSize: 14, lineHeight: 21, color: colors.textLight, marginTop: 12, textAlign: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.textDark, marginTop: 14, textAlign: 'center' },
  retryBtn: { marginTop: 18, minHeight: 48, paddingHorizontal: 24, borderRadius: 14, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  retryBtnText: { fontSize: 15, fontWeight: '700', color: '#FFF' },
});
