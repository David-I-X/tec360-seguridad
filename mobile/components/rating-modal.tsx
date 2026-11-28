import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MONO_FONT, NEU, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';

const STAR_LABELS = ['', 'Malo', 'Regular', 'Bueno', 'Muy bueno', 'Excelente'];

interface RatingModalProps {
  visible: boolean;
  techName?: string;
  onClose: () => void;
  onSubmit: (rating: number, comment: string) => Promise<void>;
}

export default function RatingModal({ visible, techName, onClose, onSubmit }: RatingModalProps) {
  const { palette, polarity, isDark } = useAppTheme();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) {
      Alert.alert('Selecciona una calificación', 'Toca las estrellas para calificar');
      return;
    }
    if (comment.trim().length > 0 && comment.trim().length < 10) {
      Alert.alert('Comentario muy corto', 'Si dejas un comentario, escribe al menos 10 caracteres');
      return;
    }

    setIsSending(true);
    try {
      await onSubmit(rating, comment.trim());
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'No se pudo enviar la calificación';
      Alert.alert('Error', message);
    } finally {
      setIsSending(false);
    }
  };

  const canSubmit = rating > 0 && !isSending;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.overlay, { backgroundColor: palette.bgOverlay }]}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View
          style={[
            styles.card,
            polarity === 'light' ? NEU.raisedLight : NEU.raised,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          <Pressable
            style={({ pressed }) => [
              styles.closeBtn,
              {
                backgroundColor: palette.bgFlat,
                borderColor: palette.border,
                opacity: isSending ? 0.5 : pressed ? 0.85 : 1,
              },
            ]}
            onPress={onClose}
            disabled={isSending}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSending }}
            accessibilityLabel="Cerrar modal de calificación"
          >
            <Ionicons name="close" size={20} color={palette.text} />
          </Pressable>

          <View
            style={[
              styles.headerIconTile,
              {
                backgroundColor: COLORS.primary,
                borderColor: isDark ? '#E2E8F0' : '#0B0B0D',
              },
            ]}
          >
            <Ionicons name="star" size={24} color={COLORS.onPrimary} />
          </View>

          <Text style={[styles.title, { color: palette.text }]}>Califica el servicio</Text>
          {techName ? (
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              ¿Cómo fue tu experiencia con {techName}?
            </Text>
          ) : null}

          <View
            style={styles.starsRow}
            accessibilityRole="radiogroup"
            accessibilityLabel="Puntuación de 1 a 5 estrellas"
          >
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= rating;
              const selected = star === rating;
              return (
                <Pressable
                  key={star}
                  onPress={() => setRating(star)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${star} ${star === 1 ? 'estrella' : 'estrellas'} — ${STAR_LABELS[star]}`}
                  style={({ pressed }) => [
                    styles.starTouch,
                    {
                      backgroundColor: active
                        ? isDark
                          ? palette.bgFlat
                          : COLORS.primary
                        : palette.bgFlat,
                      borderColor: active
                        ? isDark
                          ? COLORS.amber
                          : '#0B0B0D'
                        : palette.border,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <Ionicons
                    name={active ? 'star' : 'star-outline'}
                    size={22}
                    color={
                      active
                        ? isDark
                          ? COLORS.amber
                          : COLORS.onPrimary
                        : palette.textSecondary
                    }
                  />
                </Pressable>
              );
            })}
          </View>

          {rating > 0 ? (
            <View
              style={[
                styles.starBadge,
                { backgroundColor: palette.bgFlat, borderColor: palette.border },
              ]}
            >
              <Text
                style={[
                  styles.starLabel,
                  TABULAR_NUMS,
                  { color: isDark ? COLORS.amber : palette.text },
                ]}
              >
                {rating}/5 · {STAR_LABELS[rating].toUpperCase()}
              </Text>
            </View>
          ) : null}

          <TextInput
            style={[
              styles.commentInput,
              {
                backgroundColor: palette.bgFlat,
                borderColor: palette.border,
                color: palette.text,
              },
            ]}
            value={comment}
            onChangeText={setComment}
            placeholder="Escribe un comentario (opcional, mín. 10 caracteres)"
            placeholderTextColor={palette.textSecondary}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
            maxLength={1000}
            accessibilityLabel="Comentario opcional sobre el servicio"
          />

          <Pressable
            onPress={handleSubmit}
            disabled={!canSubmit}
            accessibilityRole="button"
            accessibilityLabel="Enviar calificación"
            accessibilityState={{ disabled: !canSubmit, busy: isSending }}
            style={({ pressed }) => [
              styles.submitBtn,
              {
                backgroundColor: canSubmit ? COLORS.primary : palette.bgFlat,
                borderColor: canSubmit
                  ? isDark
                    ? '#E2E8F0'
                    : '#0B0B0D'
                  : palette.border,
                opacity: pressed && canSubmit ? 0.88 : 1,
              },
            ]}
          >
            {isSending ? (
              <ActivityIndicator color={COLORS.onPrimary} />
            ) : (
              <>
                <Ionicons
                  name="send"
                  size={16}
                  color={canSubmit ? COLORS.onPrimary : palette.textSecondary}
                />
                <Text
                  style={[
                    styles.submitText,
                    { color: canSubmit ? COLORS.onPrimary : palette.textSecondary },
                  ]}
                >
                  Enviar calificación
                </Text>
              </>
            )}
          </Pressable>

          <Pressable
            onPress={onClose}
            disabled={isSending}
            accessibilityRole="button"
            accessibilityState={{ disabled: isSending }}
            accessibilityLabel="Omitir calificación por ahora"
            style={({ pressed }) => [
              styles.skipBtn,
              { opacity: isSending ? 0.5 : pressed ? 0.7 : 1 },
            ]}
          >
            <Text style={[styles.skipText, { color: palette.textSecondary }]}>
              Omitir por ahora
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 390,
    borderRadius: RADIUS.md,
    padding: 24,
    paddingTop: 28,
    alignItems: 'center',
    borderWidth: 1,
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIconTile: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 21,
    fontWeight: '800',
    marginBottom: 4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 19,
  },
  starsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  starTouch: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  starBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    marginBottom: 14,
  },
  starLabel: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    letterSpacing: 0.6,
  },
  commentInput: {
    width: '100%',
    minHeight: 84,
    borderRadius: RADIUS.control,
    padding: 12,
    fontSize: 14,
    borderWidth: 1,
    marginBottom: 16,
    lineHeight: 20,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    minHeight: 48,
    width: '100%',
  },
  submitText: {
    fontSize: 15,
    fontWeight: '700',
  },
  skipBtn: {
    marginTop: 10,
    minHeight: 44,
    paddingHorizontal: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  skipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
