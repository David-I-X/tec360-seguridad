import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth-context';
import {
  acceptDispatchOffer,
  API_URL,
  type DemandHotspot,
  type DispatchOffer,
  fetchWithAuth,
  getDemandHotspots,
  getMyCoursesList,
  getMyDispatchOffers,
  hasSeenBasicCoursesModal,
  markSeenBasicCoursesModal,
  type MyCourseEnrollment,
  rejectDispatchOffer,
} from '@/lib/api';
import {
  COLORS,
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { NeuButton, NeuFlatReadout, NeuIcon, StatusLed } from '@/components/neu';
import { BasicCoursesModal } from '@/components/BasicCoursesModal';
import {
  getClientObservations,
  getMobileImageUrl,
  type ServiceLike,
} from '@/lib/service-utils';

type IconName = keyof typeof Ionicons.glyphMap;
type CategoryFilter = 'all' | 'installations' | 'mechanics';

interface TechDashboardService extends ServiceLike {
  id: string;
  title?: string;
  status: string;
  service_city?: string | null;
  service_address?: string | null;
  vehicle_photo_url?: string | null;
  estimated_price?: number | null;
  scheduled_date?: string | null;
  requested_date?: string | null;
  created_at?: string | null;
  service_metadata?: {
    service_category?: string | null;
    client_notes?: string | null;
    supplies_provider?: string | null;
    supplies_notes?: string | null;
  } | null;
}

interface TechDashboardCourse extends MyCourseEnrollment {
  course?: {
    slug?: string;
    title?: string;
    lessons_count?: number;
  } | null;
}

const SERVICE_TYPE_ICONS: Record<string, IconName> = {
  camera_installation: 'videocam',
  camera_maintenance: 'videocam',
  alarm_installation: 'notifications',
  alarm_maintenance: 'notifications',
  gps_installation: 'radio',
  gps_maintenance: 'radio',
  oil_change: 'water',
  tire_change: 'disc',
  battery_service: 'battery-charging',
  brake_service: 'hand-left',
  chain_kit_service: 'link',
  spark_bulbs_wipers: 'flash',
  vehicle_recovery: 'shield-half',
  other: 'construct',
};

const QUICK_MECH_TYPES = [
  'oil_change',
  'tire_change',
  'battery_service',
  'brake_service',
  'chain_kit_service',
  'spark_bulbs_wipers',
];

const ESCUELA_ROUTE = '/(tech)/escuela' as unknown as Href;
const INTRO_COURSE_ROUTE = '/(tech)/escuela/fundamentos-instalacion-seguridad' as unknown as Href;
const WALLET_ROUTE: Href = '/(tech)/wallet';

export default function TechDashboardScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ isNewTech?: string }>();
  const insets = useSafeAreaInsets();
  const { palette, polarity, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const amberFg = isDark ? palette.amber : accentFg;
  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';
  const raisedSurface = isDark ? NEU.raised : NEU.raisedLight;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const { user } = useAuth();
  const [isOnline, setIsOnline] = useState(true);
  const [availableServices, setAvailableServices] = useState<TechDashboardService[]>([]);
  const [myActiveService, setMyActiveService] = useState<TechDashboardService | null>(null);
  const [stats, setStats] = useState({ completed: 0, rating: 0 });
  const [earnings, setEarnings] = useState({ total: 0, pending: 0 });
  const [activeCourse, setActiveCourse] = useState<TechDashboardCourse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [showBasicCoursesModal, setShowBasicCoursesModal] = useState(false);
  const [coursesModalMode, setCoursesModalMode] = useState<'intro' | 'gate'>('intro');
  const [canOperateCourses, setCanOperateCourses] = useState<boolean>(true);

  // Estados de despacho inteligente en vivo
  const [dispatchOffers, setDispatchOffers] = useState<DispatchOffer[]>([]);
  const [demandHotspots, setDemandHotspots] = useState<DemandHotspot[]>([]);
  const [isDispatchProcessing, setIsDispatchProcessing] = useState(false);
  const [offerCountdowns, setOfferCountdowns] = useState<Record<string, number>>({});
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);

  // Countdown timer para ofertas prioritarias
  useEffect(() => {
    const initialTimers: Record<string, number> = {};
    dispatchOffers.forEach((o) => {
      const remaining =
        o.time_left_seconds !== undefined && o.time_left_seconds !== null
          ? Math.max(0, o.time_left_seconds)
          : 60;
      initialTimers[o.id] = remaining;
    });
    setOfferCountdowns(initialTimers);

    const interval = setInterval(() => {
      setOfferCountdowns((prev) => {
        const next: Record<string, number> = {};
        let changed = false;
        Object.keys(prev).forEach((id) => {
          const cur = prev[id];
          const n = cur > 0 ? cur - 1 : 0;
          next[id] = n;
          if (n !== cur) changed = true;
        });
        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [dispatchOffers]);

  const loadDispatch = useCallback(async () => {
    if (!isOnline) return;
    try {
      const [offersRes, spotsRes] = await Promise.all([
        getMyDispatchOffers().catch(() => ({ offers: [], total: 0 })),
        getDemandHotspots().catch(() => ({ hotspots: [], total: 0 })),
      ]);
      setDispatchOffers(offersRes.offers || []);
      setDemandHotspots(spotsRes.hotspots || []);
    } catch (e) {
      console.error('Error fetching dispatch on mobile:', e);
    }
  }, [isOnline]);

  useEffect(() => {
    loadDispatch();
    if (!isOnline) return;
    const interval = setInterval(() => {
      loadDispatch();
    }, 8000);
    return () => clearInterval(interval);
  }, [loadDispatch, isOnline]);

  const load = useCallback(async () => {
    try {
      const availRes = await fetchWithAuth('/services/available');
      if (availRes.ok) {
        const availData = (await availRes.json()) as
          | TechDashboardService[]
          | { services?: TechDashboardService[] };
        setAvailableServices(
          Array.isArray(availData) ? availData : availData.services || []
        );
      }

      const myRes = await fetchWithAuth('/services?page_size=20');
      if (myRes.ok) {
        const myData = (await myRes.json()) as {
          services?: TechDashboardService[];
          items?: TechDashboardService[];
        };
        const myServices = myData.services || myData.items || [];
        const active = myServices.find((s) =>
          ['assigned', 'en_route', 'arrived', 'in_progress'].includes(s.status)
        );
        setMyActiveService(active || null);

        const completed = myServices.filter((s) =>
          ['completed', 'confirmed'].includes(s.status)
        ).length;
        setStats({ completed, rating: user?.average_rating || 0 });
      }

      try {
        const earningsRes = await fetchWithAuth('/payments/my-summary');
        if (earningsRes.ok) {
          const earningsData = (await earningsRes.json()) as {
            total_collected?: number;
            pending_validation?: number;
          };
          setEarnings({
            total: earningsData.total_collected || 0,
            pending: earningsData.pending_validation || 0,
          });
        }
      } catch {
        // Silenciado si el módulo aún no registra cobros
      }

      try {
        const [courses, gateRes] = await Promise.all([
          getMyCoursesList().catch(() => [] as TechDashboardCourse[]),
          fetchWithAuth('/courses/onboarding-status').catch(() => null),
        ]);
        const typedCourses = (courses || []) as TechDashboardCourse[];
        const uncompleted = typedCourses.find((c) => !c.quiz_passed) || typedCourses[0];
        setActiveCourse(uncompleted || null);
        if (gateRes && gateRes.ok) {
          const gateData = (await gateRes.json()) as { can_operate?: boolean };
          setCanOperateCourses(Boolean(gateData.can_operate));
        }
      } catch {
        // Silenciado si no hay cursos cargados
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAcceptOffer = async (offerId: string) => {
    if (!canOperateCourses && user?.role !== 'reaction_team') {
      setCoursesModalMode('gate');
      setShowBasicCoursesModal(true);
      return;
    }
    try {
      setIsDispatchProcessing(true);
      const res = await acceptDispatchOffer(offerId);
      Alert.alert('Misión Táctica Aceptada', 'Despacho confirmado en tiempo real.', [
        {
          text: 'Abrir Misión',
          onPress: () => router.push(`/(tech)/service/${res.service_id}` as Href),
        },
      ]);
      load();
      loadDispatch();
    } catch (e: unknown) {
      const msg =
        e instanceof Error
          ? e.message
          : 'La oferta pudo expirar o fue tomada por otro técnico.';
      if (msg.includes('MANUAL_DISPATCH_MODE')) {
        Alert.alert(
          'Asignación por tu Taller',
          'Tu taller tiene activo el despacho manual. Solicítale al administrador de tu taller que te asigne este servicio.'
        );
        return;
      }
      if (msg.includes('COURSE_REQUIRED')) {
        setCoursesModalMode('gate');
        setShowBasicCoursesModal(true);
        return;
      }
      if (/cr[eé]ditos insuficientes|saldo insuficiente|cupo individual insuficiente/i.test(msg)) {
        Alert.alert('Créditos insuficientes', msg, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ir a Billetera', onPress: () => router.push(WALLET_ROUTE) },
        ]);
        loadDispatch();
        return;
      }
      Alert.alert('No se pudo tomar la oferta', msg);
      loadDispatch();
    } finally {
      setIsDispatchProcessing(false);
    }
  };

  const handleRejectOffer = async (offerId: string) => {
    try {
      setIsDispatchProcessing(true);
      await rejectDispatchOffer(offerId);
      setDispatchOffers((prev) => prev.filter((o) => o.id !== offerId));
    } catch (e: unknown) {
      console.error('Error rejecting dispatch offer:', e);
    } finally {
      setIsDispatchProcessing(false);
    }
  };

  useEffect(() => {
    async function checkIntroModal() {
      if (!user?.id) return;
      const alreadySeen = await hasSeenBasicCoursesModal(user.id);
      if (params.isNewTech === '1' || !alreadySeen) {
        setShowBasicCoursesModal(true);
      }
    }
    checkIntroModal();
  }, [user?.id, params.isNewTech]);

  const handleDismissIntroModal = async () => {
    setShowBasicCoursesModal(false);
    if (user?.id) {
      await markSeenBasicCoursesModal(user.id);
    }
  };

  const handleStartIntroCourse = async () => {
    setShowBasicCoursesModal(false);
    if (user?.id) {
      await markSeenBasicCoursesModal(user.id);
    }
    router.push(INTRO_COURSE_ROUTE);
  };

  const handleViewAllIntroCourses = async () => {
    setShowBasicCoursesModal(false);
    if (user?.id) {
      await markSeenBasicCoursesModal(user.id);
    }
    router.push(ESCUELA_ROUTE);
  };

  const handleAcceptService = async (serviceId: string) => {
    if (!canOperateCourses && user?.role !== 'reaction_team') {
      setCoursesModalMode('gate');
      setShowBasicCoursesModal(true);
      return;
    }
    setAcceptingId(serviceId);
    try {
      const res = await fetchWithAuth(`/services/${serviceId}/accept`, { method: 'POST' });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(data.detail || 'No se pudo aceptar el servicio');
      }
      load();
      Alert.alert('Servicio Aceptado', 'El servicio ha sido asignado a tu cuenta.');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Error al aceptar el servicio';
      if (msg.includes('MANUAL_DISPATCH_MODE')) {
        Alert.alert(
          'Asignación por tu Taller',
          'Tu taller tiene activo el despacho manual. Solicítale al administrador de tu taller que te asigne este servicio.'
        );
        return;
      }
      if (msg.includes('COURSE_REQUIRED')) {
        setCoursesModalMode('gate');
        setShowBasicCoursesModal(true);
        return;
      }
      if (/cr[eé]ditos insuficientes|saldo insuficiente|cupo individual insuficiente/i.test(msg)) {
        Alert.alert('Créditos insuficientes', msg, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ir a Billetera', onPress: () => router.push(WALLET_ROUTE) },
        ]);
        return;
      }
      Alert.alert('No se pudo aceptar', msg);
    } finally {
      setAcceptingId(null);
    }
  };

  const staticUrl = API_URL.replace(/\/api\/?$/, '');

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  const filteredServices = isOnline
    ? availableServices.filter((s) => {
        const isMechanics =
          (s.service_type ? QUICK_MECH_TYPES.includes(s.service_type) : false) ||
          s.service_metadata?.service_category === 'quick_mechanics';
        if (categoryFilter === 'mechanics') return isMechanics;
        if (categoryFilter === 'installations') return !isMechanics;
        return true;
      })
    : [];

  const activeCourseSlug = activeCourse?.course?.slug || activeCourse?.slug;
  const activeCourseTitle = activeCourse?.course?.title || activeCourse?.title;
  const activeCourseLessons =
    activeCourse?.course?.lessons_count ?? activeCourse?.lessons_count ?? 0;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.bg, paddingTop: Math.max(insets.top, 16) + SPACING.sm },
      ]}
    >
      <FlatList
        data={filteredServices}
        keyExtractor={(item) => String(item.id)}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={palette.text}
            colors={[accentFg]}
            progressBackgroundColor={palette.surface}
          />
        }
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <>
            {/* Header */}
            <View style={styles.header}>
              <View
                style={[
                  styles.avatarRing,
                  { backgroundColor: palette.bgFlat, borderColor: palette.borderNeutral },
                ]}
              >
                {user?.avatar_url ? (
                  <Image
                    source={{
                      uri: user.avatar_url.startsWith('http')
                        ? user.avatar_url
                        : `${staticUrl}${user.avatar_url}`,
                    }}
                    style={styles.avatar}
                  />
                ) : (
                  <View
                    style={[
                      styles.avatar,
                      styles.avatarFallback,
                      { backgroundColor: COLORS.primary },
                    ]}
                  >
                    <Text style={[styles.avatarText, { color: COLORS.onPrimary }]}>
                      {user?.full_name?.[0]?.toUpperCase() || 'T'}
                    </Text>
                  </View>
                )}
              </View>
              <View style={styles.headerTextWrap}>
                <Text style={[styles.greeting, { color: palette.text }]} numberOfLines={1}>
                  Hola, {user?.full_name?.split(' ')[0] || 'Técnico'}
                </Text>
                <Text style={[styles.role, { color: palette.textSecondary }]} numberOfLines={1}>
                  {user?.organization?.name
                    ? `Técnico certificado · ${user.organization.name}`
                    : 'Técnico certificado ORVA'}
                </Text>
              </View>
            </View>

            {/* Availability toggle */}
            <NeuFlatReadout style={styles.toggleCard}>
              <StatusLed tone={isOnline ? 'violet' : 'neutral'} />
              <View style={styles.flexOne}>
                <Text style={[styles.toggleText, { color: palette.text }]}>
                  {isOnline ? 'En línea' : 'Fuera de línea'}
                </Text>
                <Text style={[styles.toggleHint, { color: palette.textSecondary }]}>
                  {isOnline ? 'Recibes solicitudes cercanas' : 'No recibirás solicitudes'}
                </Text>
              </View>
              <Switch
                value={isOnline}
                accessibilityLabel="Disponibilidad para recibir servicios"
                onValueChange={async (val) => {
                  setIsOnline(val);
                  try {
                    const res = await fetchWithAuth('/technicians/me/availability', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ is_available: val }),
                    });
                    if (!res.ok) throw new Error('Availability update failed');
                  } catch (e) {
                    setIsOnline(!val);
                    console.error('Failed to update availability:', e);
                  }
                }}
                trackColor={{ false: palette.sunken, true: COLORS.primary }}
                thumbColor={COLORS.onPrimary}
                ios_backgroundColor={palette.sunken}
              />
            </NeuFlatReadout>

            {/* Ofertas prioritarias de despacho inteligente */}
            {isOnline &&
              dispatchOffers
                .filter((o) => o.status === 'pending' && (offerCountdowns[o.id] ?? 1) > 0)
                .map((offer) => {
                  const secondsLeft =
                    offerCountdowns[offer.id] ?? (offer.time_left_seconds || 60);
                  const isUrgent = secondsLeft <= 15;
                  const formattedPrice = offer.estimated_price
                    ? `$${Math.round(offer.estimated_price).toLocaleString('es-CO')}`
                    : null;
                  const offerObs = getClientObservations({
                    description: offer.service_description,
                    client_notes: offer.client_notes,
                    service_metadata: offer.service_metadata,
                  });
                  const offerPhoto = getMobileImageUrl(offer.vehicle_photo_url);

                  return (
                    <NeuFlatReadout
                      key={offer.id}
                      style={[
                        styles.priorityOfferCard,
                        {
                          borderLeftWidth: 3,
                          borderLeftColor: isUrgent ? COLORS.red : COLORS.amber,
                        },
                      ]}
                    >
                      <View style={styles.priorityOfferHeader}>
                        <View style={[styles.priorityOfferBadge, { backgroundColor: COLORS.amber }]}>
                          <Ionicons name="flash" size={12} color={COLORS.onAmber} />
                          <Text style={[styles.priorityOfferBadgeText, { color: COLORS.onAmber }]}>
                            MISIÓN PRIORITARIA
                          </Text>
                        </View>
                        <NeuFlatReadout style={styles.waveBadge}>
                          <Text style={[styles.waveBadgeText, { color: palette.text }]}>
                            OLA {offer.wave}
                          </Text>
                        </NeuFlatReadout>
                        <View
                          style={[
                            styles.countdownBadge,
                            {
                              backgroundColor: isUrgent ? COLORS.red : COLORS.amber,
                            },
                          ]}
                        >
                          <Ionicons
                            name="time-outline"
                            size={12}
                            color={isUrgent ? COLORS.onPrimary : COLORS.onAmber}
                          />
                          <Text
                            style={[
                              styles.countdownText,
                              { color: isUrgent ? COLORS.onPrimary : COLORS.onAmber },
                            ]}
                          >
                            {secondsLeft}s
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.priorityOfferTitle, { color: palette.text }]} numberOfLines={2}>
                        {offer.service_title || 'Servicio Táctico Asignado'}
                      </Text>

                      <View style={styles.priorityOfferMetaRow}>
                        <Ionicons name="location-outline" size={14} color={accentFg} />
                        <Text
                          style={[styles.priorityOfferLocation, { color: palette.textSecondary }]}
                          numberOfLines={1}
                        >
                          {offer.service_address || 'Medellín, Antioquia'}
                          {offer.service_city ? `, ${offer.service_city}` : ''}
                        </Text>
                      </View>

                      <View style={styles.priorityOfferDetailsRow}>
                        {offer.distance_km !== null && offer.distance_km !== undefined && (
                          <NeuFlatReadout style={styles.detailChip}>
                            <Ionicons name="navigate-outline" size={12} color={accentFg} />
                            <Text style={[styles.detailChipText, { color: palette.text }]}>
                              {offer.distance_km.toFixed(1)} km
                            </Text>
                          </NeuFlatReadout>
                        )}
                        {offer.vehicle_plate && (
                          <NeuFlatReadout style={styles.detailChip}>
                            <Ionicons name="car-outline" size={12} color={accentFg} />
                            <Text style={[styles.detailChipText, { color: palette.text }]}>
                              {offer.vehicle_plate.toUpperCase()}
                            </Text>
                          </NeuFlatReadout>
                        )}
                        {offer.scheduled_date && (
                          <NeuFlatReadout style={styles.detailChip}>
                            <Ionicons name="calendar-outline" size={12} color={amberFg} />
                            <Text style={[styles.detailChipText, { color: palette.text }]}>
                              {new Date(offer.scheduled_date).toLocaleDateString('es-CO', {
                                day: 'numeric',
                                month: 'short',
                              })}{' '}
                              ·{' '}
                              {new Date(offer.scheduled_date).toLocaleTimeString('es-CO', {
                                hour: '2-digit',
                                minute: '2-digit',
                                hour12: true,
                              })}
                            </Text>
                          </NeuFlatReadout>
                        )}
                        {formattedPrice && (
                          <NeuFlatReadout style={styles.detailChip}>
                            <StatusLed tone="violet" />
                            <Text style={[styles.priceChipText, { color: palette.text }]}>
                              {formattedPrice}
                            </Text>
                          </NeuFlatReadout>
                        )}
                      </View>

                      {(offerObs.primary || offerPhoto) && (
                        <View style={styles.offerContextBlock}>
                          {offerObs.primary ? (
                            <NeuFlatReadout style={[styles.obsBox, { backgroundColor: palette.bg }]}>
                              <View style={styles.obsHeader}>
                                <StatusLed tone="amber" />
                                <Text style={[styles.obsLabel, { color: palette.textSecondary }]}>
                                  OBSERVACIONES DEL CLIENTE
                                </Text>
                              </View>
                              <Text style={[styles.obsText, { color: palette.text }]} numberOfLines={3}>
                                {offerObs.primary}
                              </Text>
                              {offerObs.notes ? (
                                <Text
                                  style={[styles.obsNotes, { color: palette.textSecondary }]}
                                  numberOfLines={2}
                                >
                                  Nota: {offerObs.notes}
                                </Text>
                              ) : null}
                            </NeuFlatReadout>
                          ) : null}
                          {offerPhoto ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Ampliar foto del cliente"
                              style={[
                                styles.clientPhotoWrap,
                                {
                                  borderColor: palette.borderNeutral,
                                  backgroundColor: palette.sunken,
                                },
                              ]}
                              onPress={() => setZoomPhotoUrl(offerPhoto)}
                            >
                              <Image
                                source={{ uri: offerPhoto }}
                                style={styles.clientPhotoImg}
                                resizeMode="cover"
                              />
                              <View
                                style={[
                                  styles.clientPhotoBadge,
                                  {
                                    backgroundColor: COLORS.obsidian,
                                    borderColor: palette.borderNeutral,
                                  },
                                ]}
                              >
                                <Ionicons name="camera-outline" size={12} color={COLORS.onPrimary} />
                                <Text style={[styles.clientPhotoBadgeText, { color: COLORS.onPrimary }]}>
                                  Foto cliente · Toca para ampliar
                                </Text>
                              </View>
                            </Pressable>
                          ) : null}
                        </View>
                      )}

                      <View style={styles.priorityOfferActions}>
                        <NeuButton
                          label="DECLINAR"
                          tone="surface"
                          loading={isDispatchProcessing}
                          onPress={() => handleRejectOffer(offer.id)}
                          style={styles.declineFlex}
                        />
                        <NeuButton
                          label="ACEPTAR MISIÓN →"
                          tone="primary"
                          ledTone="amber"
                          loading={isDispatchProcessing}
                          onPress={() => handleAcceptOffer(offer.id)}
                          style={styles.acceptFlex}
                        />
                      </View>
                    </NeuFlatReadout>
                  );
                })}

            {/* Zonas Calientes de Demanda (Hotspots) */}
            {isOnline && demandHotspots.length > 0 && (
              <NeuFlatReadout style={styles.hotspotsCard}>
                <View style={styles.hotspotsHeader}>
                  <StatusLed tone="amber" />
                  <Ionicons name="flame-outline" size={15} color={amberFg} />
                  <Text style={[styles.hotspotsTitle, { color: palette.text }]}>
                    Zonas con Alta Demanda
                  </Text>
                  <View style={[styles.hotspotLiveBadge, { backgroundColor: COLORS.amber }]}>
                    <Text style={[styles.hotspotLiveText, { color: COLORS.onAmber }]}>EN VIVO</Text>
                  </View>
                </View>
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  data={demandHotspots}
                  keyExtractor={(_, index) => index.toString()}
                  contentContainerStyle={styles.hotspotScroll}
                  renderItem={({ item }) => (
                    <NeuFlatReadout
                      style={[
                        styles.hotspotPill,
                        { backgroundColor: palette.bg },
                        item.urgency_level === 'high' && { borderColor: COLORS.red },
                      ]}
                    >
                      <Text style={[styles.hotspotZone, { color: palette.text }]}>
                        {item.zone_name}
                      </Text>
                      <Text style={[styles.hotspotCount, { color: palette.textSecondary }]}>
                        {item.active_requests_count} solicitudes
                      </Text>
                    </NeuFlatReadout>
                  )}
                />
              </NeuFlatReadout>
            )}

            {/* Shift summary: flat 0px panel, three telemetry readings */}
            <NeuFlatReadout style={styles.statsPanel}>
              <View style={styles.statCell}>
                <Text style={[styles.statNumber, { color: palette.text }]}>{stats.completed}</Text>
                <Text style={[styles.statLabel, { color: palette.textSecondary }]}>COMPLETADOS</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: palette.borderNeutral }]} />
              <View style={styles.statCell}>
                <View style={styles.ratingRow}>
                  <Ionicons name="star" size={14} color={amberFg} />
                  <Text style={[styles.statNumber, { color: palette.text }]}>
                    {(stats.rating || 0).toFixed(1)}
                  </Text>
                </View>
                <Text style={[styles.statLabel, { color: palette.textSecondary }]}>CALIFICACIÓN</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: palette.borderNeutral }]} />
              <View style={styles.statCell}>
                <Text
                  style={[styles.statNumber, styles.statMoney, { color: palette.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  ${earnings.total.toLocaleString('es-CO')}
                </Text>
                <Text style={[styles.statLabel, { color: palette.textSecondary }]}>COBRADO</Text>
              </View>
            </NeuFlatReadout>

            {/* Active Service or Escuela ORVA Hub */}
            {myActiveService ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Abrir servicio en curso: ${myActiveService.title || 'Servicio activo'}`}
                style={({ pressed }) => [
                  raisedSurface,
                  pressed && insetSurface,
                  pressed && styles.cardPressed,
                  styles.activeCard,
                ]}
                onPress={() => router.push(`/(tech)/service/${myActiveService.id}` as Href)}
              >
                <NeuIcon name="navigate-outline" color={accentFg} size={46} inset polarity={polarity} />
                <View style={styles.flexOne}>
                  <View style={styles.liveBadge}>
                    <StatusLed tone="violet" />
                    <Text style={[styles.liveText, { color: accentFg }]}>EN CURSO</Text>
                  </View>
                  <Text style={[styles.activeCardTitle, { color: palette.text }]} numberOfLines={1}>
                    {myActiveService.title}
                  </Text>
                  <View style={styles.activeCardMeta}>
                    <Ionicons name="location-outline" size={13} color={palette.textSecondary} />
                    <Text
                      style={[styles.activeCardLocation, { color: palette.textSecondary }]}
                      numberOfLines={1}
                    >
                      {myActiveService.service_city || myActiveService.service_address}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={20} color={accentFg} />
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Abrir Escuela ORVA"
                style={({ pressed }) => [
                  raisedSurface,
                  pressed && insetSurface,
                  pressed && styles.cardPressed,
                  styles.learningCard,
                ]}
                onPress={() => {
                  if (activeCourseSlug) {
                    router.push(`/(tech)/escuela/${activeCourseSlug}` as unknown as Href);
                  } else {
                    router.push(ESCUELA_ROUTE);
                  }
                }}
              >
                <NeuIcon name="school-outline" color={accentFg} size={46} inset polarity={polarity} />
                <View style={styles.learningTextCol}>
                  <View style={styles.learningTagRow}>
                    <NeuFlatReadout style={styles.learningBadge}>
                      <StatusLed tone="violet" />
                      <Text style={[styles.learningBadgeText, { color: palette.text }]}>
                        {activeCourse ? 'Capacitación en curso' : 'Campus ORVA'}
                      </Text>
                    </NeuFlatReadout>
                    {activeCourse?.progress_pct ? (
                      <Text style={[styles.learningPctText, { color: accentFg }]}>
                        {Math.round(activeCourse.progress_pct)}%
                      </Text>
                    ) : (
                      <Text style={[styles.learningPtsText, { color: amberFg }]}>+40 pts rango</Text>
                    )}
                  </View>
                  <Text style={[styles.learningTitle, { color: palette.text }]} numberOfLines={1}>
                    {activeCourseTitle || 'Escuela ORVA · Sube a Rango Élite'}
                  </Text>
                  <Text
                    style={[styles.learningSubtitle, { color: palette.textSecondary }]}
                    numberOfLines={1}
                  >
                    {activeCourse
                      ? `${activeCourse.completed_lessons || 0} de ${activeCourseLessons} lecciones completadas`
                      : 'Certifícate en GPS 4G, dashcams HD y redes CAN-Bus'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={accentFg} />
              </Pressable>
            )}

            {/* Available Services */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                Servicios disponibles
              </Text>
              <NeuFlatReadout style={styles.countWell}>
                <Text style={[styles.sectionCount, { color: palette.text }]}>
                  {isOnline ? availableServices.length : 0}
                </Text>
              </NeuFlatReadout>
            </View>
            <View
              style={styles.categoryRow}
              accessibilityRole="radiogroup"
              accessibilityLabel="Filtrar categoría de servicios"
            >
              {(
                [
                  { key: 'all', label: 'Todos' },
                  { key: 'installations', label: 'Instalaciones' },
                  { key: 'mechanics', label: 'Mecánica Rápida' },
                ] as const
              ).map((cat) => {
                const active = categoryFilter === cat.key;
                return (
                  <Pressable
                    key={cat.key}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={cat.label}
                    onPress={() => setCategoryFilter(cat.key)}
                    style={({ pressed }) => [
                      styles.categoryChip,
                      active
                        ? { backgroundColor: COLORS.primary, borderColor: accentBorder }
                        : [raisedSmSurface, { borderColor: palette.borderNeutral }],
                      pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.categoryChipText,
                        { color: active ? COLORS.onPrimary : palette.text },
                      ]}
                    >
                      {cat.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </>
        }
        renderItem={({ item }) => {
          const iconName = (item.service_type && SERVICE_TYPE_ICONS[item.service_type]) || 'construct';
          const isMechanics =
            item.service_metadata?.service_category === 'quick_mechanics' ||
            (item.service_type ? QUICK_MECH_TYPES.includes(item.service_type) : false);
          const obs = getClientObservations(item);
          const clientPhoto = getMobileImageUrl(item.vehicle_photo_url);
          const dateVal = item.scheduled_date || item.requested_date || item.created_at;

          return (
            <NeuFlatReadout style={styles.serviceCard}>
              <View style={styles.cardRow}>
                <NeuIcon name={iconName} color={accentFg} size={46} inset polarity={polarity} />
                <View style={styles.flexOne}>
                  <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={2}>
                    {item.title || 'Servicio'}
                  </Text>
                  {item.service_metadata?.supplies_provider ? (
                    <Text style={[styles.suppliesText, { color: accentFg }]}>
                      {isMechanics
                        ? item.service_metadata.supplies_provider === 'client'
                          ? 'Cliente pone repuesto'
                          : 'Técnico lleva repuesto'
                        : item.service_metadata.supplies_provider === 'client'
                          ? 'Cliente tiene equipo'
                          : 'Técnico lleva equipo'}
                      {item.service_metadata.supplies_notes
                        ? ` · ${item.service_metadata.supplies_notes}`
                        : ''}
                    </Text>
                  ) : null}
                  <View style={styles.cardMeta}>
                    <Ionicons name="location-outline" size={13} color={palette.textSecondary} />
                    <Text
                      style={[styles.cardMetaText, { color: palette.textSecondary }]}
                      numberOfLines={1}
                    >
                      {item.service_address || item.service_city || 'Sin ubicación'}
                    </Text>
                  </View>
                  {dateVal ? (
                    <View style={[styles.cardMeta, styles.metaTight]}>
                      <Ionicons name="calendar-outline" size={13} color={amberFg} />
                      <Text style={[styles.cardMetaText, styles.monoText, { color: palette.textSecondary }]}>
                        {new Date(dateVal).toLocaleDateString('es-CO', {
                          weekday: 'short',
                          day: 'numeric',
                          month: 'short',
                        })}{' '}
                        ·{' '}
                        {new Date(dateVal).toLocaleTimeString('es-CO', {
                          hour: '2-digit',
                          minute: '2-digit',
                          hour12: true,
                        })}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {item.estimated_price ? (
                  <Text style={[styles.cardPrice, { color: palette.text }]}>
                    ${Math.round(item.estimated_price).toLocaleString('es-CO')}
                  </Text>
                ) : null}
              </View>

              {obs.primary ? (
                <NeuFlatReadout style={[styles.obsBox, styles.obsMargin, { backgroundColor: palette.bg }]}>
                  <View style={styles.obsHeader}>
                    <StatusLed tone="amber" />
                    <Text style={[styles.obsLabel, { color: palette.textSecondary }]}>
                      OBSERVACIONES DEL CLIENTE
                    </Text>
                  </View>
                  <Text style={[styles.obsText, { color: palette.text }]} numberOfLines={3}>
                    {obs.primary}
                  </Text>
                  {obs.notes ? (
                    <Text
                      style={[styles.obsNotes, { color: palette.textSecondary }]}
                      numberOfLines={2}
                    >
                      Nota: {obs.notes}
                    </Text>
                  ) : null}
                </NeuFlatReadout>
              ) : null}

              {clientPhoto ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Ampliar foto del cliente"
                  style={[
                    styles.clientPhotoWrap,
                    styles.obsMargin,
                    {
                      borderColor: palette.borderNeutral,
                      backgroundColor: palette.sunken,
                    },
                  ]}
                  onPress={() => setZoomPhotoUrl(clientPhoto)}
                >
                  <Image
                    source={{ uri: clientPhoto }}
                    style={styles.clientPhotoImg}
                    resizeMode="cover"
                  />
                  <View
                    style={[
                      styles.clientPhotoBadge,
                      {
                        backgroundColor: COLORS.obsidian,
                        borderColor: palette.borderNeutral,
                      },
                    ]}
                  >
                    <Ionicons name="camera-outline" size={12} color={COLORS.onPrimary} />
                    <Text style={[styles.clientPhotoBadgeText, { color: COLORS.onPrimary }]}>
                      Foto del cliente · Toca para ampliar
                    </Text>
                  </View>
                </Pressable>
              ) : null}

              <View style={styles.cardSecondaryRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Ver detalle de ${item.title || 'servicio'}`}
                  style={({ pressed }) => [
                    raisedSmSurface,
                    pressed && insetSurface,
                    styles.secondaryCardBtn,
                  ]}
                  onPress={() => router.push(`/(tech)/service/${item.id}` as Href)}
                >
                  <Ionicons name="eye-outline" size={15} color={accentFg} />
                  <Text style={[styles.secondaryCardBtnText, { color: palette.text }]}>
                    Ver detalle
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Cotizar ${item.title || 'servicio'}`}
                  style={({ pressed }) => [
                    raisedSmSurface,
                    pressed && insetSurface,
                    styles.secondaryCardBtn,
                  ]}
                  onPress={() => router.push(`/(tech)/quotation/${item.id}/new` as Href)}
                >
                  <Ionicons name="document-text-outline" size={15} color={accentFg} />
                  <Text style={[styles.secondaryCardBtnText, { color: palette.text }]}>
                    Cotizar
                  </Text>
                </Pressable>
              </View>

              <NeuButton
                label="ACEPTAR SERVICIO →"
                icon="checkmark-circle-outline"
                ledTone="violet"
                loading={acceptingId === item.id}
                onPress={() => handleAcceptService(item.id)}
              />
            </NeuFlatReadout>
          );
        }}
        ListEmptyComponent={
          <NeuFlatReadout style={styles.emptyContainer}>
            <NeuIcon
              name={isOnline ? 'file-tray-outline' : 'moon-outline'}
              color={accentFg}
              size={64}
              inset
            />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>
              {isOnline ? 'Sin servicios disponibles' : 'Estás fuera de línea'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
              {isOnline
                ? 'Te avisaremos apenas un cliente cercano solicite un servicio.'
                : 'Activa tu disponibilidad para empezar a recibir servicios.'}
            </Text>
          </NeuFlatReadout>
        }
      />

      <BasicCoursesModal
        visible={showBasicCoursesModal}
        onDismiss={handleDismissIntroModal}
        onStartCourse={handleStartIntroCourse}
        onViewAllCourses={handleViewAllIntroCourses}
        mode={coursesModalMode}
      />

      <Modal
        visible={!!zoomPhotoUrl}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomPhotoUrl(null)}
      >
        <View style={[styles.zoomModalBackdrop, { backgroundColor: COLORS.bgOverlay }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar foto ampliada"
            style={[
              styles.zoomCloseBtn,
              {
                backgroundColor: COLORS.obsidian,
                borderColor: COLORS.primaryBorder,
              },
            ]}
            onPress={() => setZoomPhotoUrl(null)}
          >
            <Ionicons name="close" size={22} color={COLORS.onPrimary} />
          </Pressable>
          {zoomPhotoUrl && (
            <Image
              source={{ uri: zoomPhotoUrl }}
              style={styles.zoomFullImg}
              resizeMode="contain"
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flexOne: {
    flex: 1,
  },
  monoText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  listContent: {
    paddingBottom: DOCK_CLEARANCE,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  avatarRing: {
    width: 60,
    height: 60,
    borderRadius: 30,
    padding: 3,
    borderWidth: 1,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '800',
  },
  headerTextWrap: {
    flex: 1,
  },
  greeting: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  role: {
    fontSize: 13,
    marginTop: 2,
  },
  toggleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 20,
    padding: 16,
    marginBottom: 16,
  },
  toggleText: {
    fontSize: 16,
    fontWeight: '700',
  },
  toggleHint: {
    fontSize: 12,
    marginTop: 2,
  },
  priorityOfferCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 16,
  },
  priorityOfferHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  priorityOfferBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sharp,
  },
  priorityOfferBadgeText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  waveBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  waveBadgeText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '800',
  },
  countdownBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 'auto',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sharp,
  },
  countdownText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '800',
  },
  priorityOfferTitle: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
    marginBottom: 6,
  },
  priorityOfferMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  priorityOfferLocation: {
    fontSize: 13,
    flex: 1,
  },
  priorityOfferDetailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
    flexWrap: 'wrap',
  },
  detailChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  detailChipText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
  },
  priceChipText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 12,
    fontWeight: '800',
  },
  offerContextBlock: {
    marginBottom: 12,
    gap: 8,
  },
  priorityOfferActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  declineFlex: {
    flex: 0.9,
  },
  acceptFlex: {
    flex: 1.3,
  },
  hotspotsCard: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 14,
  },
  hotspotsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  hotspotsTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  hotspotLiveBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sharp,
    marginLeft: 'auto',
  },
  hotspotLiveText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 9,
    fontWeight: '800',
  },
  hotspotScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  hotspotPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  hotspotZone: {
    fontSize: 12,
    fontWeight: '700',
  },
  hotspotCount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    marginTop: 2,
  },
  statsPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 18,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
  },
  statDivider: {
    width: 1,
    alignSelf: 'stretch',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 21,
    fontWeight: '800',
  },
  statMoney: {
    fontSize: 17,
  },
  statLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  activeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 20,
    marginBottom: 22,
    minHeight: 72,
    borderRadius: RADIUS.md,
    padding: 16,
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  liveText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  activeCardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  activeCardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  activeCardLocation: {
    fontSize: 13,
    flexShrink: 1,
  },
  learningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 20,
    marginBottom: 22,
    minHeight: 72,
    borderRadius: RADIUS.md,
    padding: 16,
  },
  learningTextCol: {
    flex: 1,
    gap: 4,
  },
  learningTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  learningBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  learningBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  learningPctText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
  },
  learningPtsText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
  },
  learningTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  learningSubtitle: {
    fontSize: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  countWell: {
    minWidth: 36,
    height: 28,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '800',
  },
  categoryRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  categoryChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  serviceCard: {
    padding: 16,
    marginBottom: 14,
    marginHorizontal: 20,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  suppliesText: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  metaTight: {
    marginTop: 3,
  },
  cardMetaText: {
    fontSize: 12,
    flexShrink: 1,
  },
  cardPrice: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 16,
    fontWeight: '800',
  },
  obsBox: {
    padding: 12,
    gap: 4,
  },
  obsMargin: {
    marginBottom: 12,
  },
  obsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  obsLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  obsText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  obsNotes: {
    fontSize: 12,
    marginTop: 2,
  },
  clientPhotoWrap: {
    borderRadius: RADIUS.control,
    overflow: 'hidden',
    borderWidth: 1,
    height: 124,
  },
  clientPhotoImg: {
    width: '100%',
    height: '100%',
  },
  clientPhotoBadge: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  clientPhotoBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardSecondaryRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  secondaryCardBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
  },
  secondaryCardBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    marginHorizontal: 20,
    paddingVertical: 32,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  zoomModalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  zoomCloseBtn: {
    position: 'absolute',
    top: 52,
    right: 20,
    zIndex: 10,
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  zoomFullImg: {
    width: '100%',
    height: '75%',
  },
});
