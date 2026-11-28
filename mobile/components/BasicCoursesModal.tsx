import React from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS, MONO_FONT, NEU, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { NeuButton, NeuCard, NeuWell, StatusLed } from '@/components/neu';
import { useAppTheme } from '@/lib/theme-context';

interface BasicCoursesModalProps {
  visible: boolean;
  onDismiss: () => void;
  onStartCourse: () => void;
  onViewAllCourses: () => void;
  mode?: 'intro' | 'gate';
}

export function BasicCoursesModal({
  visible,
  onDismiss,
  onStartCourse,
  onViewAllCourses,
  mode = 'intro',
}: BasicCoursesModalProps) {
  const { palette, polarity, isDark } = useAppTheme();

  if (!visible) return null;
  const isGate = mode === 'gate';
  const accentFg = isDark ? palette.text : palette.primary;
  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';

  const handleStart = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onStartCourse();
  };

  const handleViewAll = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onViewAllCourses();
  };

  const handleDismiss = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onDismiss();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleDismiss}
      statusBarTranslucent
    >
      <View style={[styles.overlay, { backgroundColor: palette.bgOverlay }]}>
        <View
          style={[
            styles.modalContainer,
            polarity === 'light' ? NEU.raisedLight : NEU.raised,
            { backgroundColor: palette.bgCard, borderColor: palette.border },
          ]}
        >
          <Pressable
            style={({ pressed }) => [
              styles.closeBtn,
              {
                backgroundColor: palette.bgFlat,
                borderColor: palette.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
            onPress={handleDismiss}
            accessibilityRole="button"
            accessibilityLabel="Cerrar aviso de inducción"
          >
            <Ionicons name="close" size={20} color={palette.text} />
          </Pressable>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            <View style={styles.badgeRow}>
              <View
                style={[
                  styles.badge,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <StatusLed tone={isGate ? 'amber' : 'violet'} polarity={polarity} />
                <Ionicons
                  name={isGate ? 'lock-closed-outline' : 'school-outline'}
                  size={14}
                  color={accentFg}
                />
                <Text style={[styles.badgeText, { color: palette.text }]}>
                  {isGate ? 'REQUISITO PARA OPERAR · ORVA ACADEMIA' : 'ORVA ACADEMIA'}
                </Text>
              </View>
            </View>

            <View
              style={[
                styles.heroTile,
                {
                  backgroundColor: isGate ? COLORS.amber : COLORS.primary,
                  borderColor: isGate ? '#0B0B0D' : accentBorder,
                },
              ]}
            >
              <Ionicons
                name={isGate ? 'lock-closed-outline' : 'ribbon-outline'}
                size={30}
                color={isGate ? COLORS.onAmber : COLORS.onPrimary}
              />
            </View>

            <Text style={[styles.title, { color: palette.text }]}>
              {isGate ? 'Completa el curso obligatorio' : 'Bienvenido al Equipo Técnico'}
            </Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              {isGate
                ? 'Para aceptar o cotizar un trabajo disponible, primero completa el curso obligatorio en ORVA Academia.'
                : 'Comienza completando la inducción técnica. También puedes omitirla por ahora para revisar el radar.'}
            </Text>

            <NeuCard
              polarity={polarity}
              style={[styles.courseCard, { borderColor: palette.border }]}
            >
              <View style={styles.courseHeader}>
                <View
                  style={[
                    styles.categoryPill,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                >
                  <Text style={[styles.categoryPillText, { color: palette.textSecondary }]}>
                    INDUCCIÓN BÁSICA
                  </Text>
                </View>
                <View style={styles.pointsPill}>
                  <Text style={[styles.pointsPillText, TABULAR_NUMS]}>+25 PTS</Text>
                </View>
              </View>

              <Text style={[styles.courseTitle, { color: palette.text }]}>
                Fundamentos de Instalación y Seguridad ORVA
              </Text>

              <Text style={[styles.courseDescription, { color: palette.textSecondary }]}>
                Protocolos de oro, manejo de ramales automotrices, herramientas esenciales y toma de evidencias.
              </Text>

              <View style={[styles.metaRow, { borderTopColor: palette.border }]}>
                <View style={styles.metaItem}>
                  <Ionicons name="time-outline" size={14} color={palette.textSecondary} />
                  <Text style={[styles.metaText, TABULAR_NUMS, { color: palette.textSecondary }]}>
                    ~2 h
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons name="layers-outline" size={14} color={palette.textSecondary} />
                  <Text style={[styles.metaText, { color: palette.textSecondary }]}>
                    Principiante
                  </Text>
                </View>
                <View style={styles.metaItem}>
                  <Ionicons name="shield-checkmark-outline" size={14} color={accentFg} />
                  <Text style={[styles.metaText, { color: accentFg }]}>Certificado</Text>
                </View>
              </View>
            </NeuCard>

            <NeuWell
              polarity={polarity}
              style={[
                styles.noticeWell,
                {
                  borderColor: palette.border,
                  borderLeftColor: isGate ? COLORS.amber : COLORS.primary,
                },
              ]}
            >
              <Ionicons name="information-circle-outline" size={18} color={accentFg} />
              <Text style={[styles.noticeText, { color: palette.textSecondary }]}>
                <Text style={{ fontWeight: '700', color: palette.text }}>
                  {isGate
                    ? 'Requisito para tomar servicios: '
                    : 'Explora los trabajos disponibles: '}
                </Text>
                {isGate
                  ? 'Puedes ver el radar de solicitudes, pero necesitas completar este curso antes de cotizar.'
                  : 'Pulsa en "Omitir por ahora" para explorar trabajos; al intentar cotizar te guiaremos al curso.'}
              </Text>
            </NeuWell>

            <View style={styles.actionsContainer}>
              <NeuButton
                label={isGate ? 'IR A REALIZAR EL CURSO' : 'COMENZAR CURSO BÁSICO'}
                icon="play"
                tone="primary"
                ledTone={isGate ? 'amber' : 'violet'}
                polarity={polarity}
                onPress={handleStart}
                style={styles.primaryBtn}
              />

              <Pressable
                style={({ pressed }) => [
                  styles.dismissBtn,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                onPress={handleDismiss}
                accessibilityRole="button"
                accessibilityLabel="Omitir curso por ahora"
              >
                <Text style={[styles.dismissBtnText, { color: palette.text }]}>
                  Omitir por ahora
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
                onPress={handleViewAll}
                accessibilityRole="button"
                accessibilityLabel="Ver catálogo de cursos de ORVA Academia"
              >
                <Text style={[styles.secondaryBtnText, { color: accentFg }]}>
                  Ver catálogo de cursos
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: Platform.OS === 'ios' ? 44 : 24,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '90%',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 22,
    paddingTop: 28,
    alignItems: 'center',
  },
  badgeRow: {
    marginBottom: 14,
    paddingRight: 36,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    letterSpacing: 0.6,
  },
  heroTile: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 18,
    paddingHorizontal: 4,
  },
  courseCard: {
    width: '100%',
    borderRadius: RADIUS.md,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
  },
  courseHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  categoryPillText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    letterSpacing: 0.6,
  },
  pointsPill: {
    backgroundColor: COLORS.amber,
    borderColor: '#0B0B0D',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sharp,
  },
  pointsPillText: {
    color: COLORS.onAmber,
    fontSize: 11,
    fontWeight: '800',
    fontFamily: MONO_FONT,
  },
  courseTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
    lineHeight: 20,
  },
  courseDescription: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    borderTopWidth: 1,
    paddingTop: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
  },
  noticeWell: {
    width: '100%',
    borderRadius: RADIUS.sharp,
    borderLeftWidth: 3,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 18,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  actionsContainer: {
    width: '100%',
    gap: 10,
    alignItems: 'center',
  },
  primaryBtn: {
    width: '100%',
  },
  dismissBtn: {
    width: '100%',
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
