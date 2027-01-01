import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../theme/colors';
import { submitReview } from '../utils/orders';

interface ReviewFormProps {
  orderId: string;
  mitraId: string;
  userId: string;
  onSuccess?: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Buruk sekali',
  2: 'Buruk',
  3: 'Cukup Baik',
  4: 'Sangat Baik',
  5: 'Sempurna!',
};

export default function ReviewForm({ orderId, mitraId, userId, onSuccess }: ReviewFormProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Peringatan', 'Silakan pilih rating bintang terlebih dahulu.');
      return;
    }
    if (!comment.trim()) {
      Alert.alert('Peringatan', 'Silakan tulis komentar Anda.');
      return;
    }
    setSubmitting(true);
    const res = await submitReview(orderId, mitraId, userId, { rating, comment });
    setSubmitting(false);
    if (res.success) {
      Alert.alert('Terima Kasih!', 'Ulasan Anda berhasil dikirim.');
      onSuccess?.();
    } else {
      Alert.alert('Gagal', res.error || 'Tidak dapat mengirim ulasan.');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Beri Ulasan Layanan</Text>
      <Text style={styles.subtitle}>Bagaimana pengalaman Anda dengan mitra pendamping?</Text>

      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((star) => (
          <TouchableOpacity key={star} onPress={() => setRating(star)} activeOpacity={0.7} style={styles.starBtn} accessibilityRole="button" accessibilityLabel={`Beri ${star} bintang`}>
            <Ionicons
              name={star <= rating ? 'star' : 'star-outline'}
              size={36}
              color={star <= rating ? theme.focus : theme.line}
            />
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.ratingLabel}>{rating ? RATING_LABELS[rating] : 'Pilih rating'}</Text>

      <TextInput
        style={styles.textArea}
        value={comment}
        onChangeText={setComment}
        placeholder="Ceritakan pengalaman Anda..."
        placeholderTextColor={theme.muted}
        multiline
        numberOfLines={4}
        maxLength={500}
      />
      <Text style={styles.counter}>{comment.length}/500</Text>

      <TouchableOpacity
        style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color="#FFF" size="small" />
        ) : (
          <>
            <Ionicons name="send" size={16} color="#FFF" />
            <Text style={styles.submitText}>Kirim Ulasan</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.surface, borderRadius: theme.radiusCard, padding: 20 },
  title: { fontSize: 17, fontWeight: '800', color: theme.ink },
  subtitle: { fontSize: 14, lineHeight: 20, color: theme.muted, marginTop: 4 },
  starBtn: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16 },
  ratingLabel: { textAlign: 'center', marginTop: 8, fontSize: 14, fontWeight: '700', color: theme.brandDeep },
  textArea: { marginTop: 16, minHeight: 96, borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, padding: 14, fontSize: 16, color: theme.ink, textAlignVertical: 'top', backgroundColor: theme.surface },
  counter: { textAlign: 'right', fontSize: 12, color: theme.muted, marginTop: 4 },
  submitBtn: { marginTop: 12, minHeight: theme.buttonPrimaryHeight, borderRadius: theme.radiusPill, backgroundColor: theme.brand, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitBtnDisabled: { opacity: 0.6 },
  submitText: { color: theme.surface, fontWeight: '800', fontSize: 15 },
});
