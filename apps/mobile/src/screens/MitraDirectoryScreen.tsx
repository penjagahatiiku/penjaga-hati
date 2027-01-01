import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, theme } from '../theme/colors';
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


export default function MitraDirectoryScreen(_props: MitraDirectoryScreenProps) {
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
      {/* Bar Pencarian */}
      <View style={styles.searchBarContainer}>
        <Ionicons name="search" size={19} color={colors.textLight} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Cari nama atau keahlian…"
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholderTextColor={theme.muted}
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
                {mitra.avatar_url ? (
                  <Image source={{ uri: mitra.avatar_url }} style={styles.tileAvatar} />
                ) : (
                  <View
                    style={[styles.tileAvatar, styles.avatarFallback]}
                  >
                    <Text style={styles.avatarText}>{mitra.full_name.charAt(0).toUpperCase()}</Text>
                  </View>
                )}
                <Text style={styles.tileName} numberOfLines={2}>{mitra.full_name}</Text>
                <View style={styles.verifyChip}>
                  <Ionicons name="shield-checkmark" size={13} color={theme.brandDeep} />
                  <Text style={styles.verifyChipText}>Terverifikasi</Text>
                </View>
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
  searchBarContainer: { margin: 16, minHeight: 52, backgroundColor: theme.surface, borderRadius: theme.radiusControl, borderWidth: 1.5, borderColor: theme.line, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 16, color: theme.ink, minHeight: 48 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 24 },
  sectionSubtitle: { fontSize: 14, fontWeight: '600', color: theme.muted, marginBottom: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '47%', flexGrow: 1, backgroundColor: theme.surface, borderRadius: theme.radiusTile, padding: 16, alignItems: 'center' },
  verifyChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: theme.brandSoft, borderRadius: theme.radiusPill, paddingHorizontal: 10, paddingVertical: 4, marginTop: 6 },
  verifyChipText: { fontSize: 12, fontWeight: '800', color: theme.brandDeep },
  tileAvatar: { width: 56, height: 56, borderRadius: theme.radiusTile, backgroundColor: theme.brandSoft },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: theme.brandSoft },
  avatarText: { color: theme.brandDeep, fontSize: 24, fontWeight: '800' },
  tileName: { fontSize: 16, lineHeight: 21, fontWeight: '800', color: theme.ink, textAlign: 'center', marginTop: 12 },
  skillBadge: { backgroundColor: theme.brandTint, borderRadius: theme.radiusPill, paddingHorizontal: 10, paddingVertical: 4, marginTop: 8, maxWidth: '100%' },
  skillBadgeText: { fontSize: 12, fontWeight: '700', color: theme.brandDeep },
  tileStats: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  tileStat: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tileStatText: { fontSize: 12.5, color: theme.muted, fontWeight: '600' },
  tileStatDivider: { width: 1, height: 12, backgroundColor: colors.border },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  loadingText: { fontSize: 15, lineHeight: 22, color: theme.muted, marginTop: 12, textAlign: 'center' },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: theme.ink, marginTop: 14, textAlign: 'center' },
  retryBtn: { marginTop: 18, minHeight: theme.buttonPrimaryHeight, paddingHorizontal: 28, borderRadius: theme.radiusPill, backgroundColor: theme.brand, alignItems: 'center', justifyContent: 'center' },
  retryBtnText: { fontSize: 15, fontWeight: '800', color: theme.surface },
});
