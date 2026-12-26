import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, tone } from '../theme/colors';
import { askPenjagaHatiAssistant, ChatMessage } from '../utils/ai';

interface Bubble extends ChatMessage {
  id: string;
  failed?: boolean;
}

const SUGGESTIONS = [
  'Apa yang perlu disiapkan sebelum rawat inap?',
  'Cara merawat lansia pasca stroke di rumah?',
  'Bagaimana menjaga nutrisi pasien kemoterapi?',
  'Kapan harus segera ke IGD?',
];

const WELCOME =
  'Halo! Saya Asisten Penjaga Hati\n\nSaya bisa membantu menjawab pertanyaan seputar kesehatan, perawatan pasien dan lansia, persiapan ke rumah sakit, dan layanan Penjaga Hati.\n\nSaya bukan pengganti dokter — untuk diagnosis dan pengobatan, tetap konsultasikan ke tenaga medis.';

let seq = 0;
const nextId = () => `m${Date.now()}_${seq++}`;

/**
 * Tombol mengambang + panel percakapan "Asisten Penjaga Hati".
 * Ditempatkan sebagai overlay di shell aplikasi agar muncul di semua tab.
 */
export default function PenjagaHatiAssistant() {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Bubble[]>([]);
  const [input, setInput] = useState('');
  const [thinking, setThinking] = useState(false);
  const listRef = useRef<FlatList<Bubble>>(null);

  // Denyut halus pada tombol mengambang untuk menarik perhatian.
  const glow = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [glow]);

  const ringScale = glow.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] });
  const ringOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] });

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, []);

  const send = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || thinking) return;

      const userMsg: Bubble = { id: nextId(), role: 'user', content: clean };
      const history: ChatMessage[] = [
        ...messages.filter((m) => !m.failed).map(({ role, content }) => ({ role, content })),
        { role: 'user', content: clean },
      ];

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setThinking(true);
      scrollToEnd();

      const res = await askPenjagaHatiAssistant(history);
      setThinking(false);
      setMessages((prev) => [
        ...prev,
        {
          id: nextId(),
          role: 'assistant',
          content: res.success ? res.content! : res.error!,
          failed: !res.success,
        },
      ]);
      scrollToEnd();
    },
    [messages, thinking, scrollToEnd],
  );

  const renderItem = ({ item }: { item: Bubble }) => {
    const mine = item.role === 'user';
    return (
      <View style={[styles.row, mine ? styles.rowMine : styles.rowAi]}>
        {!mine && (
          <View style={[styles.aiAvatar, item.failed && { backgroundColor: colors.error }]}>
            <Ionicons name={item.failed ? 'alert' : 'sparkles'} size={13} color="#FFF" />
          </View>
        )}
        <View
          style={[
            styles.bubble,
            mine ? styles.bubbleMine : styles.bubbleAi,
            item.failed && styles.bubbleFail,
          ]}
        >
          <Text style={[styles.bubbleText, mine && { color: '#FFF' }, item.failed && { color: '#991B1B' }]}>
            {item.content}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <>
      {/* Tombol mengambang */}
      <View style={styles.fabWrap} pointerEvents="box-none">
        <Animated.View
          style={[styles.fabRing, { transform: [{ scale: ringScale }], opacity: ringOpacity }]}
          pointerEvents="none"
        />
        <TouchableOpacity
          style={styles.fab}
          onPress={() => setOpen(true)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Buka Asisten Penjaga Hati, asisten kesehatan"
        >
          <Ionicons name="sparkles" size={21} color="#FFF" />
        </TouchableOpacity>
      </View>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <View style={styles.overlay}>
          <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={() => setOpen(false)} />
          <KeyboardAwareScrollView
            style={[styles.panel, { paddingBottom: insets.bottom }]}
            contentContainerStyle={{ flexGrow: 1 }}
            enableOnAndroid
            extraHeight={110}
            keyboardShouldPersistTaps="handled"
            keyboardOpeningTime={0}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerAvatar}>
                <Ionicons name="sparkles" size={17} color={tone.mintBright} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.headerTitle}>Asisten Penjaga Hati</Text>
                <Text style={styles.headerSub}>Asisten kesehatan Penjaga Hati</Text>
              </View>
              <TouchableOpacity
                onPress={() => setOpen(false)}
                style={styles.headerClose}
                accessibilityRole="button"
                accessibilityLabel="Tutup Asisten Penjaga Hati"
              >
                <Ionicons name="close" size={20} color={tone.onDarkMuted} />
              </TouchableOpacity>
            </View>

            {/* Peringatan medis */}
            <View style={styles.disclaimer}>
              <Ionicons name="information-circle" size={14} color={colors.primaryDark} />
              <Text style={styles.disclaimerText}>
                Informasi edukatif, bukan diagnosis medis. Darurat? Hubungi 119.
              </Text>
            </View>

            {messages.length === 0 ? (
              <View style={styles.welcomeWrap}>
                <Text style={styles.welcomeText}>{WELCOME}</Text>
                <Text style={styles.suggestLabel}>Coba tanyakan</Text>
                {SUGGESTIONS.map((s) => (
                  <TouchableOpacity key={s} style={styles.suggestChip} onPress={() => send(s)} activeOpacity={0.7}>
                    <Ionicons name="help-circle-outline" size={15} color={colors.primary} />
                    <Text style={styles.suggestText}>{s}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            ) : (
              <FlatList
                ref={listRef}
                data={messages}
                keyExtractor={(m) => m.id}
                renderItem={renderItem}
                contentContainerStyle={styles.listContent}
                onContentSizeChange={scrollToEnd}
                showsVerticalScrollIndicator={false}
                ListFooterComponent={
                  thinking ? (
                    <View style={[styles.row, styles.rowAi]}>
                      <View style={styles.aiAvatar}>
                        <Ionicons name="sparkles" size={13} color="#FFF" />
                      </View>
                      <View style={[styles.bubble, styles.bubbleAi, styles.typing]}>
                        <ActivityIndicator size="small" color={colors.primary} />
                        <Text style={styles.typingText}>Asisten Penjaga Hati sedang menulis…</Text>
                      </View>
                    </View>
                  ) : null
                }
              />
            )}

            {/* Input */}
            <View style={styles.inputBar}>
              <TextInput
                style={styles.input}
                placeholder="Tanya seputar kesehatan…"
                placeholderTextColor={colors.textLight}
                value={input}
                onChangeText={setInput}
                multiline
                maxLength={1000}
                blurOnSubmit={false}
                enablesReturnKeyAutomatically
              />
              <TouchableOpacity
                style={[styles.sendBtn, (!input.trim() || thinking) && styles.sendDisabled]}
                onPress={() => send(input)}
                disabled={!input.trim() || thinking}
                accessibilityRole="button"
                accessibilityLabel="Kirim pertanyaan"
              >
                <Ionicons name="arrow-up" size={19} color="#FFF" />
              </TouchableOpacity>
            </View>
          </KeyboardAwareScrollView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  // FAB
  fabWrap: { position: 'absolute', right: 18, bottom: 92, alignItems: 'center', justifyContent: 'center' },
  fabRing: { position: 'absolute', width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 10,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.25)',
  },

  // Panel
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(6,45,40,0.55)',
  },
  panel: {
    height: '88%',
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 14,
    backgroundColor: tone.heroDeep,
  },
  headerAvatar: {
    width: 36,
    height: 36,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 16, fontWeight: '900', color: tone.onDark, letterSpacing: -0.3 },
  headerSub: { fontSize: 11, color: tone.onDarkMuted, marginTop: 2, fontWeight: '600' },
  headerClose: {
    width: 32,
    height: 32,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  disclaimer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: colors.primaryLight,
  },
  disclaimerText: { flex: 1, fontSize: 10.5, color: colors.primaryDark, fontWeight: '700', lineHeight: 15 },

  // Welcome / saran
  welcomeWrap: { flex: 1, paddingHorizontal: 18, paddingTop: 18 },
  welcomeText: { fontSize: 13.5, lineHeight: 21, color: colors.textDark },
  suggestLabel: {
    fontSize: 10.5,
    fontWeight: '900',
    color: colors.textLight,
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginTop: 20,
    marginBottom: 9,
  },
  suggestChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: colors.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 13,
    paddingVertical: 12,
    marginBottom: 8,
  },
  suggestText: { flex: 1, fontSize: 12.5, color: colors.textDark, fontWeight: '600', lineHeight: 18 },

  // Percakapan
  listContent: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'flex-end' },
  rowMine: { justifyContent: 'flex-end' },
  rowAi: { justifyContent: 'flex-start' },
  aiAvatar: {
    width: 26,
    height: 26,
    borderRadius: 9,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: { maxWidth: '82%', borderRadius: 17, paddingHorizontal: 14, paddingVertical: 11 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 5 },
  bubbleAi: {
    backgroundColor: colors.white,
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  bubbleFail: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  bubbleText: { fontSize: 13.5, lineHeight: 20, color: colors.textDark },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  typingText: { fontSize: 12, color: colors.textLight, fontWeight: '600' },

  // Input
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 9,
    paddingHorizontal: 14,
    paddingTop: 11,
    paddingBottom: 12,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    backgroundColor: colors.gray100,
    borderRadius: 15,
    paddingHorizontal: 15,
    paddingTop: 13,
    paddingBottom: 13,
    fontSize: 13.5,
    color: colors.textDark,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 15,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { backgroundColor: colors.gray300 },
});
