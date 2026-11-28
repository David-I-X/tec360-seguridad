import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { safeOpenHttpsBrowser } from '@/lib/safe-url';
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
  type ThemePalette,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { NeuFlatReadout, NeuButton, StatusLed } from '@/components/neu';
import {
  getLessonDetailBySlug,
  completeLesson,
  type LessonDetail,
} from '@/lib/api';

type LessonStyles = ReturnType<typeof createStyles>;

/** Renders technical markdown content formatted natively for mobile */
function NativeTechnicalGuide({
  content,
  styles,
  palette,
}: {
  content?: string | null;
  styles: LessonStyles;
  palette: ThemePalette;
}) {
  if (!content) {
    return (
      <NeuFlatReadout style={styles.emptyGuide}>
        <Ionicons name="document-text-outline" size={32} color={palette.textMuted} />
        <Text style={styles.emptyGuideText}>
          Esta lección se enfoca principalmente en la demostración en video instructivo.
        </Text>
      </NeuFlatReadout>
    );
  }

  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let currentList: { type: 'bullet' | 'number'; items: string[] } | null = null;

  const flushList = (key: string) => {
    if (!currentList) return;
    if (currentList.type === 'bullet') {
      elements.push(
        <View key={key} style={styles.listContainer}>
          {currentList.items.map((item, idx) => {
            const hasColon = item.includes(':');
            const parts = hasColon ? item.split(':') : [item];
            const titlePart = parts[0].replace(/\*\*/g, '').trim();
            const bodyPart = parts.slice(1).join(':').trim();
            const isAlert =
              titlePart.toLowerCase().includes('prohibid') ||
              titlePart.toLowerCase().includes('peligro') ||
              titlePart.toLowerCase().includes('advertencia');

            return (
              <View
                key={idx}
                style={[styles.bulletItem, isAlert && styles.alertBulletItem]}
              >
                <View style={styles.bulletIconCol}>
                  {isAlert ? (
                    <Ionicons name="warning" size={16} color={palette.red} />
                  ) : (
                    <View style={styles.bulletDot} />
                  )}
                </View>
                <View style={styles.flexOne}>
                  {hasColon ? (
                    <Text style={styles.bulletText}>
                      <Text style={[styles.bulletTitleBold, isAlert && styles.alertTitle]}>
                        {titlePart}:{' '}
                      </Text>
                      {bodyPart}
                    </Text>
                  ) : (
                    <Text style={styles.bulletText}>{item.replace(/\*\*/g, '')}</Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      );
    } else {
      elements.push(
        <View key={key} style={styles.listContainer}>
          {currentList.items.map((item, idx) => {
            const hasColon = item.includes(':');
            const parts = hasColon ? item.split(':') : [item];
            const titlePart = parts[0].replace(/\*\*/g, '').trim();
            const bodyPart = parts.slice(1).join(':').trim();

            return (
              <View key={idx} style={styles.numberItem}>
                <View style={styles.numberBadge}>
                  <Text style={styles.numberBadgeText}>{idx + 1}</Text>
                </View>
                <View style={styles.stepContent}>
                  {hasColon ? (
                    <>
                      <Text style={styles.stepTitleBold}>{titlePart}</Text>
                      <Text style={styles.stepBodyText}>{bodyPart}</Text>
                    </>
                  ) : (
                    <Text style={styles.stepBodyText}>{item.replace(/\*\*/g, '')}</Text>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      );
    }
    currentList = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) {
      if (currentList) flushList(`list-${i}`);
      continue;
    }

    if (raw.startsWith('### ') || raw.startsWith('## ')) {
      if (currentList) flushList(`list-before-h-${i}`);
      const heading = raw.replace(/^#{2,3}\s+/, '');
      elements.push(
        <View key={`h-${i}`} style={styles.sectionHeadingWrap}>
          <StatusLed tone="violet" />
          <Text style={styles.sectionHeadingText}>{heading}</Text>
        </View>
      );
    } else if (raw.startsWith('#### ')) {
      if (currentList) flushList(`list-before-h4-${i}`);
      elements.push(
        <Text key={`h4-${i}`} style={styles.subHeadingText}>
          {raw.replace('#### ', '')}
        </Text>
      );
    } else if (raw.startsWith('- ') || raw.startsWith('* ')) {
      if (!currentList || currentList.type !== 'bullet') {
        if (currentList) flushList(`flush-before-bullet-${i}`);
        currentList = { type: 'bullet', items: [] };
      }
      currentList.items.push(raw.replace(/^[-*]\s+/, ''));
    } else if (/^\d+\.\s+/.test(raw)) {
      if (!currentList || currentList.type !== 'number') {
        if (currentList) flushList(`flush-before-num-${i}`);
        currentList = { type: 'number', items: [] };
      }
      currentList.items.push(raw.replace(/^\d+\.\s+/, ''));
    } else {
      if (currentList) flushList(`list-before-p-${i}`);
      elements.push(
        <Text key={`p-${i}`} style={styles.paragraphText}>
          {raw.replace(/\*\*/g, '')}
        </Text>
      );
    }
  }

  if (currentList) flushList('final-list');

  return <View style={styles.guideWrapper}>{elements}</View>;
}

export default function LessonViewerScreen() {
  const { slug, lessonSlug } = useLocalSearchParams<{ slug: string; lessonSlug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const [lesson, setLesson] = useState<LessonDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isCompleting, setIsCompleting] = useState(false);

  const loadLesson = useCallback(async () => {
    if (!slug || !lessonSlug) return;
    try {
      setIsLoading(true);
      const res = await getLessonDetailBySlug(slug, lessonSlug);
      setLesson(res);
    } catch (err: unknown) {
      console.error('Error cargando lección:', err);
      Alert.alert('Error', 'No se pudo cargar el contenido de la lección.');
    } finally {
      setIsLoading(false);
    }
  }, [slug, lessonSlug]);

  useEffect(() => {
    loadLesson();
  }, [loadLesson]);

  const handleOpenVideo = async () => {
    if (!lesson?.video_url) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      await safeOpenHttpsBrowser(lesson.video_url, {
        toolbarColor: palette.surface,
        controlsColor: accentFg,
        showTitle: true,
      });
    } catch (err: unknown) {
      console.error('Error al abrir video:', err);
    }
  };

  const handleCompleteAndNext = async () => {
    if (!slug || !lesson) return;
    setIsCompleting(true);
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const result = await completeLesson(slug, lesson.id);

      if (lesson.next_lesson_slug) {
        router.replace(
          `/(tech)/escuela/${slug}/leccion/${lesson.next_lesson_slug}` as unknown as Href
        );
      } else if (result.can_take_quiz) {
        Alert.alert(
          'Lecciones completadas',
          'Has finalizado todo el temario técnico. Ahora puedes presentar la evaluación oficial para certificar.',
          [
            {
              text: 'Iniciar Evaluación',
              onPress: () => router.replace(`/(tech)/escuela/${slug}/quiz` as unknown as Href),
            },
            {
              text: 'Ver Curso',
              onPress: () => router.replace(`/(tech)/escuela/${slug}` as unknown as Href),
              style: 'cancel',
            },
          ]
        );
      } else {
        router.replace(`/(tech)/escuela/${slug}` as unknown as Href);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo registrar la lección como completada';
      Alert.alert('Aviso', msg);
    } finally {
      setIsCompleting(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={accentFg} />
        <Text style={styles.loadingText}>Cargando lección técnica...</Text>
      </View>
    );
  }

  if (!lesson) {
    return (
      <View style={[styles.centered, styles.errorContainer, { paddingTop: insets.top }]}>
        <NeuFlatReadout style={styles.errorCard}>
          <StatusLed tone="red" />
          <Text style={styles.errorTitle}>No se pudo cargar la lección</Text>
          <Text style={styles.loadingText}>
            Verifica tu conexión e intenta nuevamente.
          </Text>
          <View style={styles.errorActions}>
            <NeuButton label="Reintentar" icon="refresh-outline" onPress={loadLesson} />
            <NeuButton label="Volver" icon="arrow-back" tone="surface" onPress={() => router.back()} />
          </View>
        </NeuFlatReadout>
      </View>
    );
  }

  const durationMin = Math.round(lesson.video_duration_seconds / 60) || 8;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backButton, raisedSmSurface, pressed && insetSurface]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <View style={styles.flexOne}>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            Lección #{lesson.sort_order}
          </Text>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {lesson.title}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: DOCK_CLEARANCE + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Video Card Player Prompt */}
        {lesson.video_url ? (
          <Pressable
            onPress={handleOpenVideo}
            style={({ pressed }) => [pressed && styles.cardPressed]}
            accessibilityRole="button"
            accessibilityLabel={`Abrir video instructivo oficial, ${durationMin} minutos HD`}
          >
            <NeuFlatReadout style={styles.videoCard}>
              <View style={styles.videoThumbnailBackdrop}>
                <View style={[styles.videoPlayCircle, raisedSmSurface]}>
                  <Ionicons name="play" size={24} color={accentFg} style={styles.playIconOffset} />
                </View>
                <View style={styles.videoDurationPill}>
                  <Ionicons name="time-outline" size={12} color={palette.onPrimary} />
                  <Text style={styles.videoDurationText}>{durationMin} min HD</Text>
                </View>
              </View>
              <View style={styles.videoCardFooter}>
                <View style={styles.flexOne}>
                  <Text style={styles.videoCardTitle}>Video Instructivo Oficial</Text>
                  <Text style={styles.videoCardSubtitle}>
                    Demostración práctica en banco de pruebas y vehículo real
                  </Text>
                </View>
                <Ionicons name="open-outline" size={18} color={accentFg} />
              </View>
            </NeuFlatReadout>
          </Pressable>
        ) : null}

        {/* Technical Guide Content */}
        <NeuFlatReadout style={styles.guideCard}>
          <View style={styles.guideCardHeader}>
            <StatusLed tone="violet" />
            <Ionicons name="book-outline" size={18} color={accentFg} />
            <Text style={styles.guideCardHeaderTitle}>Guía Técnica y Protocolo</Text>
          </View>
          <NativeTechnicalGuide
            content={lesson.content_markdown}
            styles={styles}
            palette={palette}
          />
        </NeuFlatReadout>
      </ScrollView>

      {/* Fixed Bottom Action Dock */}
      <View style={[styles.bottomDock, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.dockButtonRow}>
          {lesson.prev_lesson_slug ? (
            <Pressable
              style={({ pressed }) => [styles.prevBtn, raisedSmSurface, pressed && insetSurface]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                router.replace(
                  `/(tech)/escuela/${slug}/leccion/${lesson.prev_lesson_slug}` as unknown as Href
                );
              }}
              accessibilityRole="button"
              accessibilityLabel="Lección anterior"
            >
              <Ionicons name="arrow-back" size={18} color={palette.text} />
            </Pressable>
          ) : null}

          <View style={styles.flexOne}>
            <NeuButton
              label={
                isCompleting
                  ? 'Guardando...'
                  : lesson.next_lesson_slug
                    ? 'Completar y Siguiente'
                    : 'Completar y Finalizar'
              }
              icon="checkmark-circle-outline"
              loading={isCompleting}
              onPress={handleCompleteAndNext}
            />
          </View>
        </View>
      </View>
    </View>
  );
}

function createStyles(palette: ThemePalette, isDark: boolean) {
  const accentFg = isDark ? palette.text : palette.primary;
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: palette.bg,
    },
    centered: {
      flex: 1,
      backgroundColor: palette.bg,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
    },
    loadingText: {
      color: palette.textMuted,
      fontSize: 14,
      textAlign: 'center',
    },
    errorContainer: {
      paddingHorizontal: 20,
    },
    errorCard: {
      width: '100%',
      padding: 20,
      gap: 12,
      alignItems: 'center',
    },
    errorTitle: {
      color: palette.text,
      fontSize: 17,
      fontWeight: '800',
      textAlign: 'center',
    },
    errorActions: {
      width: '100%',
      gap: 10,
      marginTop: 6,
    },
    flexOne: {
      flex: 1,
    },
    cardPressed: {
      opacity: 0.92,
    },
    playIconOffset: {
      marginLeft: 3,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 14,
      gap: 12,
    },
    backButton: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.round,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerSubtitle: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
      letterSpacing: 0.5,
    },
    headerTitle: {
      color: palette.text,
      fontSize: 16,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    content: {
      paddingHorizontal: 20,
      gap: 18,
    },

    /* Video Card */
    videoCard: {
      overflow: 'hidden',
    },
    videoThumbnailBackdrop: {
      height: 160,
      backgroundColor: palette.sunken,
      borderBottomWidth: 1,
      borderBottomColor: palette.borderNeutral,
      alignItems: 'center',
      justifyContent: 'center',
      position: 'relative',
    },
    videoPlayCircle: {
      width: 56,
      height: 56,
      borderRadius: RADIUS.round,
      alignItems: 'center',
      justifyContent: 'center',
    },
    videoDurationPill: {
      position: 'absolute',
      bottom: 10,
      right: 12,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: palette.obsidian,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADIUS.sharp,
    },
    videoDurationText: {
      color: palette.onPrimary,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 11,
      fontWeight: '700',
    },
    videoCardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      gap: 10,
    },
    videoCardTitle: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '700',
    },
    videoCardSubtitle: {
      color: palette.textMuted,
      fontSize: 12,
      marginTop: 2,
    },

    /* Technical Guide Card */
    guideCard: {
      padding: 18,
      gap: 14,
    },
    guideCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: palette.borderNeutral,
    },
    guideCardHeaderTitle: {
      color: palette.text,
      fontSize: 15,
      fontWeight: '800',
    },
    guideWrapper: {
      gap: 12,
    },
    emptyGuide: {
      padding: 24,
      alignItems: 'center',
      gap: 8,
    },
    emptyGuideText: {
      color: palette.textMuted,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 18,
    },

    /* Formatted Typography Elements */
    sectionHeadingWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 10,
      marginBottom: 4,
    },
    sectionHeadingText: {
      color: palette.text,
      fontSize: 16,
      fontWeight: '800',
      flex: 1,
    },
    subHeadingText: {
      color: accentFg,
      fontSize: 14,
      fontWeight: '700',
      marginTop: 6,
    },
    paragraphText: {
      color: palette.textSecondary,
      fontSize: 13,
      lineHeight: 20,
    },
    listContainer: {
      gap: 10,
      marginVertical: 4,
    },
    bulletItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: palette.sunken,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      padding: 12,
      borderRadius: RADIUS.sm,
      gap: 10,
    },
    alertBulletItem: {
      backgroundColor: palette.redMuted,
      borderColor: palette.red,
    },
    bulletIconCol: {
      marginTop: 3,
    },
    bulletDot: {
      width: 6,
      height: 6,
      borderRadius: RADIUS.none,
      backgroundColor: accentFg,
    },
    bulletText: {
      color: palette.textSecondary,
      fontSize: 13,
      lineHeight: 18,
    },
    bulletTitleBold: {
      color: palette.text,
      fontWeight: '700',
    },
    alertTitle: {
      color: palette.text,
      fontWeight: '800',
    },
    numberItem: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: palette.sunken,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      padding: 12,
      borderRadius: RADIUS.sm,
      gap: 12,
    },
    numberBadge: {
      width: 24,
      height: 24,
      borderRadius: RADIUS.round,
      backgroundColor: palette.primaryMuted,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      alignItems: 'center',
      justifyContent: 'center',
    },
    numberBadgeText: {
      color: palette.text,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '800',
    },
    stepContent: {
      flex: 1,
      gap: 2,
    },
    stepTitleBold: {
      color: palette.text,
      fontSize: 13,
      fontWeight: '700',
    },
    stepBodyText: {
      color: palette.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },

    /* Bottom Dock */
    bottomDock: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      backgroundColor: palette.bg,
      borderTopWidth: 1,
      borderTopColor: palette.borderNeutral,
      paddingHorizontal: 20,
      paddingTop: 12,
    },
    dockButtonRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    prevBtn: {
      width: 48,
      height: 48,
      borderRadius: RADIUS.control,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
}
