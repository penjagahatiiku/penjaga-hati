import React, { useState } from 'react';
import { StyleSheet, Text, View, TextInput, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { submitReview } from '../utils/orders';

interface ReviewFormProps {
  orderId: string;
  mitraId: string;
  userId: string;
  onSuccess?: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Buruk sekali 😞',
  2: 'Buruk 🙁',
  3: 'Cukup Baik 😐',
  4: 'Sangat Baik 🙂',
  5: 'Sempurna! 🤩',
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
          <TouchableOpacity key={star} onPress={() => setRating(star)} activeOpacity={0.7}>
            <Ionicons
              name={star <= rating ? 'star' : 'star-outline'}
              size={36}
              color={star <= rating ? '#F59E0B' : colors.gray300}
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
        placeholderTextColor="#94A3B8"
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
  card: { backgroundColor: colors.white, borderRadius: 20, padding: 20, borderWidth: 1, borderColor: colors.border },
  title: { fontSize: 16, fontWeight: '900', color: colors.textDark },
  subtitle: { fontSize: 13, color: colors.textLight, marginTop: 4 },
  starsRow: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 16 },
  ratingLabel: { textAlign: 'center', marginTop: 8, fontSize: 13, fontWeight: '600', color: colors.primaryDark },
  textArea: { marginTop: 16, minHeight: 90, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12, fontSize: 14, color: colors.textDark, textAlignVertical: 'top', backgroundColor: '#F8FAFC' },
  counter: { textAlign: 'right', fontSize: 11, color: colors.textLight, marginTop: 4 },
  submitBtn: { marginTop: 12, height: 48, borderRadius: 12, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitBtnDisabled: { opacity: 0.6 },
  submitText: { color: '#FFF', fontWeight: 'bold', fontSize: 14 },
});
