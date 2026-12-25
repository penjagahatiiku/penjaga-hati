/**
 * Mobile Mitra — Hari Ini (React Native).
 * Arah: jelas & cepat; toggle Online besar di atas (pola driver app),
 * tawaran dengan countdown bar + tombol Terima lebar, lalu tugas aktif.
 */
import React from "react";
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const C = {
  bg: "#F4F6F8",
  card: "#FFFFFF",
  border: "#E2E8F0",
  ink: "#0F172A",
  muted: "#64748B",
  primary: "#0F766E",
  primarySoft: "#E6F4F1",
  amber: "#B45309",
  amberSoft: "#FFF7ED",
  navy: "#1E3A5F",
};

export default function MobileMitraHariIni() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Toggle online besar di atas */}
      <View style={styles.onlineCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.onlineTitle}>Status: Offline</Text>
          <Text style={styles.onlineHint}>
            Aktifkan untuk menerima tawaran dan muncul ke pelanggan.
          </Text>
        </View>
        <Switch
          accessibilityLabel="Aktifkan status mitra"
          value={false}
          trackColor={{ false: "#64748B", true: C.primary }}
          thumbColor="#FFFFFF"
        />
      </View>

      <TouchableOpacity
        style={styles.gpsButton}
        accessibilityRole="button"
        accessibilityLabel="Perbarui titik GPS"
      >
        <Ionicons name="location-outline" size={16} color={C.navy} />
        <Text style={styles.gpsButtonText}>Perbarui GPS</Text>
      </TouchableOpacity>

      <View style={styles.sampleNote} data-sample="true">
        <Text style={styles.sampleNoteText}>
          Contoh data — bukan data produksi.
        </Text>
      </View>

      {/* Tawaran baru dengan countdown bar */}
      <View style={[styles.card, { borderColor: "#FCD34D" }]}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Tawaran baru</Text>
          <View style={styles.badgeAmber}>
            <Text style={styles.badgeAmberText}>Sisa 04:32</Text>
          </View>
        </View>
        <Text style={styles.patient}>Bapak Yusuf, 72 tahun</Text>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={15} color={C.muted} />
          <Text style={styles.metaText}>RS Telogorejo · 3,1 km · Silver 12 jam</Text>
        </View>
        <Text style={styles.pay}>Rp180.000 bersih</Text>
        <View
          style={styles.progressTrack}
          accessibilityRole="progressbar"
          accessibilityLabel="Sisa waktu respons tawaran"
          accessibilityValue={{ min: 0, max: 300, now: 28 }}
        >
          <View style={styles.progressFill} />
        </View>
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.primaryButton}
            accessibilityRole="button"
            accessibilityLabel="Terima tawaran"
          >
            <Text style={styles.primaryButtonText}>Terima</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.outlineButton}
            accessibilityRole="button"
            accessibilityLabel="Tolak tawaran"
          >
            <Text style={styles.outlineButtonText}>Tolak</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Tugas aktif */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>Tugas aktif</Text>
          <View style={styles.badgeBlue}>
            <Text style={styles.badgeBlueText}>Menuju RS</Text>
          </View>
        </View>
        <Text style={styles.patient}>Ibu Sari, 68 tahun</Text>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={15} color={C.muted} />
          <Text style={styles.metaText}>RS St. Elisabeth · 2,4 km</Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={15} color={C.muted} />
          <Text style={styles.metaText}>10.00–22.00 · Bronze 12 jam</Text>
        </View>
        <TouchableOpacity
          style={styles.primaryButtonWide}
          accessibilityRole="button"
          accessibilityLabel="Buka tugas aktif"
        >
          <Text style={styles.primaryButtonText}>Buka Tugas</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, gap: 12 },
  onlineCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.navy,
    borderRadius: 12,
    padding: 16,
  },
  onlineTitle: { color: "#fff", fontSize: 18, fontWeight: "800" },
  onlineHint: { color: "#CBD5E1", fontSize: 13, marginTop: 2 },
  gpsButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.border,
  },
  gpsButtonText: { fontSize: 14, fontWeight: "700", color: C.navy },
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
  pay: { fontSize: 15, fontWeight: "700", color: C.primary },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "#E2E8F0",
    overflow: "hidden",
  },
  progressFill: {
    width: "9%",
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#D97706",
  },
  actionRow: { flexDirection: "row", gap: 8 },
  primaryButton: {
    minHeight: 44,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.primary,
    borderRadius: 8,
  },
  primaryButtonWide: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.primary,
    borderRadius: 8,
    marginTop: 4,
  },
  primaryButtonText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  outlineButton: {
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 8,
    backgroundColor: "#fff",
  },
  outlineButtonText: { fontSize: 14, fontWeight: "700", color: C.ink },
  badgeAmber: {
    backgroundColor: C.amberSoft,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeAmberText: { fontSize: 11, fontWeight: "700", color: C.amber },
  badgeBlue: {
    backgroundColor: "#EFF6FF",
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeBlueText: { fontSize: 11, fontWeight: "700", color: "#1D4ED8" },
});
