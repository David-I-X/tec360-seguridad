import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AnimatedRn, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NeuButton, StatusLed } from '@/components/neu';
import ServiceProgressStepper from '@/components/service/ServiceProgressStepper';
import {
  COLORS,
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
} from '@/constants/theme';
import { API_URL, fetchWithAuth, getAuthToken, getServiceById } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';
import { serviceWebSocket } from '@/lib/websocket';

interface WaitingTechnician {
  id?: string;
  full_name?: string;
  avatar_url?: string | null;
  average_rating?: number | null;
  phone?: string;
}

interface WaitingServiceData {
  id: string;
  title?: string;
  status: string;
  service_address?: string;
  service_city?: string;
  vehicle_type?: string;
  vehicle_model?: string;
  vehicle_plate?: string;
  technician_id?: string;
  technician?: WaitingTechnician | null;
}

interface EtaData {
  eta_seconds: number;
  eta_minutes: number;
  eta_text: string;
  distance_text: string | null;
}

function EtaProgressBar({
  serviceId,
  techLat,
  techLon,
  status,
}: {
  serviceId: string;
  techLat?: number;
  techLon?: number;
  status: string;
}) {
  const { palette, polarity, isDark } = useAppTheme();
  const [eta, setEta] = useState<EtaData | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const startTimeRef = useRef<number>(Date.now());

  const accentFg = isDark ? palette.text : palette.primary;
  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;

  const fetchEta = useCallback(async () => {
    if (!techLat || !techLon || !serviceId) return;
    try {
      const res = await fetchWithAuth(
        `/services/${serviceId}/eta?tech_lat=${techLat}&tech_lon=${techLon}`
      );
      if (res.ok) {
        const data = (await res.json()) as EtaData;
        setEta(data);
        startTimeRef.current = Date.now();
        setElapsedSec(0);
      }
    } catch {
      // Silent network retry on next interval
    }
  }, [serviceId, techLat, techLon]);

  useEffect(() => {
    if (status !== 'en_route') return;
    fetchEta();
    const etaInterval = setInterval(fetchEta, 45000);
    return () => clearInterval(etaInterval);
  }, [status, fetchEta]);

  useEffect(() => {
    if (status !== 'en_route') return;
    const tick = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => clearInterval(tick);
  }, [status]);

  useEffect(() => {
    if (!eta) return;
    const totalSec = eta.eta_seconds || 1200;
    const progress = Math.min(elapsedSec / totalSec, 0.98);
    Animated.timing(progressAnim, {
      toValue: progress,
      duration: 1000,
      useNativeDriver: false,
    }).start();
  }, [elapsedSec, eta, progressAnim]);

  if (status === 'arrived') {
    return (
      <View
        style={[
          styles.etaCard,
          raisedCardStyle,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderLeftColor: COLORS.primary,
          },
        ]}
      >
        <View style={styles.etaRow}>
          <View
            style={[
              styles.etaCarIcon,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Ionicons name="location" size={18} color={accentFg} />
          </View>
          <Text style={[styles.etaArrived, { color: palette.text }]}>
            El técnico llegó al lugar
          </Text>
        </View>
        <View
          style={[
            styles.etaBarTrack,
            { backgroundColor: palette.bgFlat, borderColor: palette.border },
          ]}
        >
          <View style={[styles.etaBarFill, { width: '100%', backgroundColor: accentFg }]} />
        </View>
      </View>
    );
  }

  if (status !== 'en_route') return null;

  const remainingMin = eta
    ? Math.max(0, Math.ceil((eta.eta_seconds - elapsedSec) / 60))
    : null;

  return (
    <View
      style={[
        styles.etaCard,
        raisedCardStyle,
        {
          backgroundColor: palette.surface,
          borderColor: palette.border,
          borderLeftColor: COLORS.amber,
        },
      ]}
    >
      <View style={styles.etaRow}>
        <View
          style={[
            styles.etaCarIcon,
            { backgroundColor: palette.bgFlat, borderColor: palette.border },
          ]}
        >
          <Ionicons name="car" size={18} color={isDark ? COLORS.amber : accentFg} />
        </View>
        <View style={styles.flexOne}>
          <Text style={[styles.etaLabel, { color: palette.textSecondary }]}>TÉCNICO EN CAMINO</Text>
          {eta ? (
            <Text style={[styles.etaTimeText, TABULAR_NUMS, { color: palette.text }]}>
              {remainingMin !== null ? `~${remainingMin} min de espera` : eta.eta_text}
              {eta.distance_text ? ` · ${eta.distance_text}` : ''}
            </Text>
          ) : (
            <Text style={[styles.etaLoading, { color: palette.textSecondary }]}>
              Calculando ruta...
            </Text>
          )}
        </View>
        {eta ? (
          <View
            style={[
              styles.etaBadge,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Text style={[styles.etaBadgeText, TABULAR_NUMS, { color: palette.text }]}>
              {eta.eta_text}
            </Text>
          </View>
        ) : null}
      </View>

      <View
        style={[
          styles.etaBarTrack,
          { backgroundColor: palette.bgFlat, borderColor: palette.border },
        ]}
      >
        <Animated.View
          style={[
            styles.etaBarFill,
            {
              backgroundColor: accentFg,
              width: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
        <Animated.View
          style={[
            styles.etaCarDot,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              left: progressAnim.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '90%'],
              }),
            },
          ]}
        >
          <Ionicons name="car" size={13} color={accentFg} />
        </Animated.View>
      </View>

      <View style={styles.etaFooter}>
        <View style={styles.etaFooterItem}>
          <Ionicons name="location-outline" size={12} color={palette.textSecondary} />
          <Text style={[styles.etaFooterText, { color: palette.textSecondary }]}>Origen</Text>
        </View>
        <View style={styles.etaFooterItem}>
          <Text style={[styles.etaFooterText, { color: palette.textSecondary }]}>Destino</Text>
          <Ionicons name="flag-outline" size={12} color={palette.textSecondary} />
        </View>
      </View>
    </View>
  );
}

export default function WaitingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, polarity, isDark } = useAppTheme();

  const [service, setService] = useState<WaitingServiceData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [techLocation, setTechLocation] = useState<{ lat: number; lon: number } | null>(null);

  const accentFg = isDark ? palette.text : palette.primary;
  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(withTiming(1.12, { duration: 1000 }), withTiming(1, { duration: 1000 })),
      -1,
      true
    );
  }, [pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const loadService = useCallback(async () => {
    if (!id) {
      setIsLoading(false);
      return;
    }
    try {
      const data = await getServiceById<
        { service?: WaitingServiceData } & WaitingServiceData
      >(id);
      setService(data.service || data);
    } catch (e: unknown) {
      console.error('[Waiting] Error loading service:', e);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadService();
  }, [loadService]);

  useEffect(() => {
    if (!id) return;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      const token = await getAuthToken();
      if (!token) return;

      serviceWebSocket.connect(id, token);
      unsubscribe = serviceWebSocket.onMessage((msg) => {
        if (msg.type === 'status_update' && msg.data?.status) {
          const nextStatus = msg.data.status;
          setService((prev) => (prev ? { ...prev, status: nextStatus } : prev));
          if (['in_progress'].includes(nextStatus)) {
            router.push(`/(client)/service/${id}` as Href);
          }
        }
        if (msg.type === 'location_update' && msg.data) {
          const lat = Number(msg.data.lat);
          const lon = Number(msg.data.lon ?? msg.data.lng);
          if (Number.isFinite(lat) && Number.isFinite(lon)) {
            setTechLocation({ lat, lon });
          }
        }
      });
    })();

    return () => {
      serviceWebSocket.disconnect();
      unsubscribe?.();
    };
  }, [id, router]);

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  const tech = service?.technician;
  const staticUrl = API_URL.replace(/\/api\/?$/, '');
  const isEnRoute = service?.status === 'en_route';
  const isArrived = service?.status === 'arrived';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={{
        paddingTop: Math.max(insets.top, 16) + 8,
        paddingBottom: DOCK_CLEARANCE,
      }}
    >
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Volver atrás"
          style={({ pressed }) => [
            styles.backBtn,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Estado del Servicio</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Radar Status Indicator */}
      <View style={styles.radarContainer}>
        <AnimatedRn.View
          style={[styles.radarOuter, { borderColor: palette.border }, pulseStyle]}
        >
          <View style={[styles.radarInner, raisedSmSurface]}>
            <Ionicons
              name={isEnRoute ? 'car-outline' : isArrived ? 'location-outline' : 'shield-outline'}
              size={28}
              color={accentFg}
            />
          </View>
        </AnimatedRn.View>
        <View style={styles.radarLabelRow}>
          <StatusLed tone={isEnRoute ? 'amber' : 'violet'} polarity={polarity} />
          <Text style={[styles.radarText, { color: palette.text }]}>
            {service?.status === 'pending'
              ? 'Buscando técnicos disponibles...'
              : service?.status === 'assigned'
                ? 'Técnico asignado — preparándose'
                : service?.status === 'en_route'
                  ? 'Tu técnico viene en camino'
                  : service?.status === 'arrived'
                    ? 'Tu técnico llegó al lugar'
                    : 'Servicio en progreso'}
          </Text>
        </View>
      </View>

      {(isEnRoute || isArrived) && id ? (
        <EtaProgressBar
          serviceId={id}
          techLat={techLocation?.lat}
          techLon={techLocation?.lon}
          status={service?.status ?? ''}
        />
      ) : null}

      {/* Status Stepper */}
      <View
        style={[
          styles.stepperCard,
          raisedCardStyle,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <ServiceProgressStepper status={service?.status ?? 'assigned'} compactLabels />
      </View>

      {/* Technician Card */}
      {tech ? (
        <View
          style={[
            styles.techCard,
            raisedCardStyle,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderLeftColor: COLORS.primary,
            },
          ]}
        >
          <Text style={[styles.techSectionTitle, { color: palette.textSecondary }]}>TU TÉCNICO</Text>
          <View style={styles.techRow}>
            {tech.avatar_url ? (
              <Image
                source={{
                  uri: tech.avatar_url.startsWith('http')
                    ? tech.avatar_url
                    : `${staticUrl}${tech.avatar_url}`,
                }}
                style={[styles.techAvatar, { borderColor: palette.border }]}
                accessibilityLabel={`Foto de ${tech.full_name || 'técnico'}`}
              />
            ) : (
              <View
                style={[
                  styles.techAvatar,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.techInitial, { color: palette.text }]}>
                  {(tech.full_name?.[0] || 'T').toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.techInfo}>
              <Text style={[styles.techName, { color: palette.text }]}>
                {tech.full_name || 'Técnico'}
              </Text>
              <View style={styles.ratingRow}>
                <Ionicons name="star" size={14} color={isDark ? COLORS.amber : COLORS.primary} />
                <Text style={[styles.ratingText, TABULAR_NUMS, { color: palette.text }]}>
                  {tech.average_rating?.toFixed(1) || '—'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.techActions}>
            <Pressable
              style={({ pressed }) => [
                styles.secondaryActionBtn,
                raisedSmSurface,
                pressed && insetSurface,
                !tech.phone && styles.btnDisabledOpacity,
              ]}
              disabled={!tech.phone}
              onPress={() => tech.phone && Linking.openURL(`tel:${tech.phone}`)}
              accessibilityRole="button"
              accessibilityLabel="Llamar al técnico"
              accessibilityState={{ disabled: !tech.phone }}
            >
              <Ionicons name="call-outline" size={17} color={accentFg} />
              <Text style={[styles.secondaryActionText, { color: palette.text }]}>Llamar</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.secondaryActionBtn,
                raisedSmSurface,
                pressed && insetSurface,
                !tech.id && !service?.technician_id && styles.btnDisabledOpacity,
              ]}
              onPress={() => {
                const targetTechId = tech.id || service?.technician_id;
                if (targetTechId) {
                  router.push(`/(client)/tech-profile/${targetTechId}` as Href);
                }
              }}
              disabled={!tech.id && !service?.technician_id}
              accessibilityRole="button"
              accessibilityLabel="Ver perfil del técnico"
              accessibilityState={{ disabled: !tech.id && !service?.technician_id }}
            >
              <Ionicons name="person-outline" size={17} color={accentFg} />
              <Text style={[styles.secondaryActionText, { color: palette.text }]}>Ver Perfil</Text>
            </Pressable>
          </View>

          <NeuButton
            label="CHAT CON TÉCNICO →"
            icon="chatbubbles-outline"
            ledTone="violet"
            style={styles.chatButtonWrap}
            onPress={() => router.push(`/(client)/chat/${id ?? ''}` as Href)}
          />
        </View>
      ) : null}

      {!tech && service?.status !== 'pending' ? (
        <NeuButton
          label="CHAT CON TÉCNICO →"
          icon="chatbubbles-outline"
          ledTone="violet"
          style={styles.chatButtonStandaloneWrap}
          onPress={() => router.push(`/(client)/chat/${id ?? ''}` as Href)}
        />
      ) : null}

      {/* Service Info */}
      <View
        style={[
          styles.infoCard,
          raisedCardStyle,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Text style={[styles.infoTitle, { color: palette.text }]}>{service?.title}</Text>
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={16} color={palette.textSecondary} />
          <Text style={[styles.infoText, { color: palette.textSecondary }]}>
            {service?.service_address || service?.service_city}
          </Text>
        </View>
        {service?.vehicle_plate ? (
          <View style={styles.infoRow}>
            <Ionicons name="car-outline" size={16} color={palette.textSecondary} />
            <Text style={[styles.infoText, TABULAR_NUMS, { color: palette.textSecondary }]}>
              {service.vehicle_type} {service.vehicle_model} — {service.vehicle_plate}
            </Text>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  headerSpacer: { width: 44 },

  radarContainer: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 20 },
  radarOuter: {
    width: 96,
    height: 96,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  radarInner: {
    width: 62,
    height: 62,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radarLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  radarText: { fontSize: 15, fontWeight: '700', textAlign: 'center' },

  etaCard: {
    marginHorizontal: 20,
    borderRadius: RADIUS.md,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  etaRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  etaCarIcon: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  etaLabel: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 0.6,
  },
  etaTimeText: { fontSize: 14, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS, marginTop: 2 },
  etaLoading: { fontSize: 13, marginTop: 2 },
  etaBadge: {
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
  },
  etaBadgeText: { fontSize: 12, fontWeight: '800', fontFamily: MONO_FONT, ...TABULAR_NUMS },

  etaBarTrack: {
    height: 12,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    overflow: 'visible',
    position: 'relative',
  },
  etaBarFill: {
    height: 10,
    borderRadius: 1,
  },
  etaCarDot: {
    position: 'absolute',
    top: -7,
    width: 24,
    height: 24,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaArrived: { fontSize: 16, fontWeight: '800', flex: 1 },
  etaFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10 },
  etaFooterItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  etaFooterText: { fontSize: 11, fontWeight: '600' },

  stepperCard: {
    marginHorizontal: 20,
    borderRadius: RADIUS.md,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
  },

  techCard: {
    marginHorizontal: 20,
    borderRadius: RADIUS.md,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  techSectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 0.9,
    marginBottom: 14,
  },
  techRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  techAvatar: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  techInitial: { fontSize: 20, fontWeight: '800' },
  techInfo: { flex: 1 },
  techName: { fontSize: 16, fontWeight: '700' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  ratingText: { fontSize: 13, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  techActions: { flexDirection: 'row', gap: 10 },
  secondaryActionBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  secondaryActionText: { fontSize: 13, fontWeight: '700' },
  btnDisabledOpacity: { opacity: 0.5 },
  chatButtonWrap: {
    marginTop: 12,
  },
  chatButtonStandaloneWrap: {
    marginHorizontal: 20,
    marginBottom: 16,
  },

  infoCard: {
    marginHorizontal: 20,
    borderRadius: RADIUS.md,
    padding: 18,
    borderWidth: 1,
  },
  infoTitle: { fontSize: 16, fontWeight: '800', marginBottom: 12 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  infoText: { fontSize: 13, fontFamily: MONO_FONT, ...TABULAR_NUMS, flex: 1 },
});
