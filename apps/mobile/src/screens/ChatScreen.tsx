import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, theme } from '../theme/colors';
import {
  OrderMessage,
  fetchMessages,
  sendMessage,
  markMessagesRead,
  subscribeMessages,
} from '../utils/messages';

interface ChatScreenProps {
  orderId: string;
  userId: string;
  mitraName?: string;
  onBack: () => void;
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export default function ChatScreen({ orderId, userId, mitraName, onBack }: ChatScreenProps) {
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList<OrderMessage>>(null);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const data = await fetchMessages(orderId);
      if (!active) return;
      setMessages(data);
      setLoading(false);
      scrollToEnd();
      markMessagesRead(orderId, userId);
    })();

    const unsubscribe = subscribeMessages(orderId, (msg) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      scrollToEnd();
      if (msg.sender_id !== userId) markMessagesRead(orderId, userId);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [orderId, userId, scrollToEnd]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setInput('');
    const res = await sendMessage(orderId, userId, text, 'user');
    setSending(false);
    if (res.success && res.data) {
      setMessages((prev) => (prev.some((m) => m.id === res.data!.id) ? prev : [...prev, res.data!]));
      scrollToEnd();
    } else {
      setInput(text); // kembalikan teks bila gagal
    }
  };

  const renderItem = ({ item }: { item: OrderMessage }) => {
    const mine = item.sender_id === userId;
    return (
      <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs]}>
        <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
          <Text style={[styles.bubbleText, mine && { color: '#FFF' }]}>{item.message}</Text>
          <Text style={[styles.bubbleTime, mine && { color: 'rgba(255,255,255,0.7)' }]}>
            {formatTime(item.created_at)}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} accessibilityLabel="Kembali">
          <Ionicons name="arrow-back" size={22} color={colors.textDark} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>{mitraName || 'Mitra Pendamping'}</Text>
          <Text style={styles.headerSub}>Chat pesanan</Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : messages.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="chatbubbles-outline" size={48} color={colors.gray300} />
          <Text style={styles.emptyText}>Belum ada pesan. Sapa mitra Anda!</Text>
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
        />
      )}

      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
        <TextInput
          style={styles.input}
          placeholder="Tulis pesan…"
          placeholderTextColor={theme.muted}
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={2000}
        />
        <TouchableOpacity
          style={[styles.sendBtn, (!input.trim() || sending) && styles.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!input.trim() || sending}
          accessibilityLabel="Kirim pesan"
        >
          {sending ? (
            <ActivityIndicator size="small" color="#FFF" />
          ) : (
            <Ionicons name="send" size={18} color="#FFF" />
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
    gap: 12,
    paddingHorizontal: 12,
    paddingBottom: 12,
  },
  backBtn: { width: 44, height: 44, borderRadius: theme.radiusPill, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.brandTint },
  headerTitle: { fontSize: 17, fontWeight: '800', color: theme.ink },
  headerSub: { fontSize: 13, color: theme.muted, marginTop: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  emptyText: { fontSize: 15, lineHeight: 22, color: theme.muted, textAlign: 'center', paddingHorizontal: 24 },
  listContent: { padding: 16, gap: 8 },
  bubbleRow: { flexDirection: 'row' },
  rowMine: { justifyContent: 'flex-end' },
  rowTheirs: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '78%', borderRadius: theme.radiusTile, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleTheirs: { backgroundColor: theme.surface, borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 15, color: theme.ink, lineHeight: 22 },
  bubbleTime: { fontSize: 11, color: theme.muted, marginTop: 3, alignSelf: 'flex-end' },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  input: { flex: 1, maxHeight: 110, minHeight: 52, backgroundColor: theme.page, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, paddingHorizontal: 14, paddingTop: 13, paddingBottom: 13, fontSize: 16, color: theme.ink },
  sendBtn: { width: 52, height: 52, borderRadius: theme.radiusPill, backgroundColor: theme.brand, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { backgroundColor: theme.line },
});
