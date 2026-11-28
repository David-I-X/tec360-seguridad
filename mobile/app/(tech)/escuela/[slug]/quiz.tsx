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
  getCourseQuizQuestions,
  submitQuizAnswers,
  type QuizQuestionItem,
  type QuizEvaluationResult,
} from '@/lib/api';

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E'];

export default function CourseQuizScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<QuizEvaluationResult | null>(null);

  const loadQuiz = useCallback(async () => {
    if (!slug) return;
    setLoadError(false);
    try {
      setIsLoading(true);
      const res = await getCourseQuizQuestions(slug);
      setQuestions(res || []);
    } catch (err: unknown) {
      console.error('Error cargando quiz:', err);
      setLoadError(true);
      Alert.alert('Error', 'No se pudo cargar el cuestionario de certificación.');
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadQuiz();
  }, [loadQuiz]);

  const currentQuestion = questions[currentIndex];
  const selectedOption = currentQuestion ? answers[currentQuestion.id] : undefined;
  const isAnswered = selectedOption !== undefined;
  const isLastQuestion = currentIndex === questions.length - 1;
  const totalAnswered = Object.keys(answers).length;

  const handleSelectOption = (optIdx: number) => {
    if (!currentQuestion) return;
    Haptics.selectionAsync().catch(() => {});
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optIdx,
    }));
  };

  const handleNext = () => {
    if (!isAnswered) {
      Alert.alert('Selección requerida', 'Por favor selecciona una respuesta para continuar.');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (currentIndex < questions.length - 1) {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (currentIndex > 0) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleSubmit = async () => {
    if (!slug) return;
    if (totalAnswered < questions.length) {
      Alert.alert(
        'Incompleto',
        'Debes responder todas las preguntas antes de enviar la evaluación.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const payloadAnswers = Object.entries(answers).map(([qId, optIdx]) => ({
        question_id: qId,
        selected_option_index: optIdx,
      }));

      const res = await submitQuizAnswers(slug, payloadAnswers);
      setResult(res);

      if (res.passed) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo evaluar el cuestionario.';
      Alert.alert('Error', msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={accentFg} />
        <Text style={styles.loadingText}>Cargando evaluación de certificación...</Text>
      </View>
    );
  }

  // Result View (Passed or Failed)
  if (result) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <ScrollView
          contentContainerStyle={[
            styles.resultScroll,
            { paddingBottom: DOCK_CLEARANCE + insets.bottom },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <NeuFlatReadout
            style={[
              styles.resultCard,
              result.passed ? styles.resultCardPass : styles.resultCardFail,
            ]}
          >
            <View
              style={[
                styles.resultIconWrap,
                result.passed ? styles.resultIconPass : styles.resultIconFail,
              ]}
            >
              <Ionicons
                name={result.passed ? 'trophy' : 'alert-circle'}
                size={36}
                color={result.passed ? palette.onAmber : palette.text}
              />
            </View>

            <Text style={styles.resultTitle}>
              {result.passed ? 'Certificación Aprobada' : 'Evaluación no aprobada'}
            </Text>

            <Text style={styles.resultScoreText}>
              Puntaje: {result.score}% ({result.correct_answers} de {result.total_questions}{' '}
              correctas)
            </Text>

            <Text style={styles.resultMessage}>{result.message}</Text>

            {result.passed && result.certificate_code ? (
              <NeuWell style={styles.certCodeBox}>
                <Text style={styles.certCodeLabel}>CÓDIGO DE CERTIFICACIÓN OFICIAL</Text>
                <Text style={styles.certCodeValue}>{result.certificate_code}</Text>
                {result.rank_points_awarded > 0 ? (
                  <View style={styles.pointsAwardedRow}>
                    <StatusLed tone="amber" />
                    <Text style={styles.pointsAwardedText}>
                      +{result.rank_points_awarded} puntos sumados a tu rango
                    </Text>
                  </View>
                ) : null}
              </NeuWell>
            ) : null}

            <View style={styles.resultBtnCol}>
              {result.passed && result.certificate_code ? (
                <NeuButton
                  label="Ver Certificado Digital"
                  icon="shield-checkmark"
                  onPress={() => {
                    router.replace(
                      `/(tech)/escuela/certificado/${result.certificate_code}` as unknown as Href
                    );
                  }}
                />
              ) : (
                <>
                  <NeuButton
                    label="Reintentar Evaluación"
                    icon="refresh-outline"
                    onPress={() => {
                      setResult(null);
                      setAnswers({});
                      setCurrentIndex(0);
                    }}
                  />
                  <Pressable
                    style={({ pressed }) => [
                      styles.reviewLessonsBtn,
                      raisedSmSurface,
                      pressed && insetSurface,
                    ]}
                    onPress={() => router.replace(`/(tech)/escuela/${slug}` as unknown as Href)}
                    accessibilityRole="button"
                    accessibilityLabel="Repasar temario del curso"
                  >
                    <StatusLed tone="neutral" />
                    <Text style={styles.reviewLessonsText}>Repasar temario del curso</Text>
                  </Pressable>
                </>
              )}
            </View>
          </NeuFlatReadout>
        </ScrollView>
      </View>
    );
  }

  if (loadError) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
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
            <Text style={styles.headerSubtitle}>Evaluación de Certificación</Text>
            <Text style={styles.headerTitle}>Error de carga</Text>
          </View>
        </View>
        <View style={styles.emptyStateWrap}>
          <NeuFlatReadout style={styles.resultCard}>
            <StatusLed tone="red" />
            <Text style={styles.resultTitle}>No se pudo cargar el cuestionario</Text>
            <Text style={styles.resultMessage}>
              Verifica tu conexión e intenta nuevamente.
            </Text>
            <View style={styles.resultBtnCol}>
              <NeuButton label="Reintentar" icon="refresh-outline" onPress={loadQuiz} />
              <NeuButton
                label="Volver al Curso"
                icon="arrow-back"
                tone="surface"
                onPress={() => router.replace(`/(tech)/escuela/${slug}` as unknown as Href)}
              />
            </View>
          </NeuFlatReadout>
        </View>
      </View>
    );
  }

  if (questions.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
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
            <Text style={styles.headerSubtitle}>Evaluación de Certificación</Text>
            <Text style={styles.headerTitle}>Sin preguntas disponibles</Text>
          </View>
        </View>
        <View style={styles.emptyStateWrap}>
          <NeuFlatReadout style={styles.resultCard}>
            <StatusLed tone="amber" />
            <Text style={styles.resultTitle}>Cuestionario no disponible</Text>
            <Text style={styles.resultMessage}>
              Aún no hay preguntas configuradas para esta evaluación técnica.
            </Text>
            <View style={styles.resultBtnCol}>
              <NeuButton
                label="Volver al Curso"
                icon="arrow-back"
                tone="surface"
                onPress={() => router.replace(`/(tech)/escuela/${slug}` as unknown as Href)}
              />
            </View>
          </NeuFlatReadout>
        </View>
      </View>
    );
  }

  const progressPercent = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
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
          <Text style={styles.headerSubtitle}>Certificación Técnica</Text>
          <Text style={styles.headerTitle}>
            Pregunta {currentIndex + 1} de {questions.length}
          </Text>
        </View>
        <View style={styles.rigorBadge}>
          <Text style={styles.rigorBadgeText}>100% RIGOR</Text>
        </View>
      </View>

      {/* Stepper Progress Bar */}
      <View style={styles.stepperTrack}>
        <View style={[styles.stepperFill, { width: `${progressPercent}%` }]} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: DOCK_CLEARANCE + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Question Card */}
        <NeuFlatReadout style={styles.questionCard}>
          <Text style={styles.questionText}>{currentQuestion?.question_text}</Text>

          {/* Options List */}
          <View
            style={styles.optionsList}
            accessibilityRole="radiogroup"
            accessibilityLabel={currentQuestion?.question_text || 'Opciones de respuesta'}
          >
            {currentQuestion?.options.map((optionText, optIdx) => {
              const isSelected = selectedOption === optIdx;
              const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);

              return (
                <Pressable
                  key={optIdx}
                  onPress={() => handleSelectOption(optIdx)}
                  style={({ pressed }) => [
                    styles.optionRow,
                    isSelected ? insetSurface : raisedSmSurface,
                    pressed && insetSurface,
                    isSelected && styles.optionRowSelected,
                  ]}
                  accessibilityRole="radio"
                  accessibilityLabel={`Opción ${letter}: ${optionText}`}
                  accessibilityState={{ selected: isSelected }}
                >
                  <StatusLed tone={isSelected ? 'violet' : 'neutral'} />
                  <View
                    style={[
                      styles.optionLetterBox,
                      isSelected && styles.optionLetterBoxSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.optionLetterText,
                        isSelected && styles.optionLetterTextSelected,
                      ]}
                    >
                      {letter}
                    </Text>
                  </View>
                  <Text
                    style={[styles.optionText, isSelected && styles.optionTextSelected]}
                  >
                    {optionText}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </NeuFlatReadout>
      </ScrollView>

      {/* Bottom Navigation Controls */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.buttonRow}>
          {currentIndex > 0 ? (
            <Pressable
              style={({ pressed }) => [styles.prevBtn, raisedSmSurface, pressed && insetSurface]}
              onPress={handlePrev}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Pregunta anterior"
            >
              <Ionicons name="arrow-back" size={18} color={palette.text} />
            </Pressable>
          ) : null}

          <View style={styles.flexOne}>
            {isLastQuestion ? (
              <NeuButton
                label={isSubmitting ? 'Evaluando...' : 'Finalizar y Calificar'}
                icon="checkmark-done"
                loading={isSubmitting}
                disabled={!isAnswered}
                onPress={handleSubmit}
              />
            ) : (
              <NeuButton
                label="Siguiente Pregunta"
                icon="arrow-forward"
                disabled={!isAnswered}
                onPress={handleNext}
              />
            )}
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
    },
    flexOne: {
      flex: 1,
    },
    emptyStateWrap: {
      flex: 1,
      justifyContent: 'center',
      paddingHorizontal: 20,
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
      fontSize: 11,
      fontWeight: '700',
      textTransform: 'uppercase',
    },
    headerTitle: {
      color: palette.text,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 16,
      fontWeight: '800',
    },
    rigorBadge: {
      backgroundColor: palette.amber,
      borderWidth: 1,
      borderColor: isDark ? palette.borderNeutral : palette.obsidian,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADIUS.sharp,
    },
    rigorBadgeText: {
      color: palette.onAmber,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 10,
      fontWeight: '800',
    },
    stepperTrack: {
      height: 4,
      backgroundColor: palette.sunken,
      marginHorizontal: 20,
      borderRadius: RADIUS.none,
      overflow: 'hidden',
      marginBottom: 16,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
    },
    stepperFill: {
      height: '100%',
      backgroundColor: accentFg,
      borderRadius: RADIUS.none,
    },
    content: {
      paddingHorizontal: 20,
    },

    /* Question Card */
    questionCard: {
      padding: 20,
      gap: 20,
    },
    questionText: {
      color: palette.text,
      fontSize: 17,
      fontWeight: '800',
      lineHeight: 24,
    },
    optionsList: {
      gap: 12,
    },
    optionRow: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      padding: 14,
      borderRadius: RADIUS.md,
      gap: 12,
    },
    optionRowSelected: {
      borderColor: accentFg,
    },
    optionLetterBox: {
      width: 32,
      height: 32,
      borderRadius: RADIUS.round,
      backgroundColor: palette.sunken,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionLetterBoxSelected: {
      backgroundColor: palette.primaryMuted,
      borderColor: accentFg,
    },
    optionLetterText: {
      color: palette.textSecondary,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 13,
      fontWeight: '800',
    },
    optionLetterTextSelected: {
      color: palette.text,
    },
    optionText: {
      flex: 1,
      color: palette.textSecondary,
      fontSize: 14,
      lineHeight: 19,
      fontWeight: '500',
    },
    optionTextSelected: {
      color: palette.text,
      fontWeight: '700',
    },

    /* Bottom Controls */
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
    buttonRow: {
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

    /* Result Screen */
    resultScroll: {
      padding: 20,
      flexGrow: 1,
      justifyContent: 'center',
    },
    resultCard: {
      padding: 24,
      alignItems: 'center',
      gap: 16,
    },
    resultCardPass: {
      borderWidth: 1,
      borderColor: palette.borderNeutral,
    },
    resultCardFail: {
      borderWidth: 1,
      borderColor: palette.red,
    },
    resultIconWrap: {
      width: 72,
      height: 72,
      borderRadius: RADIUS.round,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resultIconPass: {
      backgroundColor: palette.amber,
      borderWidth: 1,
      borderColor: isDark ? palette.borderNeutral : palette.obsidian,
    },
    resultIconFail: {
      backgroundColor: palette.redMuted,
      borderWidth: 1,
      borderColor: palette.red,
    },
    resultTitle: {
      color: palette.text,
      fontSize: 22,
      fontWeight: '800',
      textAlign: 'center',
    },
    resultScoreText: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 15,
      fontWeight: '700',
      textAlign: 'center',
    },
    resultMessage: {
      color: palette.textSecondary,
      fontSize: 13,
      lineHeight: 19,
      textAlign: 'center',
    },
    certCodeBox: {
      width: '100%',
      padding: 16,
      borderRadius: RADIUS.md,
      alignItems: 'center',
      gap: 6,
    },
    certCodeLabel: {
      color: palette.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.8,
    },
    certCodeValue: {
      color: accentFg,
      fontSize: 16,
      fontWeight: '800',
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
    },
    pointsAwardedRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginTop: 4,
    },
    pointsAwardedText: {
      color: palette.text,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '700',
    },
    resultBtnCol: {
      width: '100%',
      gap: 10,
      marginTop: 8,
    },
    reviewLessonsBtn: {
      minHeight: 44,
      borderRadius: RADIUS.control,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    reviewLessonsText: {
      color: palette.text,
      fontSize: 13,
      fontWeight: '700',
    },
  });
}
