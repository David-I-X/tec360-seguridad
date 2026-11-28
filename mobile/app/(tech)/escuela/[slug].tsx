import React, { useEffect, useMemo, useState, useCallback } from 'react';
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
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
  type ThemePalette,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { NeuFlatReadout, NeuWell, NeuButton, StatusLed } from '@/components/neu';
import {
  getCourseDetailBySlug,
  enrollInCourse,
  type CourseDetailResponse,
  type LessonSummary,
} from '@/lib/api';

export default function CourseDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const [course, setCourse] = useState<CourseDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEnrolling, setIsEnrolling] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!slug) return;
    try {
      setIsLoading(true);
      const res = await getCourseDetailBySlug(slug);
      setCourse(res);
    } catch (err: unknown) {
      console.error('Error cargando detalle del curso:', err);
      Alert.alert('Error', 'No se pudo cargar el curso seleccionado.');
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleEnroll = async () => {
    if (!slug) return;
    setIsEnrolling(true);
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      await enrollInCourse(slug);
      await loadDetail();
      if (course?.lessons && course.lessons.length > 0) {
        router.push(`/(tech)/escuela/${slug}/leccion/${course.lessons[0].slug}` as unknown as Href);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo completar la inscripción';
      Alert.alert('Inscripción', msg);
    } finally {
      setIsEnrolling(false);
    }
  };

  const handleOpenLesson = (lesson: LessonSummary) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    router.push(`/(tech)/escuela/${slug}/leccion/${lesson.slug}` as unknown as Href);
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={accentFg} />
        <Text style={styles.loadingText}>Cargando temario...</Text>
      </View>
    );
  }

  if (!course) {
    return (
      <View style={[styles.centered, styles.errorContainer, { paddingTop: insets.top }]}>
        <NeuFlatReadout style={styles.errorCard}>
          <StatusLed tone="red" />
          <Text style={styles.errorTitle}>No se pudo cargar el curso</Text>
          <Text style={styles.loadingText}>
            Verifica tu conexión e intenta nuevamente.
          </Text>
          <View style={styles.errorActions}>
            <NeuButton label="Reintentar" icon="refresh-outline" onPress={loadDetail} />
            <NeuButton label="Volver" icon="arrow-back" tone="surface" onPress={() => router.back()} />
          </View>
        </NeuFlatReadout>
      </View>
    );
  }

  const completedCount = course.lessons.filter((l) => l.is_completed).length;
  const totalLessons = course.lessons.length;
  const allCompleted = totalLessons > 0 && completedCount >= totalLessons;
  const firstIncompleteLesson = course.lessons.find((l) => !l.is_completed) || course.lessons[0];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.backButton,
            raisedSmSurface,
            pressed && insetSurface,
          ]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {course.title}
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: DOCK_CLEARANCE + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Course Info Card */}
        <NeuFlatReadout style={styles.heroCard}>
          <View style={styles.pillRow}>
            <View style={styles.categoryPill}>
              <Text style={styles.categoryPillText}>{course.category.toUpperCase()}</Text>
            </View>
            <View style={styles.pointsPill}>
              <StatusLed tone="amber" />
              <Text style={styles.pointsPillText}>+{course.rank_points_reward} pts rango</Text>
            </View>
            {course.is_required_for_technicians ? (
              <View style={styles.requiredPill}>
                <Ionicons name="star" size={12} color={palette.onAmber} />
                <Text style={styles.requiredPillText}>Obligatorio</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.courseTitle}>{course.title}</Text>

          {course.description ? (
            <Text style={styles.courseDescription}>{course.description}</Text>
          ) : null}

          {/* Instructor & Metadata */}
          <NeuWell style={styles.metaBox}>
            <View style={styles.metaRow}>
              <Ionicons name="person-circle-outline" size={16} color={accentFg} />
              <Text style={styles.metaLabel}>Instructor:</Text>
              <Text style={styles.metaValue}>{course.instructor_name || 'Equipo Técnico ORVA'}</Text>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={16} color={palette.textMuted} />
              <Text style={styles.metaLabel}>Duración:</Text>
              <Text style={styles.metaValue}>{course.estimated_hours} horas estimadas</Text>
            </View>
            {course.badge_name ? (
              <View style={styles.metaRow}>
                <Ionicons name="ribbon-outline" size={16} color={accentFg} />
                <Text style={styles.metaLabel}>Insignia:</Text>
                <Text style={[styles.metaValue, { color: accentFg }]}>{course.badge_name}</Text>
              </View>
            ) : null}
          </NeuWell>

          {/* Progress or Enrollment Status */}
          {course.is_enrolled ? (
            <NeuWell style={styles.progressCard}>
              <View style={styles.progressRow}>
                <Text style={styles.progressLabel}>Progreso técnico</Text>
                <Text style={styles.progressPctText}>{Math.round(course.progress_pct || 0)}%</Text>
              </View>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    { width: `${Math.max(5, Math.min(100, course.progress_pct || 0))}%` },
                  ]}
                />
              </View>
              <Text style={styles.progressSubtext}>
                {completedCount} de {totalLessons} lecciones completadas
              </Text>
            </NeuWell>
          ) : null}

          {/* Certification Passed Banner */}
          {course.quiz_passed && course.certificate_code ? (
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                router.push(
                  `/(tech)/escuela/certificado/${course.certificate_code}` as unknown as Href
                );
              }}
              style={({ pressed }) => [pressed && styles.cardPressed]}
              accessibilityRole="button"
              accessibilityLabel={`Ver certificado aprobado ${course.certificate_code}`}
            >
              <NeuFlatReadout style={styles.certificateBanner}>
                <StatusLed tone="violet" />
                <Ionicons name="shield-checkmark" size={22} color={accentFg} />
                <View style={styles.flexOne}>
                  <Text style={styles.certificateBannerTitle}>Certificado Aprobado</Text>
                  <Text style={styles.certificateBannerCode}>{course.certificate_code}</Text>
                </View>
                <View style={[styles.certificateBannerBtn, raisedSmSurface]}>
                  <Text style={styles.certificateBannerBtnText}>Ver Diploma</Text>
                  <Ionicons name="chevron-forward" size={14} color={palette.text} />
                </View>
              </NeuFlatReadout>
            </Pressable>
          ) : null}
        </NeuFlatReadout>

        {/* Syllabus Section */}
        <View style={styles.syllabusSection}>
          <View style={styles.syllabusHeaderRow}>
            <Text style={styles.syllabusTitle}>Temario de Lecciones</Text>
            <Text style={styles.syllabusCountText}>{totalLessons} módulos</Text>
          </View>

          {course.lessons.map((lesson, idx) => {
            const isCompleted = lesson.is_completed;
            const durationMin = Math.round(lesson.video_duration_seconds / 60) || 10;

            return (
              <Pressable
                key={lesson.id}
                onPress={() => handleOpenLesson(lesson)}
                style={({ pressed }) => [styles.lessonRowWrapper, pressed && styles.cardPressed]}
                accessibilityRole="button"
                accessibilityLabel={`Lección ${idx + 1}: ${lesson.title}, ${durationMin} minutos${isCompleted ? ', completada' : ''}`}
              >
                <NeuFlatReadout style={[styles.lessonCard, isCompleted && styles.lessonCardCompleted]}>
                  <StatusLed tone={isCompleted ? 'violet' : 'neutral'} />
                  {/* Status Box */}
                  <View style={[styles.statusIconBox, isCompleted && styles.statusIconBoxCompleted]}>
                    {isCompleted ? (
                      <Ionicons name="checkmark-sharp" size={18} color={accentFg} />
                    ) : (
                      <Text style={styles.lessonNumber}>{idx + 1}</Text>
                    )}
                  </View>

                  {/* Title & Duration */}
                  <View style={styles.lessonInfo}>
                    <Text
                      style={[styles.lessonTitle, isCompleted && styles.lessonTitleCompleted]}
                      numberOfLines={2}
                    >
                      {lesson.title}
                    </Text>
                    <View style={styles.lessonMetaRow}>
                      <Ionicons name="play-circle-outline" size={13} color={palette.textMuted} />
                      <Text style={styles.lessonMetaText}>{durationMin} min</Text>
                      {lesson.is_free_preview && !course.is_enrolled ? (
                        <View style={styles.previewTag}>
                          <Text style={styles.previewTagText}>Vista previa</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
                </NeuFlatReadout>
              </Pressable>
            );
          })}
        </View>

        {/* Evaluation Banner if all completed */}
        {course.is_enrolled && allCompleted && !course.quiz_passed ? (
          <NeuFlatReadout style={styles.quizCtaCard}>
            <StatusLed tone="amber" />
            <View style={styles.quizCtaIconWrap}>
              <Ionicons name="school" size={24} color={palette.onAmber} />
            </View>
            <View style={styles.quizCtaBody}>
              <Text style={styles.quizCtaTitle}>Evaluación de Certificación</Text>
              <Text style={styles.quizCtaDesc}>
                Has completado todas las lecciones. Responde el quiz con 100% para obtener tu diploma.
              </Text>
            </View>
          </NeuFlatReadout>
        ) : null}
      </ScrollView>

      {/* Fixed Bottom Action Bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {!course.is_enrolled ? (
          <NeuButton
            label={isEnrolling ? 'Inscribiendo...' : 'Inscribirme en el Curso'}
            icon="school-outline"
            loading={isEnrolling}
            onPress={handleEnroll}
          />
        ) : allCompleted && !course.quiz_passed ? (
          <NeuButton
            label="Iniciar Evaluación (100% de rigor)"
            icon="trophy"
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
              router.push(`/(tech)/escuela/${slug}/quiz` as unknown as Href);
            }}
          />
        ) : course.quiz_passed ? (
          <NeuButton
            label="Ver Certificado Oficial"
            icon="ribbon"
            tone="surface"
            onPress={() => {
              router.push(
                `/(tech)/escuela/certificado/${course.certificate_code}` as unknown as Href
              );
            }}
          />
        ) : (
          <NeuButton
            label={
              firstIncompleteLesson ? `Continuar: ${firstIncompleteLesson.title}` : 'Continuar Curso'
            }
            icon="play"
            onPress={() => {
              if (firstIncompleteLesson) handleOpenLesson(firstIncompleteLesson);
            }}
          />
        )}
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
    headerTitle: {
      flex: 1,
      color: palette.text,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    content: {
      paddingHorizontal: 20,
      gap: 20,
    },

    /* Hero Card */
    heroCard: {
      padding: 20,
      gap: 14,
    },
    pillRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    categoryPill: {
      backgroundColor: palette.sunken,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.sharp,
    },
    categoryPillText: {
      color: accentFg,
      fontFamily: MONO_FONT,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    pointsPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: palette.sunken,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADIUS.sharp,
    },
    pointsPillText: {
      color: palette.text,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 11,
      fontWeight: '700',
    },
    requiredPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: palette.amber,
      borderWidth: 1,
      borderColor: isDark ? palette.borderNeutral : palette.obsidian,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADIUS.sharp,
    },
    requiredPillText: {
      color: palette.onAmber,
      fontSize: 10,
      fontWeight: '800',
    },
    courseTitle: {
      color: palette.text,
      fontSize: 22,
      fontWeight: '800',
      lineHeight: 28,
    },
    courseDescription: {
      color: palette.textSecondary,
      fontSize: 14,
      lineHeight: 20,
    },
    metaBox: {
      padding: 12,
      borderRadius: RADIUS.md,
      gap: 8,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    metaLabel: {
      color: palette.textMuted,
      fontSize: 12,
    },
    metaValue: {
      color: palette.text,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '600',
      flexShrink: 1,
    },

    /* Progress in Hero */
    progressCard: {
      padding: 12,
      borderRadius: RADIUS.md,
      gap: 8,
    },
    progressRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
    },
    progressLabel: {
      color: palette.textSecondary,
      fontSize: 12,
      fontWeight: '600',
    },
    progressPctText: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 13,
      fontWeight: '800',
    },
    progressTrack: {
      height: 6,
      backgroundColor: palette.sunken,
      borderRadius: RADIUS.none,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: palette.borderNeutral,
    },
    progressFill: {
      height: '100%',
      backgroundColor: accentFg,
      borderRadius: RADIUS.none,
    },
    progressSubtext: {
      color: palette.textMuted,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 11,
    },

    /* Certificate Banner */
    certificateBanner: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      padding: 12,
    },
    certificateBannerTitle: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '800',
    },
    certificateBannerCode: {
      color: palette.textMuted,
      fontSize: 11,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      marginTop: 2,
    },
    certificateBannerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 8,
      borderRadius: RADIUS.control,
    },
    certificateBannerBtnText: {
      color: palette.text,
      fontSize: 11,
      fontWeight: '700',
    },

    /* Syllabus */
    syllabusSection: {
      gap: 12,
    },
    syllabusHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    syllabusTitle: {
      color: palette.text,
      fontSize: 18,
      fontWeight: '800',
      letterSpacing: -0.3,
    },
    syllabusCountText: {
      color: palette.textMuted,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '700',
    },
    lessonRowWrapper: {
      marginBottom: 4,
      minHeight: 44,
    },
    lessonCard: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      gap: 12,
    },
    lessonCardCompleted: {
      opacity: 0.94,
    },
    statusIconBox: {
      width: 36,
      height: 36,
      borderRadius: RADIUS.round,
      backgroundColor: palette.sunken,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      alignItems: 'center',
      justifyContent: 'center',
    },
    statusIconBoxCompleted: {
      backgroundColor: palette.primaryMuted,
      borderColor: palette.borderNeutral,
    },
    lessonNumber: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 13,
      fontWeight: '800',
    },
    lessonInfo: {
      flex: 1,
      gap: 4,
    },
    lessonTitle: {
      color: palette.text,
      fontSize: 14,
      fontWeight: '700',
      lineHeight: 19,
    },
    lessonTitleCompleted: {
      color: palette.textSecondary,
    },
    lessonMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    lessonMetaText: {
      color: palette.textMuted,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 11,
    },
    previewTag: {
      backgroundColor: palette.sunken,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      paddingHorizontal: 6,
      paddingVertical: 1,
      borderRadius: RADIUS.sharp,
    },
    previewTagText: {
      color: accentFg,
      fontSize: 10,
      fontWeight: '700',
    },

    /* Quiz CTA */
    quizCtaCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      padding: 16,
    },
    quizCtaIconWrap: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.round,
      backgroundColor: palette.amber,
      borderWidth: 1,
      borderColor: isDark ? palette.borderNeutral : palette.obsidian,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quizCtaBody: {
      flex: 1,
      gap: 4,
    },
    quizCtaTitle: {
      color: palette.text,
      fontSize: 15,
      fontWeight: '800',
    },
    quizCtaDesc: {
      color: palette.textSecondary,
      fontSize: 12,
      lineHeight: 16,
    },

    /* Bottom Bar */
    bottomBar: {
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
  });
}
