import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { fetchWithAuth } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';
import { MONO_FONT, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { NeuButton } from '@/components/neu';

type Question = {
  id: string;
  question_text: string;
  options: string[];
};

type QuizResult = {
  passed: boolean;
  score: number;
  total_questions: number;
  correct_answers: number;
  can_retry_after?: string;
};

export default function QuizScreen() {
  const insets = useSafeAreaInsets();
  const { polarity, palette, isDark } = useAppTheme();
  const params = useLocalSearchParams<{ specialization?: string }>();
  const specialization = params.specialization || 'gps_installation';
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<QuizResult | null>(null);

  const loadQuestions = useCallback(async () => {
    try {
      const res = await fetchWithAuth(`/verification/quiz/${specialization}`);
      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        Alert.alert('Aviso', errorData?.detail || 'No se pudo cargar el quiz');
        router.back();
        return;
      }
      const data = await res.json();
      setQuestions(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'Error de conexión');
    } finally {
      setLoading(false);
    }
  }, [specialization]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const handleSelectOption = (index: number) => {
    const q = questions[currentIndex];
    if (!q) return;
    setAnswers((prev) => ({
      ...prev,
      [q.id]: index,
    }));
  };

  const submitQuiz = async () => {
    try {
      setSubmitting(true);
      const payload = {
        answers: Object.entries(answers).map(([question_id, selected_option_index]) => ({
          question_id,
          selected_option_index,
        })),
      };

      const res = await fetchWithAuth(`/verification/quiz/${specialization}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        Alert.alert('Aviso', errorData?.detail || 'No se pudo enviar el quiz');
        return;
      }

      const data = await res.json();
      setResult(data);
    } catch (error) {
      console.error(error);
      Alert.alert('Error', 'No se pudo enviar el quiz');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      submitQuiz();
    }
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={isDark ? palette.text : palette.primary} />
      </View>
    );
  }

  if (result) {
    return (
      <View
        style={[
          styles.container,
          {
            backgroundColor: palette.bg,
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: Math.max(insets.bottom, 24),
          },
        ]}
      >
        <ScrollView
          contentContainerStyle={styles.resultContainer}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.resultCard,
              {
                backgroundColor: palette.bgFlat,
                borderColor: palette.borderNeutral,
                borderLeftColor: result.passed ? palette.primary : palette.red,
              },
            ]}
          >
            <View
              style={[
                styles.resultIconTile,
                {
                  backgroundColor: result.passed ? palette.primary : palette.red,
                  borderColor: palette.text,
                },
              ]}
            >
              <Ionicons
                name={result.passed ? 'checkmark' : 'close'}
                size={34}
                color={palette.onPrimary}
              />
            </View>
            <Text style={[styles.resultTitle, { color: palette.text }]}>
              {result.passed ? 'Quiz Aprobado' : 'Quiz Reprobado'}
            </Text>
            <Text style={[styles.scoreText, { color: palette.text }]}>{result.score}%</Text>
            <Text style={[styles.resultDesc, { color: palette.textSecondary }]}>
              Respondiste correctamente {result.correct_answers} de {result.total_questions}{' '}
              preguntas.
            </Text>

            {!result.passed && result.can_retry_after ? (
              <View
                style={[
                  styles.retryBox,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.borderNeutral,
                    borderLeftColor: palette.red,
                  },
                ]}
              >
                <Text style={[styles.retryText, { color: palette.text }]}>
                  Podrás reintentarlo después de:{' '}
                  {new Date(result.can_retry_after).toLocaleDateString('es-CO')}
                </Text>
              </View>
            ) : null}

            <View style={styles.resultActions}>
              <NeuButton
                label="CONTINUAR →"
                tone={result.passed ? 'primary' : 'danger'}
                ledTone={result.passed ? 'violet' : 'red'}
                polarity={polarity}
                onPress={() => router.replace('/(auth)/verification')}
              />
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  const currentQuestion = questions[currentIndex];
  if (!currentQuestion) {
    return (
      <View style={[styles.center, { backgroundColor: palette.bg, padding: 24 }]}>
        <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
          No hay preguntas disponibles para esta especialización.
        </Text>
        <NeuButton
          label="VOLVER →"
          tone="surface"
          polarity={polarity}
          onPress={() => router.back()}
          style={{ marginTop: 16, width: '100%' }}
        />
      </View>
    );
  }

  const hasAnsweredCurrent = answers[currentQuestion.id] !== undefined;
  const progressRatio = ((currentIndex + 1) / questions.length) * 100;

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top, 16) + 8, borderBottomColor: palette.borderNeutral },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          Pregunta {currentIndex + 1} de {questions.length}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={[styles.progressBarBg, { backgroundColor: palette.sunken }]}>
        <View
          style={[
            styles.progressBarFill,
            {
              width: `${progressRatio}%`,
              backgroundColor: isDark ? palette.text : palette.primary,
            },
          ]}
        />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={[styles.questionText, { color: palette.text }]}>
          {currentQuestion.question_text}
        </Text>

        <View accessibilityRole="radiogroup" style={styles.optionsContainer}>
          {currentQuestion.options.map((option, idx) => {
            const isSelected = answers[currentQuestion.id] === idx;
            const activeIndicatorColor = isDark ? palette.text : palette.primary;
            return (
              <Pressable
                key={idx}
                accessibilityRole="radio"
                accessibilityState={{ checked: isSelected }}
                accessibilityLabel={option}
                style={[
                  styles.optionBtn,
                  {
                    backgroundColor: isSelected ? palette.surface : palette.bgFlat,
                    borderColor: palette.borderNeutral,
                    borderLeftColor: isSelected ? palette.primary : palette.borderNeutral,
                    borderLeftWidth: isSelected ? 3 : 1,
                  },
                ]}
                onPress={() => handleSelectOption(idx)}
              >
                <View
                  style={[
                    styles.radioOuter,
                    { borderColor: isSelected ? activeIndicatorColor : palette.borderNeutral },
                  ]}
                >
                  {isSelected ? (
                    <View style={[styles.radioInner, { backgroundColor: activeIndicatorColor }]} />
                  ) : null}
                </View>
                <Text
                  style={[
                    styles.optionText,
                    {
                      color: palette.text,
                      fontWeight: isSelected ? '700' : '400',
                    },
                  ]}
                >
                  {option}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            borderTopColor: palette.borderNeutral,
            paddingBottom: Math.max(insets.bottom, 16) + 8,
            backgroundColor: palette.bg,
          },
        ]}
      >
        <NeuButton
          label={currentIndex === questions.length - 1 ? 'FINALIZAR QUIZ →' : 'SIGUIENTE →'}
          tone="primary"
          ledTone="violet"
          polarity={polarity}
          loading={submitting}
          disabled={!hasAnsweredCurrent || submitting}
          onPress={handleNext}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 15, textAlign: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: { width: 44 },
  headerTitle: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    ...TABULAR_NUMS,
  },
  progressBarBg: {
    height: 4,
    width: '100%',
  },
  progressBarFill: {
    height: '100%',
  },
  scroll: {
    padding: 20,
    paddingBottom: 32,
  },
  questionText: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 28,
    marginBottom: 24,
  },
  optionsContainer: { gap: 12 },
  optionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    padding: 16,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    marginRight: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 14,
    borderTopWidth: 1,
  },
  resultContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  resultIconTile: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultCard: {
    alignItems: 'center',
    padding: 24,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.none,
  },
  resultTitle: {
    fontSize: 24,
    fontWeight: '800',
    marginTop: 18,
    marginBottom: 8,
  },
  scoreText: {
    fontFamily: MONO_FONT,
    fontSize: 52,
    fontWeight: '800',
    marginVertical: 12,
    ...TABULAR_NUMS,
  },
  resultDesc: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 20,
    ...TABULAR_NUMS,
  },
  retryBox: {
    width: '100%',
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
    padding: 12,
    marginBottom: 20,
  },
  retryText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    textAlign: 'center',
  },
  resultActions: {
    width: '100%',
  },
});
