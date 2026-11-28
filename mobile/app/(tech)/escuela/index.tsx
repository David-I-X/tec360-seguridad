import React, { useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { OrvaLogo } from '@/components/brand/orva-logo';
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
  type ThemePalette,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import {
  NeuButton,
  NeuIcon,
  NeuFlatReadout,
  StatusLed,
  type LedTone,
} from '@/components/neu';
import {
  getCoursesList,
  getMyCoursesList,
  type CourseListItem,
  type MyCourseEnrollment,
  API_URL,
} from '@/lib/api';

type IconName = keyof typeof Ionicons.glyphMap;

interface EnrolledCourseItem extends MyCourseEnrollment {
  course?: Pick<CourseListItem, 'title' | 'slug' | 'lessons_count'> | null;
}

const CATEGORIES: { id: string; label: string; icon: IconName; led: LedTone }[] = [
  { id: 'all', label: 'Todos', icon: 'layers-outline', led: 'violet' },
  { id: 'basicos', label: 'Fundamentos', icon: 'shield-checkmark-outline', led: 'violet' },
  { id: 'gps_alarmas', label: 'GPS y Alarmas', icon: 'radio-outline', led: 'violet' },
  { id: 'dashcam', label: 'Dashcams HD', icon: 'videocam-outline', led: 'neutral' },
  { id: 'mecanica_basica', label: 'Mecánica y Redes', icon: 'hardware-chip-outline', led: 'amber' },
  { id: 'proveedor', label: 'Proveedores', icon: 'cube-outline', led: 'amber' },
];

const DIFFICULTY_MAP: Record<string, { label: string; led: LedTone }> = {
  beginner: { label: 'Principiante', led: 'violet' },
  intermediate: { label: 'Intermedio', led: 'amber' },
  advanced: { label: 'Avanzado', led: 'red' },
};

export default function EscuelaCatalogScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);

  const [courses, setCourses] = useState<CourseListItem[]>([]);
  const [myCourses, setMyCourses] = useState<EnrolledCourseItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [onlyRequired, setOnlyRequired] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const staticUrl = API_URL.replace(/\/api\/?$/, '');

  const loadData = useCallback(async () => {
    setLoadError(false);
    try {
      const [allRes, myRes] = await Promise.all([
        getCoursesList(),
        getMyCoursesList().catch((): EnrolledCourseItem[] => []),
      ]);
      setCourses(allRes || []);
      setMyCourses((myRes as EnrolledCourseItem[]) || []);
    } catch (err: unknown) {
      console.error('Error cargando cursos de Escuela ORVA:', err);
      setLoadError(true);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;
      if (onlyRequired && !c.is_required_for_technicians) return false;
      return true;
    });
  }, [courses, selectedCategory, onlyRequired]);

  const activeEnrolled = useMemo(() => {
    return (
      myCourses.find((item) => !item.quiz_passed && (item.progress_pct || 0) > 0) ||
      myCourses[0]
    );
  }, [myCourses]);

  const handleSelectCategory = (catId: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSelectedCategory(catId);
  };

  const getThumbnailUri = (url?: string | null) => {
    if (!url) return null;
    if (url.startsWith('http')) return url;
    return `${staticUrl}${url}`;
  };

  const activeSlug = activeEnrolled?.course?.slug ?? activeEnrolled?.slug ?? '';
  const activeTitle = activeEnrolled?.course?.title ?? activeEnrolled?.title ?? 'Curso actual';
  const activeLessonsCount =
    activeEnrolled?.course?.lessons_count ?? activeEnrolled?.lessons_count ?? 0;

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

        <View style={styles.headerTitleWrap}>
          <OrvaLogo size="sm" badgeLabel="ESCUELA" />
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            Campus Técnico y Certificaciones
          </Text>
        </View>

        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            setOnlyRequired(!onlyRequired);
          }}
          style={({ pressed }) => [
            styles.filterRequiredBtn,
            onlyRequired ? insetSurface : raisedSmSurface,
            pressed && insetSurface,
          ]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Filtrar cursos obligatorios"
          accessibilityState={{ selected: onlyRequired }}
        >
          <StatusLed tone={onlyRequired ? 'amber' : 'neutral'} />
          <Ionicons
            name={onlyRequired ? 'star' : 'star-outline'}
            size={16}
            color={palette.text}
          />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.contentContainer,
          { paddingBottom: DOCK_CLEARANCE + insets.bottom },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadData();
            }}
            tintColor={accentFg}
            colors={[accentFg]}
          />
        }
      >
        {/* Active In-Progress Hero Banner */}
        {activeEnrolled && activeSlug ? (
          <NeuFlatReadout style={styles.activeCourseCard}>
            <View style={styles.activeCardHeader}>
              <View style={styles.activeTag}>
                <StatusLed tone="violet" />
                <Text style={styles.activeTagText}>EN CURSO</Text>
              </View>
              <Text style={styles.activeProgressPercent}>
                {Math.round(activeEnrolled.progress_pct || 0)}%
              </Text>
            </View>

            <Text style={styles.activeCourseTitle} numberOfLines={2}>
              {activeTitle}
            </Text>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.max(5, Math.min(100, activeEnrolled.progress_pct || 0))}%`,
                  },
                ]}
              />
            </View>

            <View style={styles.activeFooter}>
              <Text style={styles.activeFooterLessons}>
                {activeEnrolled.completed_lessons || 0} de {activeLessonsCount} lecciones
              </Text>
              <Pressable
                style={({ pressed }) => [
                  styles.continueBtn,
                  raisedSmSurface,
                  pressed && insetSurface,
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                  router.push(`/(tech)/escuela/${activeSlug}` as unknown as Href);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Continuar curso ${activeTitle}`}
              >
                <StatusLed tone="violet" />
                <Text style={styles.continueBtnText}>Continuar</Text>
                <Ionicons name="arrow-forward" size={14} color={palette.text} />
              </Pressable>
            </View>
          </NeuFlatReadout>
        ) : null}

        {/* Motivational Stats Row */}
        <View style={styles.statsRow}>
          <NeuFlatReadout style={styles.statBox}>
            <Ionicons name="ribbon-outline" size={20} color={accentFg} />
            <Text style={styles.statNum}>{myCourses.filter((c) => c.quiz_passed).length}</Text>
            <Text style={styles.statLabel}>Aprobados</Text>
          </NeuFlatReadout>
          <NeuFlatReadout style={styles.statBox}>
            <Ionicons name="book-outline" size={20} color={palette.text} />
            <Text style={styles.statNum}>{courses.length}</Text>
            <Text style={styles.statLabel}>Disponibles</Text>
          </NeuFlatReadout>
          <NeuFlatReadout style={styles.statBox}>
            <Ionicons name="trophy-outline" size={20} color={accentFg} />
            <Text style={styles.statNum}>100%</Text>
            <Text style={styles.statLabel}>Rigor Técnico</Text>
          </NeuFlatReadout>
        </View>

        {/* Category Horizontal Filter Pills */}
        <View style={styles.categorySection}>
          <Text style={styles.sectionHeaderTitle}>Especialidades</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoryScroll}
            accessibilityRole="radiogroup"
            accessibilityLabel="Filtrar cursos por especialidad"
          >
            {CATEGORIES.map((cat) => {
              const isSelected = selectedCategory === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => handleSelectCategory(cat.id)}
                  style={({ pressed }) => [
                    styles.categoryChip,
                    isSelected ? insetSurface : raisedSmSurface,
                    pressed && insetSurface,
                  ]}
                  accessibilityRole="radio"
                  accessibilityLabel={cat.label}
                  accessibilityState={{ selected: isSelected }}
                >
                  <StatusLed tone={isSelected ? cat.led : 'neutral'} />
                  <Ionicons name={cat.icon} size={15} color={palette.text} />
                  <Text
                    style={[
                      styles.categoryChipLabel,
                      isSelected && styles.categoryChipLabelSelected,
                    ]}
                    numberOfLines={1}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* Course Catalog List */}
        <View style={styles.catalogSection}>
          <View style={styles.catalogHeaderRow}>
            <Text style={styles.sectionHeaderTitle}>Cursos Técnicos</Text>
            <Text style={styles.catalogCountText}>{filteredCourses.length} cursos</Text>
          </View>

          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={accentFg} />
              <Text style={styles.loadingText}>Cargando catálogo técnico...</Text>
            </View>
          ) : loadError && courses.length === 0 ? (
            <NeuFlatReadout style={styles.emptyContainer}>
              <StatusLed tone="red" />
              <Text style={styles.emptyTitle}>No se pudo cargar el catálogo</Text>
              <Text style={styles.emptySubtitle}>
                Verifica tu conexión e intenta nuevamente.
              </Text>
              <View style={styles.retryActionWrap}>
                <NeuButton label="Reintentar" icon="refresh-outline" onPress={loadData} />
              </View>
            </NeuFlatReadout>
          ) : filteredCourses.length === 0 ? (
            <NeuFlatReadout style={styles.emptyContainer}>
              <NeuIcon name="search-outline" size={56} color={palette.textMuted} inset />
              <Text style={styles.emptyTitle}>Sin cursos encontrados</Text>
              <Text style={styles.emptySubtitle}>
                No hay cursos disponibles para el filtro seleccionado.
              </Text>
            </NeuFlatReadout>
          ) : (
            filteredCourses.map((course) => {
              const diffConfig = DIFFICULTY_MAP[course.difficulty] || DIFFICULTY_MAP.beginner;
              const thumbUri = getThumbnailUri(course.thumbnail_url);

              return (
                <Pressable
                  key={course.id}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    router.push(`/(tech)/escuela/${course.slug}` as unknown as Href);
                  }}
                  style={({ pressed }) => [pressed && styles.cardPressed]}
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir curso ${course.title}`}
                >
                  <NeuFlatReadout style={styles.courseCard}>
                    {/* Thumbnail / Header Area */}
                    <View style={styles.courseThumbContainer}>
                      {thumbUri ? (
                        <Image source={{ uri: thumbUri }} style={styles.courseThumbImage} />
                      ) : (
                        <View style={styles.courseThumbFallback}>
                          <Ionicons name="hardware-chip-outline" size={36} color={palette.textMuted} />
                        </View>
                      )}

                      {/* Overlaid Badges */}
                      <View style={styles.badgeOverlay}>
                        <View style={styles.categoryPill}>
                          <Text style={styles.categoryPillText}>{course.category.toUpperCase()}</Text>
                        </View>
                        <View style={styles.diffPill}>
                          <StatusLed tone={diffConfig.led} polarity="dark" />
                          <Text style={styles.diffPillText}>{diffConfig.label}</Text>
                        </View>
                      </View>

                      {course.is_required_for_technicians ? (
                        <View style={styles.requiredBadge}>
                          <Ionicons name="star" size={11} color={palette.onAmber} />
                          <Text style={styles.requiredBadgeText}>Obligatorio ORVA</Text>
                        </View>
                      ) : null}
                    </View>

                    {/* Content Body */}
                    <View style={styles.courseCardBody}>
                      <Text style={styles.courseTitle} numberOfLines={2}>
                        {course.title}
                      </Text>

                      {course.description ? (
                        <Text style={styles.courseDesc} numberOfLines={2}>
                          {course.description}
                        </Text>
                      ) : null}

                      {/* Meta Info: Hours, Lessons, Points */}
                      <View style={styles.courseMetaRow}>
                        <View style={styles.metaItem}>
                          <Ionicons name="time-outline" size={13} color={palette.textMuted} />
                          <Text style={styles.metaText}>{course.estimated_hours}h</Text>
                        </View>
                        <View style={styles.metaDivider} />
                        <View style={styles.metaItem}>
                          <Ionicons name="book-outline" size={13} color={palette.textMuted} />
                          <Text style={styles.metaText}>{course.lessons_count} lecciones</Text>
                        </View>
                        <View style={styles.metaDivider} />
                        <View style={styles.metaItem}>
                          <Ionicons name="trophy-outline" size={13} color={accentFg} />
                          <Text style={styles.metaPointsText}>+{course.rank_points_reward} pts</Text>
                        </View>
                      </View>

                      {/* Bottom Action Row */}
                      <View style={styles.courseActionRow}>
                        {course.is_completed ? (
                          <View style={styles.completedBadge}>
                            <StatusLed tone="violet" />
                            <Text style={styles.completedText}>Aprobado con 100%</Text>
                          </View>
                        ) : course.is_enrolled ? (
                          <View style={styles.enrolledRow}>
                            <View style={styles.enrolledTrack}>
                              <View
                                style={[
                                  styles.enrolledFill,
                                  { width: `${Math.max(8, course.progress_pct || 0)}%` },
                                ]}
                              />
                            </View>
                            <Text style={styles.enrolledPctText}>
                              {Math.round(course.progress_pct || 0)}%
                            </Text>
                          </View>
                        ) : (
                          <Text style={styles.freeAccessText}>
                            {course.is_paid
                              ? `$${course.price.toLocaleString('es-CO')}`
                              : 'Acceso gratuito'}
                          </Text>
                        )}

                        <View style={styles.openBtn}>
                          <Text style={styles.openBtnText}>
                            {course.is_completed
                              ? 'Certificado'
                              : course.is_enrolled
                                ? 'Continuar'
                                : 'Ver temario'}
                          </Text>
                          <Ionicons name="chevron-forward" size={14} color={accentFg} />
                        </View>
                      </View>
                    </View>
                  </NeuFlatReadout>
                </Pressable>
              );
            })
          )}
        </View>
      </ScrollView>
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
    headerTitleWrap: {
      flex: 1,
      gap: 2,
    },
    headerSubtitle: {
      color: palette.textMuted,
      fontSize: 12,
    },
    filterRequiredBtn: {
      minWidth: 44,
      height: 44,
      paddingHorizontal: 10,
      borderRadius: RADIUS.control,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
    },
    contentContainer: {
      paddingHorizontal: 20,
    },

    /* Active In-Progress Course */
    activeCourseCard: {
      padding: 16,
      marginBottom: 20,
    },
    activeCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 8,
    },
    activeTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    activeTagText: {
      color: palette.text,
      fontFamily: MONO_FONT,
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 0.6,
    },
    activeProgressPercent: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 13,
      fontWeight: '800',
    },
    activeCourseTitle: {
      color: palette.text,
      fontSize: 16,
      fontWeight: '700',
      marginBottom: 12,
    },
    progressTrack: {
      height: 6,
      backgroundColor: palette.sunken,
      borderRadius: RADIUS.none,
      overflow: 'hidden',
      marginBottom: 12,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
    },
    progressFill: {
      height: '100%',
      backgroundColor: accentFg,
      borderRadius: RADIUS.none,
    },
    activeFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 10,
    },
    activeFooterLessons: {
      color: palette.textMuted,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      flex: 1,
    },
    continueBtn: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: RADIUS.control,
    },
    continueBtnText: {
      color: palette.text,
      fontSize: 13,
      fontWeight: '700',
    },

    /* Stats Row */
    statsRow: {
      flexDirection: 'row',
      gap: 10,
      marginBottom: 22,
    },
    statBox: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 12,
      gap: 3,
    },
    statNum: {
      color: palette.text,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 16,
      fontWeight: '800',
      marginTop: 2,
    },
    statLabel: {
      color: palette.textMuted,
      fontSize: 11,
      fontWeight: '600',
    },

    /* Category Scroll */
    categorySection: {
      marginBottom: 20,
    },
    sectionHeaderTitle: {
      color: palette.text,
      fontSize: 17,
      fontWeight: '800',
      letterSpacing: -0.3,
      marginBottom: 12,
    },
    categoryScroll: {
      gap: 8,
      paddingVertical: 4,
    },
    categoryChip: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderRadius: RADIUS.control,
    },
    categoryChipLabel: {
      color: palette.textSecondary,
      fontSize: 13,
      fontWeight: '600',
    },
    categoryChipLabelSelected: {
      color: palette.text,
      fontWeight: '800',
    },

    /* Catalog */
    catalogSection: {
      gap: 16,
    },
    catalogHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    catalogCountText: {
      color: palette.textMuted,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '700',
    },
    loadingContainer: {
      paddingVertical: 40,
      alignItems: 'center',
      gap: 10,
    },
    loadingText: {
      color: palette.textMuted,
      fontSize: 13,
    },
    emptyContainer: {
      padding: 30,
      alignItems: 'center',
      gap: 8,
    },
    emptyTitle: {
      color: palette.text,
      fontSize: 16,
      fontWeight: '700',
      marginTop: 8,
    },
    emptySubtitle: {
      color: palette.textMuted,
      fontSize: 13,
      textAlign: 'center',
    },
    retryActionWrap: {
      width: '100%',
      marginTop: 8,
    },

    /* Course Card */
    cardPressed: {
      opacity: 0.92,
    },
    courseCard: {
      overflow: 'hidden',
    },
    courseThumbContainer: {
      height: 120,
      width: '100%',
      backgroundColor: palette.sunken,
      position: 'relative',
      justifyContent: 'center',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: palette.borderNeutral,
    },
    courseThumbImage: {
      width: '100%',
      height: '100%',
      resizeMode: 'cover',
    },
    courseThumbFallback: {
      width: '100%',
      height: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: palette.sunken,
    },
    badgeOverlay: {
      position: 'absolute',
      top: 10,
      left: 10,
      right: 10,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    categoryPill: {
      backgroundColor: palette.obsidian,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADIUS.sharp,
    },
    categoryPillText: {
      color: palette.onPrimary,
      fontFamily: MONO_FONT,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.5,
    },
    diffPill: {
      backgroundColor: palette.obsidian,
      borderWidth: 1,
      borderColor: palette.borderNeutral,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.sharp,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    diffPillText: {
      color: palette.onPrimary,
      fontSize: 10,
      fontWeight: '700',
    },
    requiredBadge: {
      position: 'absolute',
      bottom: 8,
      left: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: palette.amber,
      borderWidth: 1,
      borderColor: isDark ? palette.borderNeutral : palette.obsidian,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADIUS.sharp,
    },
    requiredBadgeText: {
      color: palette.onAmber,
      fontSize: 10,
      fontWeight: '800',
    },

    courseCardBody: {
      padding: 16,
      gap: 10,
    },
    courseTitle: {
      color: palette.text,
      fontSize: 16,
      fontWeight: '800',
      lineHeight: 22,
    },
    courseDesc: {
      color: palette.textSecondary,
      fontSize: 12,
      lineHeight: 17,
    },
    courseMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 4,
    },
    metaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    metaText: {
      color: palette.textMuted,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
    },
    metaPointsText: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '700',
    },
    metaDivider: {
      width: 3,
      height: 3,
      borderRadius: RADIUS.none,
      backgroundColor: palette.borderNeutral,
    },
    courseActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: palette.borderNeutral,
    },
    completedBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    completedText: {
      color: palette.text,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '700',
    },
    enrolledRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      flex: 1,
      marginRight: 12,
    },
    enrolledTrack: {
      flex: 1,
      height: 5,
      backgroundColor: palette.sunken,
      borderRadius: RADIUS.none,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: palette.borderNeutral,
    },
    enrolledFill: {
      height: '100%',
      backgroundColor: accentFg,
      borderRadius: RADIUS.none,
    },
    enrolledPctText: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 12,
      fontWeight: '700',
    },
    freeAccessText: {
      color: accentFg,
      fontFamily: MONO_FONT,
      ...TABULAR_NUMS,
      fontSize: 13,
      fontWeight: '700',
    },
    openBtn: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    openBtnText: {
      color: accentFg,
      fontSize: 13,
      fontWeight: '700',
    },
  });
}
