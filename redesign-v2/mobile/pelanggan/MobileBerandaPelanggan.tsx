/**
 * Mobile Pelanggan — Beranda (React Native).
 * Arah: hangat & tenang; fokus satu aksi utama (Pesan) + kartu pesanan aktif + riwayat singkat.
 * Gaya visual mengikuti redesign-v2 web pelanggan (krem + evergreen).
 */
import React from "react";
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const C = {
  bg: "#FBF9F4",
  card: "#FFFFFF",
  border: "#E7E2D8",
  ink: "#1F2937",
  muted: "#6B7280",
  primary: "#0F766E",
  primarySoft: "#E6F4F1",
  amber: "#B45309",
  amberSoft: "#FFF7ED",
};

export default function MobileBerandaPelanggan() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>PENJAGA HATI</Text>
          <Text style={styles.title}>Selamat pagi, Nia</Text>
        </View>
        <TouchableOpacity
          style={styles.primaryButton}
          accessibilityRole="button"
          accessibilityLabel="Pesan pendamping baru"
        >
          <Ionicons name="add" size={18} color="#fff" />
          <Text style={styles.primaryButtonText}>Pesan</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.sampleNote} data-sample="true">
        <Text style={styles.sampleNoteText}>
          Contoh data — bukan data produksi.
        </Text>
      </View>

      {/* Kartu pesanan aktif */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Pendampingan berjalan</Text>
          <View style={styles.badgeGreen}>
            <Text style={styles.badgeGreenText}>Mitra menuju RS</Text>
          </View>
        </View>
        <Text style={styles.patient}>Ibu Sari, 68 tahun</Text>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={15} color={C.muted} />
          <Text style={styles.metaText}>RS St. Elisabeth — Kamar 204</Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={15} color={C.muted} />
          <Text style={styles.metaText}>Hari ini, 10.00–22.00</Text>
        </View>
        <TouchableOpacity
          style={styles.secondaryButton}
          accessibilityRole="button"
          accessibilityLabel="Lacak pendampingan"
        >
          <Text style={styles.secondaryButtonText}>Lacak Pendampingan</Text>
          <Ionicons name="chevron-forward" size={16} color={C.ink} />
        </TouchableOpacity>
      </View>

      {/* Perlu tindakan */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Perlu tindakan Anda</Text>
        <View style={styles.actionRow}>
          <Ionicons name="document-text-outline" size={18} color={C.amber} />
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>Unggah bukti transfer</Text>
            <Text style={styles.metaText}>
              Pesanan Bapak Yusuf menunggu pembayaran.
            </Text>
          </View>
        </View>
      </View>

      {/* Riwayat singkat */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Semua pesanan</Text>
        <View style={styles.listRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.actionTitle}>Bapak Yusuf · PH-2412-02</Text>
            <Text style={styles.metaText}>RS Telogorejo</Text>
          </View>
          <View style={styles.badgeAmber}>
            <Text style={styles.badgeAmberText}>Menunggu verifikasi</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.8,
    color: C.primary,
  },
  title: { fontSize: 20, fontWeight: "700", color: C.ink },
  primaryButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.primary,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  primaryButtonText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  sampleNote: {
    borderWidth: 1,
    borderColor: "#FCD34D",
    backgroundColor: "#FFFBEB",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sampleNoteText: { fontSize: 12, color: "#78350F", fontWeight: "600" },
  card: {
    backgroundColor: C.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.border,
    padding: 16,
    gap: 10,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: C.ink },
  patient: { fontSize: 18, fontWeight: "700", color: C.ink },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  metaText: { fontSize: 13, color: C.muted, flexShrink: 1 },
  badgeGreen: {
    backgroundColor: C.primarySoft,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeGreenText: { fontSize: 11, fontWeight: "700", color: C.primary },
  badgeAmber: {
    backgroundColor: C.amberSoft,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeAmberText: { fontSize: 11, fontWeight: "700", color: C.amber },
  secondaryButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    marginTop: 4,
  },
  secondaryButtonText: { fontSize: 14, fontWeight: "700", color: C.ink },
  actionRow: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  actionTitle: { fontSize: 14, fontWeight: "600", color: C.ink },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
});
