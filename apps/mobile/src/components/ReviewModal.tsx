import React, { useState } from 'react';
import { StyleSheet, Text, View, Modal, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, theme } from '../theme/colors';
import { submitReview } from '../utils/orders';
import Button from './Button';

interface ReviewModalProps {
  visible: boolean;
  orderId: string;
  mitraId: string;
  userId: string;
  mitraName: string;
  onClose: () => void;
  onSubmitSuccess: () => void;
}

export default function ReviewModal({
  visible,
  orderId,
  mitraId,
  userId,
  mitraName,
  onClose,
  onSubmitSuccess
}: ReviewModalProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Rating Diperlukan', 'Harap pilih bintang ulasan terlebih dahulu.');
      return;
    }

    if (!comment.trim()) {
      Alert.alert('Komentar Diperlukan', 'Harap tulis komentar ulasan terlebih dahulu.');
      return;
    }

    setIsSubmitting(true);

    // Lewat API server web (PR-20): tidak menulis tabel reviews langsung,
    // rating mitra dihitung ulang server.
    const res = await submitReview(orderId, mitraId, userId, { rating, comment });
    setIsSubmitting(false);
    if (res.success) {
      Alert.alert('Terima Kasih!', 'Ulasan Anda sangat berarti bagi kami dan Mitra.', [
        {
          text: 'Selesai',
          onPress: () => {
            onSubmitSuccess();
          }
        }
      ]);
    } else {
      Alert.alert('Gagal Mengirim Ulasan', res.error || 'Terjadi kesalahan sistem.');
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Bagaimana Layanan Mitra?</Text>
          <Text style={styles.modalSubtitle}>
            Berikan ulasan Anda tentang pendampingan oleh {mitraName}
          </Text>

          {/* Star Rating Selector */}
          <View style={styles.starRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity
                key={star}
                onPress={() => setRating(star)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={star <= rating ? 'star' : 'star-outline'}
                  size={36}
                  color={star <= rating ? theme.focus : theme.line}
                  style={styles.starIcon}
                />
              </TouchableOpacity>
            ))}
          </View>

          {/* Text Input Feedback */}
          <View style={styles.inputContainer}>
            <Text style={styles.inputLabel}>Tulis Komentar</Text>
            <TextInput
              style={styles.textArea}
              placeholder="Ceritakan pengalaman Anda menggunakan layanan mitra..."
              multiline={true}
              numberOfLines={4}
              value={comment}
              onChangeText={setComment}
              placeholderTextColor={theme.muted}
            />
          </View>

          {/* Actions */}
          <View style={styles.btnRow}>
            <TouchableOpacity 
              style={[styles.actionBtn, styles.btnOutline]} 
              onPress={onClose}
              disabled={isSubmitting}
            >
              <Text style={styles.btnOutlineText}>Lewati</Text>
            </TouchableOpacity>
            
            {isSubmitting ? (
              <View style={styles.loaderContainer}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : (
              <TouchableOpacity 
                style={[styles.actionBtn, styles.btnPrimary]} 
                onPress={handleSubmit}
              >
                <Text style={styles.btnPrimaryText}>Kirim</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(6, 59, 36, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: { backgroundColor: theme.surface, width: '100%', borderRadius: theme.radiusCard, padding: 22, alignItems: 'center' },
  modalTitle: { fontSize: 20, fontWeight: '800', color: theme.ink, textAlign: 'center' },
  modalSubtitle: { fontSize: 14, color: theme.muted, textAlign: 'center', marginTop: 6, lineHeight: 20, paddingHorizontal: 8 },
  starRow: {
    flexDirection: 'row',
    marginVertical: 24,
    gap: 8,
  },
  starIcon: {
    marginHorizontal: 2,
  },
  inputContainer: {
    width: '100%',
    marginBottom: 20,
  },
  inputLabel: { fontSize: 14, fontWeight: '700', color: theme.ink, marginBottom: 7 },
  textArea: { borderWidth: 1.5, borderColor: theme.line, borderRadius: theme.radiusControl, padding: 14, minHeight: 96, fontSize: 16, color: theme.ink, backgroundColor: theme.surface, textAlignVertical: 'top' },
  btnRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 12,
  },
  actionBtn: { flex: 1, minHeight: theme.buttonPrimaryHeight, borderRadius: theme.radiusPill, alignItems: 'center', justifyContent: 'center' },
  btnOutline: {
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  btnOutlineText: { fontSize: 15, fontWeight: '700', color: theme.ink },
  btnPrimary: {
    backgroundColor: colors.primary,
  },
  btnPrimaryText: { fontSize: 15, fontWeight: '800', color: theme.surface },
  loaderContainer: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
