import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  DESTINATION_ANCHOR,
  DestinationSquircleMarker,
  GradientRoute,
  ORIGIN_ANCHOR,
  OriginHaloMarker,
  TecMapView,
  type TecMapViewRef,
} from '@/components/map';
import { NeuButton, StatusLed } from '@/components/neu';
import RatingModal from '@/components/rating-modal';
import ServiceConfirmationSheet from '@/components/service/ServiceConfirmationSheet';
import ServiceProgressStepper from '@/components/service/ServiceProgressStepper';
import {
  COLORS,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { API_URL, fetchWithAuth, getAuthToken, getServiceById } from '@/lib/api';
import { safeOpenHttpsUrl } from '@/lib/safe-url';
import { requiresVehicleInspection } from '@/lib/service-utils';
import { getServiceStatusMeta, type ServiceStatusMeta } from '@/lib/status-meta';
import { useAppTheme } from '@/lib/theme-context';
import { serviceWebSocket } from '@/lib/websocket';

interface RoutePoint {
  latitude: number;
  longitude: number;
}

interface VehicleInspectionRecord {
  client_confirmed?: boolean;
  [key: string]: unknown;
}

interface ServiceDetailTechnician {
  id?: string;
  full_name?: string;
  avatar_url?: string | null;
  average_rating?: number | null;
  phone?: string;
}

interface ServiceDetailRecord {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  service_type?: string;
  service_address?: string;
  service_city?: string;
  service_lat?: number;
  service_lon?: number;
  estimated_price?: number | null;
  scheduled_date?: string | null;
  requested_date?: string | null;
  created_at?: string | null;
  vehicle_type?: string;
  vehicle_model?: string;
  vehicle_plate?: string;
  vehicle_photo_url?: string | null;
  technician_id?: string;
  technician?: ServiceDetailTechnician | null;
  warranty_status?: string;
  warranty_days_left?: number | null;
  pdf_url?: string | null;
  invoice_number?: string | null;
  payment_method?: string;
  service_metadata?: {
    service_category?: string | null;
    client_notes?: string | null;
    supplies_provider?: 'client' | 'technician' | string;
    supplies_notes?: string | null;
    vehicle_inspection?: VehicleInspectionRecord;
    [key: string]: unknown;
  } | null;
}

interface ServiceUpdatePatch {
  service?: Partial<ServiceDetailRecord>;
  status?: string;
  [key: string]: unknown;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

function formatDetailedDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return null;
    const dateFormatted = d.toLocaleDateString('es-CO', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timeFormatted = d.toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${dateFormatted} · ${timeFormatted}`;
  } catch {
    return null;
  }
}

function decodePolyline(encoded: string): RoutePoint[] {
  const points: RoutePoint[] = [];
  let index = 0;
  const len = encoded.length;
  let lat = 0;
  let lng = 0;

  while (index < len) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charAt(index++).charCodeAt(0) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charAt(index++).charCodeAt(0) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = (result & 1) !== 0 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return points;
}

async function fetchRouteCoordinates(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): Promise<{ coords: RoutePoint[]; duration: string; distance: string }> {
  try {
    const apiKey =
      process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || 'AIzaSyCu1NMEsMIIiY1LoOKlzrSovS-r4jTWWFY';
    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${originLat},${originLng}&destination=${destLat},${destLng}&key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      const coords = decodePolyline(route.overview_polyline.points);
      const leg = route.legs[0];
      return { coords, duration: leg.duration.text, distance: leg.distance.text };
    }
  } catch (e: unknown) {
    console.warn('[Route] Google Maps fetch failed:', e);
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.routes && data.routes.length > 0) {
      const route = data.routes[0];
      const coords = (route.geometry.coordinates as number[][]).map((c) => ({
        latitude: c[1],
        longitude: c[0],
      }));
      const mins = Math.round(route.duration / 60);
      const km = (route.distance / 1000).toFixed(1);
      return { coords, duration: `${mins} min`, distance: `${km} km` };
    }
  } catch (e: unknown) {
    console.warn('[Route] OSRM fetch failed:', e);
  }
  return { coords: [], duration: '', distance: '' };
}

export default function ServiceDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, polarity, isDark } = useAppTheme();

  const [service, setService] = useState<ServiceDetailRecord | null>(null);
  const [techLocation, setTechLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [routeCoords, setRouteCoords] = useState<RoutePoint[]>([]);
  const [routeInfo, setRouteInfo] = useState<{ duration: string; distance: string } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showRating, setShowRating] = useState(false);
  const [canRate, setCanRate] = useState(false);
  const [alreadyRated, setAlreadyRated] = useState(false);
  const [confirmModalMode, setConfirmModalMode] = useState<'inspection' | 'completion' | null>(
    null
  );
  const [refreshing, setRefreshing] = useState(false);
  const [isSlideExpanded, setIsSlideExpanded] = useState(false);
  const lastRouteFetchRef = useRef<{ lat: number; lng: number } | null>(null);
  const mapRef = useRef<TecMapViewRef | null>(null);

  const accentFg = isDark ? palette.text : palette.primary;
  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const loadService = useCallback(async () => {
    if (!id) {
      setIsLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const data = await getServiceById<
        { service?: ServiceDetailRecord } & ServiceDetailRecord
      >(id);
      setService(data.service || data);
    } catch (e: unknown) {
      console.error('[ServiceDetail] Error loading service:', e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    loadService();
  }, [loadService]);

  useEffect(() => {
    if (!service || service.status !== 'completed' || !id) return;
    (async () => {
      try {
        const res = await fetchWithAuth(`/ratings/services/${id}/can-rate`);
        if (res.ok) {
          const data = await res.json();
          setCanRate(Boolean(data.can_rate));
          setAlreadyRated(!data.can_rate && Boolean(data.reason?.includes('ya')));
        }
      } catch {
        setCanRate(true);
      }
    })();
  }, [service, id]);

  useEffect(() => {
    if (!id) return;
    let unsubscribe: (() => void) | undefined;

    (async () => {
      const token = await getAuthToken();
      if (!token) return;
      serviceWebSocket.connect(id, token);
      unsubscribe = serviceWebSocket.onMessage((msg) => {
        if (msg.type === 'location_update' && msg.data) {
          setTechLocation({ lat: msg.data.lat, lng: msg.data.lng });
        }
        if (msg.type === 'status_update' && msg.data?.status) {
          const nextStatus = msg.data.status;
          setService((prev) => (prev ? { ...prev, status: nextStatus } : prev));
          if (nextStatus === 'completed') {
            setConfirmModalMode('completion');
          }
        }
        if (msg.type === 'inspection_submitted' && msg.data) {
          const rawInspection = (msg.data.inspection || msg.data) as VehicleInspectionRecord;
          setService((prev) => {
            if (!prev) return prev;
            const meta = { ...(prev.service_metadata || {}) };
            meta.vehicle_inspection = rawInspection;
            return { ...prev, service_metadata: meta };
          });
          setConfirmModalMode('inspection');
        }
      });
    })();

    return () => {
      serviceWebSocket.disconnect();
      unsubscribe?.();
    };
  }, [id]);

  useEffect(() => {
    if (!techLocation || !service?.service_lat || !service?.service_lon) return;

    if (lastRouteFetchRef.current) {
      const dlat = Math.abs(techLocation.lat - lastRouteFetchRef.current.lat);
      const dlng = Math.abs(techLocation.lng - lastRouteFetchRef.current.lng);
      if (dlat < 0.002 && dlng < 0.002) return;
    }

    lastRouteFetchRef.current = { ...techLocation };

    (async () => {
      const result = await fetchRouteCoordinates(
        techLocation.lat,
        techLocation.lng,
        service.service_lat as number,
        service.service_lon as number
      );
      if (result.coords.length > 0) {
        setRouteCoords(result.coords);
        setRouteInfo({ duration: result.duration, distance: result.distance });
      }
    })();
  }, [techLocation, service?.service_lat, service?.service_lon]);

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
        <Text style={[styles.loadingText, { color: palette.textSecondary }]}>
          Cargando telemetría del servicio...
        </Text>
      </View>
    );
  }

  const tech = service?.technician;
  const staticUrl = API_URL.replace(/\/api\/?$/, '');
  const currentStatus = service?.status || 'pending';
  const isLive = ['assigned', 'en_route', 'arrived', 'in_progress'].includes(currentStatus);
  const isTrackingStatus = ['en_route', 'in_progress'].includes(currentStatus);

  const hasServiceCoords =
    typeof service?.service_lat === 'number' &&
    typeof service?.service_lon === 'number' &&
    (service.service_lat !== 0 || service.service_lon !== 0);
  const serviceLat = hasServiceCoords ? (service.service_lat as number) : 6.2518;
  const serviceLng = hasServiceCoords ? (service.service_lon as number) : -75.5636;
  const si = getServiceStatusMeta(currentStatus);

  const formattedDate = formatDetailedDate(
    service?.scheduled_date || service?.requested_date || service?.created_at
  );
  const formattedPrice = service?.estimated_price
    ? `$${Number(service.estimated_price).toLocaleString('es-CO')}`
    : null;

  const requiresInspection = requiresVehicleInspection(service);
  const inspection = service?.service_metadata?.vehicle_inspection;
  const hasInspection = Boolean(inspection);
  const needsInspectionConfirmation =
    requiresInspection &&
    hasInspection &&
    !inspection?.client_confirmed &&
    currentStatus !== 'completed' &&
    currentStatus !== 'confirmed';

  const getRegion = () => {
    if (techLocation) {
      const midLat = (techLocation.lat + serviceLat) / 2;
      const midLng = (techLocation.lng + serviceLng) / 2;
      const deltaLat = Math.abs(techLocation.lat - serviceLat) * 1.6 || 0.02;
      const deltaLng = Math.abs(techLocation.lng - serviceLng) * 1.6 || 0.02;
      return {
        latitude: midLat,
        longitude: midLng,
        latitudeDelta: Math.max(deltaLat, 0.015),
        longitudeDelta: Math.max(deltaLng, 0.015),
      };
    }
    return {
      latitude: serviceLat,
      longitude: serviceLng,
      latitudeDelta: 0.015,
      longitudeDelta: 0.015,
    };
  };

  const openInMaps = () => {
    const url = Platform.select({
      ios: `maps:0,0?q=${serviceLat},${serviceLng}`,
      android: `geo:${serviceLat},${serviceLng}?q=${serviceLat},${serviceLng}(Servicio)`,
    });
    if (url) Linking.openURL(url).catch(() => {});
  };

  const topOffset = Math.max(insets.top, 16) + 8;

  const handleCancelService = () => {
    if (!id) return;
    Alert.alert('Cancelar servicio', '¿Estás seguro de que deseas cancelar este servicio?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Sí, cancelar',
        style: 'destructive',
        onPress: async () => {
          try {
            const res = await fetchWithAuth(`/services/${id}`, { method: 'DELETE' });
            if (!res.ok && res.status !== 204) {
              const errData = await res.json().catch(() => null);
              throw new Error(errData?.detail || 'No se pudo cancelar el servicio.');
            }
            Alert.alert('Servicio cancelado', 'Tu servicio ha sido cancelado.');
            router.back();
          } catch (e: unknown) {
            const msg = e instanceof Error ? e.message : 'No se pudo cancelar el servicio.';
            Alert.alert('Error', msg);
          }
        },
      },
    ]);
  };

  const renderStatusPill = (meta: ServiceStatusMeta) => {
    const isAmber = meta.variant === 'amber';
    const isPrimary = meta.variant === 'primary';
    const bg = isAmber ? COLORS.amber : palette.bgFlat;
    const fg = isAmber ? COLORS.onAmber : palette.text;
    const border = isAmber ? '#0B0B0D' : isPrimary ? palette.border : COLORS.red;

    return (
      <View style={[styles.statusBanner, { backgroundColor: bg, borderColor: border }]}>
        {isPrimary ? <StatusLed tone="violet" polarity={polarity} /> : null}
        <Ionicons name={meta.icon} size={15} color={isPrimary ? accentFg : fg} />
        <Text style={[styles.statusBannerLabel, { color: fg }]}>{meta.label}</Text>
      </View>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <TecMapView
        ref={mapRef}
        style={styles.fullscreenMap}
        theme={polarity}
        initialRegion={getRegion()}
      >
        <Marker
          coordinate={{ latitude: serviceLat, longitude: serviceLng }}
          title="Ubicación del servicio"
          anchor={DESTINATION_ANCHOR}
        >
          <DestinationSquircleMarker
            label={service?.service_city || 'Servicio'}
            isDark={isDark}
          />
        </Marker>

        {techLocation ? (
          <Marker
            coordinate={{ latitude: techLocation.lat, longitude: techLocation.lng }}
            title={tech?.full_name || 'Técnico'}
            anchor={ORIGIN_ANCHOR}
          >
            <OriginHaloMarker
              label={tech?.full_name?.split(' ')[0] || 'Técnico'}
              heading={45}
              isDark={isDark}
            />
          </Marker>
        ) : null}

        {routeCoords.length > 1 ? (
          <GradientRoute coordinates={routeCoords} isDark={isDark} />
        ) : null}
      </TecMapView>

      {/* Top Floating Controls */}
      <View style={[styles.topControlBar, { top: topOffset }]}>
        <Pressable
          style={({ pressed }) => [
            styles.floatingRoundBtn,
            raisedCardStyle,
            {
              backgroundColor: palette.surface,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Volver"
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>

        <View style={styles.topRightRow}>
          {hasServiceCoords ? (
            <Pressable
              style={({ pressed }) => [
                styles.floatingActionBtn,
                raisedCardStyle,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              onPress={openInMaps}
              accessibilityRole="button"
              accessibilityLabel="Abrir ubicación en Google Maps"
            >
              <Ionicons name="navigate-outline" size={14} color={accentFg} />
              <Text style={[styles.floatingActionText, { color: palette.text }]}>Google Maps</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.floatingActionBtn,
              pressed ? insetSurface : raisedSmSurface,
              {
                borderColor: palette.border,
              },
            ]}
            onPress={() => setIsSlideExpanded((prev) => !prev)}
            accessibilityRole="button"
            accessibilityLabel={isSlideExpanded ? 'Minimizar detalles' : 'Ver detalles'}
            accessibilityState={{ expanded: isSlideExpanded }}
          >
            <StatusLed tone={isSlideExpanded ? 'neutral' : 'violet'} polarity={polarity} />
            <Ionicons
              name={isSlideExpanded ? 'chevron-down' : 'reorder-three'}
              size={16}
              color={accentFg}
            />
            <Text style={[styles.floatingActionText, { color: palette.text }]}>
              {isSlideExpanded ? 'Minimizar' : 'Detalles'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Map Overlays */}
      {routeInfo && routeInfo.duration ? (
        <View
          style={[
            styles.etaOverlay,
            raisedCardStyle,
            {
              top: topOffset + 54,
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderLeftColor: COLORS.primary,
            },
          ]}
        >
          <Ionicons name="speedometer-outline" size={14} color={accentFg} />
          <Text style={[styles.etaText, TABULAR_NUMS, { color: palette.text }]}>
            {routeInfo.duration}
          </Text>
          <Text style={[styles.etaDivider, { color: palette.textSecondary }]}>·</Text>
          <Text style={[styles.etaDistance, TABULAR_NUMS, { color: palette.textSecondary }]}>
            {routeInfo.distance}
          </Text>
        </View>
      ) : null}

      {isLive && !techLocation ? (
        <View
          style={[
            styles.trackingOverlay,
            raisedCardStyle,
            {
              top: topOffset + 54,
              backgroundColor: palette.surface,
              borderColor: palette.border,
              borderLeftColor: COLORS.amber,
            },
          ]}
        >
          {isTrackingStatus ? (
            <>
              <ActivityIndicator
                size="small"
                color={isDark ? COLORS.amber : palette.primary}
              />
              <Text style={[styles.trackingOverlayText, { color: palette.text }]}>
                Esperando ubicación del técnico...
              </Text>
            </>
          ) : (
            <>
              <Ionicons name="time-outline" size={15} color={palette.textSecondary} />
              <Text style={[styles.trackingOverlayText, { color: palette.text }]}>
                El técnico aún no inicia ruta
              </Text>
            </>
          )}
        </View>
      ) : null}

      {techLocation ? (
        <>
          <View
            style={[
              styles.liveTrackingBadge,
              {
                top: topOffset + 98,
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <StatusLed tone="amber" polarity={polarity} />
            <Text style={[styles.liveTrackingText, { color: palette.text }]}>ENLACE ACTIVO</Text>
          </View>

          <View
            style={[
              styles.legendOverlay,
              {
                top: topOffset + 98,
                backgroundColor: palette.surface,
                borderColor: palette.border,
              },
            ]}
          >
            <View style={styles.legendItem}>
              <StatusLed tone="violet" polarity={polarity} />
              <Text style={[styles.legendText, { color: palette.text }]}>Destino</Text>
            </View>
            <View style={styles.legendItem}>
              <StatusLed tone="amber" polarity={polarity} />
              <Text style={[styles.legendText, { color: palette.text }]}>Técnico</Text>
            </View>
          </View>
        </>
      ) : null}

      {/* Slide Drawer */}
      <View
        style={[
          styles.slideSheet,
          raisedCardStyle,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
          isSlideExpanded ? styles.slideSheetExpanded : styles.slideSheetCollapsed,
        ]}
      >
        <Pressable
          style={styles.dragHandleContainer}
          onPress={() => setIsSlideExpanded((prev) => !prev)}
          accessibilityRole="button"
          accessibilityState={{ expanded: isSlideExpanded }}
          accessibilityLabel={
            isSlideExpanded ? 'Contraer panel de servicio' : 'Expandir panel de servicio'
          }
        >
          <View style={[styles.dragHandlePill, { backgroundColor: palette.border }]} />
        </Pressable>

        {!isSlideExpanded ? (
          <View style={styles.collapsedContent}>
            <View style={styles.collapsedRow}>
              <View style={styles.flexOne}>
                <View style={styles.collapsedBadgeRow}>
                  <StatusLed tone={si.ledTone} polarity={polarity} />
                  <Text style={[styles.miniStatusLabel, { color: palette.text }]}>{si.label}</Text>
                  {isLive ? (
                    <View
                      style={[
                        styles.miniLiveTag,
                        { backgroundColor: COLORS.amber, borderColor: '#0B0B0D' },
                      ]}
                    >
                      <Text style={styles.miniLiveText}>EN VIVO</Text>
                    </View>
                  ) : null}
                  {needsInspectionConfirmation ? (
                    <Pressable
                      onPress={() => setConfirmModalMode('inspection')}
                      accessibilityRole="button"
                      accessibilityLabel="Revisar inspección previa"
                      style={({ pressed }) => [
                        styles.miniInspectBtn,
                        pressed ? insetSurface : raisedSmSurface,
                        { borderColor: palette.border },
                      ]}
                    >
                      <StatusLed tone="amber" polarity={polarity} />
                      <Text style={[styles.miniInspectText, { color: palette.text }]}>
                        REVISAR INSPECCIÓN
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <Text style={[styles.collapsedTitle, { color: palette.text }]} numberOfLines={1}>
                  {service?.title}
                </Text>
                {formattedDate ? (
                  <Text
                    style={[styles.collapsedDate, TABULAR_NUMS, { color: palette.textSecondary }]}
                    numberOfLines={1}
                  >
                    {formattedDate}
                  </Text>
                ) : null}
              </View>

              <Pressable
                onPress={() => setIsSlideExpanded(true)}
                accessibilityRole="button"
                accessibilityLabel="Ver detalles completos del servicio"
                style={({ pressed }) => [
                  styles.expandBtn,
                  pressed ? insetSurface : raisedSmSurface,
                  { borderColor: palette.border },
                ]}
              >
                <StatusLed tone="violet" polarity={polarity} />
                <Text style={[styles.expandBtnText, { color: palette.text }]}>
                  Ver detalles
                </Text>
                <Ionicons name="chevron-up" size={16} color={accentFg} />
              </Pressable>
            </View>
          </View>
        ) : (
          <ScrollView
            style={styles.expandedScrollView}
            contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 24) + 72 }}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadService();
                }}
                tintColor={accentFg}
                colors={[accentFg]}
                progressBackgroundColor={palette.surface}
              />
            }
          >
            <View style={styles.expandedHeaderRow}>
              {renderStatusPill(si)}

              <Pressable
                style={({ pressed }) => [
                  styles.minimizeBtn,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                onPress={() => setIsSlideExpanded(false)}
                accessibilityRole="button"
                accessibilityLabel="Minimizar y ver mapa"
              >
                <Ionicons name="chevron-down" size={16} color={palette.text} />
                <Text style={[styles.minimizeText, { color: palette.text }]}>Ver mapa</Text>
              </Pressable>
            </View>

            <Text style={[styles.title, { color: palette.text }]}>{service?.title}</Text>
            {service?.description && service.description.toLowerCase() !== 'sin descripción' ? (
              <Text
                style={[
                  styles.description,
                  { color: palette.textSecondary, borderLeftColor: COLORS.primary },
                ]}
              >
                {`"${service.description}"`}
              </Text>
            ) : null}

            {service?.service_metadata?.supplies_provider ? (
              <View
                style={[
                  styles.scheduledBanner,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.amber,
                  },
                ]}
              >
                <Ionicons name="construct-outline" size={18} color={accentFg} />
                <View style={styles.flexOne}>
                  <Text style={[styles.scheduledLabel, { color: palette.textSecondary }]}>
                    REPUESTOS / INSUMOS (MECÁNICA RÁPIDA)
                  </Text>
                  <Text style={[styles.scheduledValue, { color: palette.text }]}>
                    {service.service_metadata.supplies_provider === 'client'
                      ? 'Suministrados por ti (Solo mano de obra)'
                      : 'El técnico llevará y cotizará el repuesto'}
                  </Text>
                  {service.service_metadata.supplies_notes ? (
                    <Text style={[styles.suppliesRef, { color: palette.textSecondary }]}>
                      Ref: {service.service_metadata.supplies_notes}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            {formattedDate ? (
              <View
                style={[
                  styles.scheduledBanner,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.primary,
                  },
                ]}
              >
                <Ionicons name="time-outline" size={18} color={accentFg} />
                <View style={styles.flexOne}>
                  <Text style={[styles.scheduledLabel, { color: palette.textSecondary }]}>
                    CITA PROGRAMADA
                  </Text>
                  <Text style={[styles.scheduledValue, TABULAR_NUMS, { color: palette.text }]}>
                    {formattedDate}
                  </Text>
                </View>
              </View>
            ) : null}

            {needsInspectionConfirmation ? (
              <View
                style={[
                  styles.inspectionCard,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.primary,
                  },
                ]}
              >
                <View style={styles.inspectionCardHeader}>
                  <View
                    style={[
                      styles.inspectionIconBox,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Ionicons name="clipboard-outline" size={18} color={accentFg} />
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={[styles.inspectionCardTitle, { color: palette.text }]}>
                      Inspección Previa del Vehículo
                    </Text>
                    <Text style={[styles.inspectionCardSub, { color: palette.textSecondary }]}>
                      El técnico registró el estado inicial de tu vehículo
                    </Text>
                  </View>
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.inspectionActionBtn,
                    pressed ? insetSurface : raisedSmSurface,
                    { borderColor: palette.border },
                  ]}
                  onPress={() => setConfirmModalMode('inspection')}
                  accessibilityRole="button"
                  accessibilityLabel="Revisar y confirmar estado de inspección"
                >
                  <StatusLed tone="violet" polarity={polarity} />
                  <Ionicons name="checkmark-circle-outline" size={16} color={accentFg} />
                  <Text style={[styles.inspectionActionText, { color: palette.text }]}>
                    Revisar y Confirmar Estado
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {hasInspection && inspection?.client_confirmed ? (
              <Pressable
                style={({ pressed }) => [
                  styles.inspectionConfirmedBadge,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.primary,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                onPress={() => setConfirmModalMode('inspection')}
                accessibilityRole="button"
                accessibilityLabel="Inspección previa aprobada, tocar para ver"
              >
                <Ionicons name="checkmark-circle" size={16} color={accentFg} />
                <Text style={[styles.inspectionConfirmedText, { color: palette.text }]}>
                  Inspección previa aprobada (Toca para ver)
                </Text>
              </Pressable>
            ) : null}

            {/* Technician Card */}
            {tech ? (
              <View
                style={[
                  styles.techCard,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.primary,
                  },
                ]}
              >
                <Text style={[styles.techCardLabel, { color: palette.textSecondary }]}>
                  TÉCNICO ASIGNADO
                </Text>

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
                        {(tech.full_name || 'T').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.flexOne}>
                    <Text style={[styles.techName, { color: palette.text }]}>
                      {tech.full_name || 'Técnico'}
                    </Text>
                    <View style={styles.badgesRow}>
                      <View
                        style={[
                          styles.ratingBadge,
                          { backgroundColor: palette.surface, borderColor: palette.border },
                        ]}
                      >
                        <Ionicons
                          name="star"
                          size={12}
                          color={isDark ? COLORS.amber : COLORS.primary}
                        />
                        <Text style={[styles.ratingText, TABULAR_NUMS, { color: palette.text }]}>
                          {Number(tech.average_rating || 5).toFixed(1)}
                        </Text>
                      </View>
                      <View style={styles.verifiedBadge}>
                        <Ionicons name="shield-checkmark" size={13} color={accentFg} />
                        <Text style={[styles.verifiedText, { color: palette.textSecondary }]}>
                          Certificado ORVA
                        </Text>
                      </View>
                    </View>
                  </View>
                </View>

                <View style={styles.techActions}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.profileBtn,
                      pressed ? insetSurface : raisedSmSurface,
                      { borderColor: palette.border },
                    ]}
                    onPress={() =>
                      router.push(
                        `/(client)/tech-profile/${tech.id || service?.technician_id || ''}` as Href
                      )
                    }
                    accessibilityRole="button"
                    accessibilityLabel="Ver perfil del técnico"
                  >
                    <Text style={[styles.profileBtnText, { color: palette.text }]}>Perfil</Text>
                  </Pressable>

                  {tech.phone ? (
                    <Pressable
                      style={({ pressed }) => [
                        styles.profileBtn,
                        pressed ? insetSurface : raisedSmSurface,
                        { borderColor: palette.border },
                      ]}
                      onPress={() => Linking.openURL(`tel:${tech.phone}`).catch(() => {})}
                      accessibilityRole="button"
                      accessibilityLabel="Llamar al técnico"
                    >
                      <Ionicons name="call-outline" size={15} color={accentFg} />
                      <Text style={[styles.profileBtnText, { color: palette.text }]}>Llamar</Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    style={({ pressed }) => [
                      styles.callBtnFull,
                      pressed ? insetSurface : raisedSmSurface,
                      { borderColor: palette.border },
                    ]}
                    onPress={() => router.push(`/(client)/chat/${id ?? ''}` as Href)}
                    accessibilityRole="button"
                    accessibilityLabel="Abrir chat con técnico"
                  >
                    <StatusLed tone="violet" polarity={polarity} />
                    <Ionicons name="chatbubbles-outline" size={15} color={accentFg} />
                    <Text style={[styles.callBtnText, { color: palette.text }]}>Chat</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {isLive ? <ServiceProgressStepper status={currentStatus} showActiveBanner /> : null}

            <View style={styles.infoGrid}>
              <View
                style={[
                  styles.infoCard,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <View
                  style={[
                    styles.infoIconBox,
                    { backgroundColor: palette.surface, borderColor: palette.border },
                  ]}
                >
                  <Ionicons name="location-outline" size={18} color={accentFg} />
                </View>
                <View style={styles.flexOne}>
                  <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                    Ubicación del Servicio
                  </Text>
                  <Text style={[styles.infoValue, { color: palette.text }]} numberOfLines={2}>
                    {service?.service_address || 'Sin dirección'}
                  </Text>
                  {service?.service_city ? (
                    <Text style={[styles.infoSub, { color: palette.textSecondary }]}>
                      {service.service_city}
                    </Text>
                  ) : null}
                </View>
                {hasServiceCoords ? (
                  <Pressable
                    onPress={openInMaps}
                    accessibilityRole="button"
                    accessibilityLabel="Abrir coordenadas en mapa externo"
                    style={[
                      styles.mapsSmallBtn,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Ionicons name="navigate-outline" size={16} color={accentFg} />
                  </Pressable>
                ) : null}
              </View>

              {formattedPrice ? (
                <View
                  style={[
                    styles.infoCard,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                >
                  <View
                    style={[
                      styles.infoIconBox,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Ionicons name="cash-outline" size={18} color={accentFg} />
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                      Inversión Estimada
                    </Text>
                    <Text style={[styles.infoValue, TABULAR_NUMS, styles.monoText, { color: palette.text }]}>
                      {formattedPrice}
                    </Text>
                  </View>
                </View>
              ) : null}

              {service?.vehicle_plate ? (
                <View
                  style={[
                    styles.infoCard,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                >
                  <View
                    style={[
                      styles.infoIconBox,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <Ionicons name="car-outline" size={18} color={accentFg} />
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={[styles.infoLabel, { color: palette.textSecondary }]}>
                      Vehículo Registrado
                    </Text>
                    <Text style={[styles.infoValue, { color: palette.text }]}>
                      {service.vehicle_type} {service.vehicle_model}
                    </Text>
                    <Text style={[styles.infoSub, TABULAR_NUMS, styles.monoText, { color: palette.textSecondary }]}>
                      Placa: {service.vehicle_plate}
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>

            {service?.vehicle_photo_url ? (
              <Image
                source={{
                  uri: service.vehicle_photo_url.startsWith('http')
                    ? service.vehicle_photo_url
                    : `${staticUrl}${service.vehicle_photo_url}`,
                }}
                style={[styles.vehiclePhoto, { borderColor: palette.border }]}
                accessibilityLabel="Foto del vehículo registrado"
              />
            ) : null}

            {/* Dispatch Radar Card */}
            {['pending', 'quoted'].includes(currentStatus) ? (
              <View
                style={[
                  styles.clientRadarCard,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor:
                      service?.service_type === 'vehicle_recovery'
                        ? COLORS.red
                        : COLORS.primary,
                  },
                ]}
              >
                <View style={styles.clientRadarHeader}>
                  <View
                    style={[
                      styles.clientRadarIconWrap,
                      {
                        backgroundColor: palette.bgFlat,
                        borderColor:
                          service?.service_type === 'vehicle_recovery'
                            ? COLORS.red
                            : palette.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name={
                        service?.service_type === 'vehicle_recovery'
                          ? 'alert-circle-outline'
                          : 'radio-outline'
                      }
                      size={18}
                      color={
                        service?.service_type === 'vehicle_recovery' ? COLORS.red : accentFg
                      }
                    />
                  </View>
                  <View style={styles.flexOne}>
                    <View style={styles.clientRadarBadgeRow}>
                      <Text
                        style={[
                          styles.clientRadarBadge,
                          TABULAR_NUMS,
                          { color: palette.text },
                        ]}
                      >
                        {service?.service_type === 'vehicle_recovery'
                          ? 'REACCIÓN INMEDIATA 24/7'
                          : 'DESPACHO EN VIVO'}
                      </Text>
                      <View
                        style={[
                          styles.waveTag,
                          { backgroundColor: palette.surface, borderColor: palette.border },
                        ]}
                      >
                        <Text style={[styles.clientRadarWaveText, TABULAR_NUMS, { color: palette.text }]}>
                          OLAS V2
                        </Text>
                      </View>
                    </View>
                    <Text style={[styles.clientRadarTitle, { color: palette.text }]}>
                      {service?.service_type === 'vehicle_recovery'
                        ? 'Contactando Unidades de Emergencia'
                        : 'Localizando Especialista Óptimo'}
                    </Text>
                  </View>
                </View>
                <Text style={[styles.clientRadarDesc, { color: palette.textSecondary }]}>
                  {service?.service_type === 'vehicle_recovery'
                    ? 'Prioridad crítica: despachando patrullas y técnicos motorizados en menos de 5 km.'
                    : 'Evaluando proximidad satelital, calificación técnica y disponibilidad en tiempo real.'}
                </Text>
              </View>
            ) : null}

            {/* Pending Actions */}
            {currentStatus === 'pending' ? (
              <View style={styles.actionGroup}>
                <NeuButton
                  label="VER COTIZACIONES DISPONIBLES →"
                  icon="pricetags-outline"
                  tone="surface"
                  ledTone="violet"
                  onPress={() => router.push(`/(client)/quotations/${id ?? ''}` as Href)}
                />

                <Pressable
                  style={({ pressed }) => [
                    styles.actionButton,
                    {
                      backgroundColor: palette.bgFlat,
                      borderColor: palette.border,
                      borderLeftWidth: 3,
                      borderLeftColor: COLORS.red,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  onPress={handleCancelService}
                  accessibilityRole="button"
                  accessibilityLabel="Cancelar servicio"
                >
                  <Ionicons name="close-circle-outline" size={18} color={COLORS.red} />
                  <Text style={[styles.actionText, { color: palette.text }]}>
                    Cancelar servicio
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {/* Completed Actions */}
            {currentStatus === 'completed' ? (
              <View
                style={[
                  styles.completedBanner,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.amber,
                  },
                ]}
              >
                <View
                  style={[
                    styles.completedIconTile,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                >
                  <Ionicons name="checkmark-done-outline" size={24} color={accentFg} />
                </View>
                <Text style={[styles.completedTitle, { color: palette.text }]}>
                  Servicio finalizado por el técnico
                </Text>
                <Text style={[styles.completedSub, { color: palette.textSecondary }]}>
                  Confirma tu conformidad y califica el servicio para cerrar el ticket.
                </Text>
                <NeuButton
                  label="CONFIRMAR CONFORMIDAD Y CALIFICAR →"
                  icon="star-outline"
                  tone="surface"
                  ledTone="amber"
                  style={styles.mt14Full}
                  onPress={() => setConfirmModalMode('completion')}
                />
              </View>
            ) : null}

            {['completed', 'confirmed'].includes(currentStatus) ? (
              <View
                style={[
                  styles.completedBanner,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.primary,
                    marginTop: 10,
                  },
                ]}
              >
                {currentStatus === 'confirmed' ? (
                  <>
                    <View
                      style={[
                        styles.completedIconTile,
                        { backgroundColor: palette.bgFlat, borderColor: palette.border },
                      ]}
                    >
                      <Ionicons name="shield-checkmark" size={22} color={accentFg} />
                    </View>
                    <Text style={[styles.completedTitle, { color: palette.text }]}>
                      Servicio Confirmado
                    </Text>
                    <Text style={[styles.completedSub, { color: palette.textSecondary }]}>
                      Gracias por confiar en ORVA.
                    </Text>
                  </>
                ) : null}

                {(() => {
                  const hasActiveWarranty =
                    service?.warranty_status === 'active' ||
                    (service?.warranty_days_left ?? 30) > 0;
                  const hasExpiredWarranty =
                    service?.warranty_status === 'expired' || service?.warranty_days_left === 0;

                  if (hasActiveWarranty) {
                    return (
                      <View
                        style={[
                          styles.clientWarrantyCard,
                          {
                            backgroundColor: palette.surface,
                            borderColor: palette.border,
                            borderLeftColor: COLORS.primary,
                          },
                        ]}
                      >
                        <Ionicons name="shield-checkmark" size={20} color={accentFg} />
                        <View style={styles.flexOne}>
                          <Text style={[styles.clientWarrantyTitle, { color: palette.text }]}>
                            Garantía de Satisfacción Activa
                          </Text>
                          <Text
                            style={[
                              styles.clientWarrantySub,
                              TABULAR_NUMS,
                              { color: palette.textSecondary },
                            ]}
                          >
                            Tu servicio cuenta con {service?.warranty_days_left ?? 30} días
                            restantes de respaldo técnico garantizado por ORVA.
                          </Text>
                        </View>
                      </View>
                    );
                  }
                  if (hasExpiredWarranty) {
                    return (
                      <View
                        style={[
                          styles.clientWarrantyCard,
                          { backgroundColor: palette.surface, borderColor: palette.border },
                        ]}
                      >
                        <Ionicons name="shield-outline" size={20} color={palette.textSecondary} />
                        <View style={styles.flexOne}>
                          <Text style={[styles.clientWarrantyTitle, { color: palette.text }]}>
                            Garantía de 30 días Finalizada
                          </Text>
                          <Text style={[styles.clientWarrantySub, { color: palette.textSecondary }]}>
                            El periodo de cobertura técnica post-servicio ha concluido.
                          </Text>
                        </View>
                      </View>
                    );
                  }
                  return null;
                })()}

                {service?.pdf_url ? (
                  <View
                    style={[
                      styles.clientInvoiceCard,
                      { backgroundColor: palette.surface, borderColor: palette.border },
                    ]}
                  >
                    <View style={styles.rowCenterGap10}>
                      <View
                        style={[
                          styles.clientInvoiceIconBox,
                          { backgroundColor: palette.bgFlat, borderColor: palette.border },
                        ]}
                      >
                        <Ionicons name="receipt-outline" size={18} color={accentFg} />
                      </View>
                      <View style={styles.flexOne}>
                        <Text style={[styles.clientInvoiceTitle, { color: palette.text }]}>
                          Factura Electrónica DIAN
                        </Text>
                        <Text
                          style={[
                            styles.clientInvoiceSub,
                            TABULAR_NUMS,
                            styles.monoText,
                            { color: palette.textSecondary },
                          ]}
                        >
                          {service.invoice_number ? `Factura N° ${service.invoice_number} · ` : ''}
                          Documento oficial de tu servicio
                        </Text>
                      </View>
                    </View>
                    <NeuButton
                      label="DESCARGAR FACTURA PDF →"
                      icon="download-outline"
                      tone="surface"
                      ledTone="violet"
                      onPress={() => safeOpenHttpsUrl(service.pdf_url)}
                    />
                  </View>
                ) : null}

                {canRate ? (
                  <NeuButton
                    label="CALIFICAR SERVICIO →"
                    icon="star"
                    tone="surface"
                    ledTone="amber"
                    style={styles.mt12Full}
                    onPress={() => setShowRating(true)}
                  />
                ) : null}

                {alreadyRated ? (
                  <View style={styles.alreadyRatedRow}>
                    <Ionicons name="checkmark-circle" size={16} color={accentFg} />
                    <Text style={[styles.alreadyRatedText, { color: palette.text }]}>
                      Ya calificaste este servicio
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Support Button */}
            <Pressable
              style={({ pressed }) => [
                styles.supportBtnInner,
                {
                  backgroundColor: palette.bgFlat,
                  borderColor: palette.border,
                  borderLeftColor: COLORS.primary,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
              onPress={() =>
                Linking.openURL(
                  'https://wa.me/573052156601?text=' +
                    encodeURIComponent('Hola, necesito ayuda con mi servicio #' + (id ?? ''))
                ).catch(() => {})
              }
              accessibilityRole="button"
              accessibilityLabel="Contactar soporte en vivo por WhatsApp"
            >
              <Ionicons name="logo-whatsapp" size={20} color={accentFg} />
              <View style={styles.flexOne}>
                <Text style={[styles.supportBtnTitle, { color: palette.text }]}>
                  ¿Requieres soporte en vivo?
                </Text>
                <Text style={[styles.supportBtnSub, { color: palette.textSecondary }]}>
                  Chatea con la central de operaciones
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.textSecondary} />
            </Pressable>
          </ScrollView>
        )}
      </View>

      {confirmModalMode && service ? (
        <ServiceConfirmationSheet
          visible={Boolean(confirmModalMode)}
          mode={confirmModalMode}
          service={service}
          onClose={() => setConfirmModalMode(null)}
          onSuccess={(updated?: ServiceUpdatePatch) => {
            if (updated) {
              setService((prev) =>
                prev
                  ? {
                      ...prev,
                      ...(updated.service || updated),
                      status:
                        updated.status ||
                        (confirmModalMode === 'completion' ? 'confirmed' : prev.status),
                    }
                  : prev
              );
            }
            loadService();
          }}
        />
      ) : null}

      <RatingModal
        visible={showRating}
        techName={tech?.full_name?.split(' ')[0]}
        onClose={() => setShowRating(false)}
        onSubmit={async (rating, comment) => {
          const res = await fetchWithAuth(`/ratings/services/${id ?? ''}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rating, comment: comment || null }),
          });
          if (!res.ok) {
            const errData = await res.json().catch(() => null);
            throw new Error(errData?.detail || 'No se pudo enviar la calificación');
          }
          setShowRating(false);
          setCanRate(false);
          setAlreadyRated(true);
          Alert.alert('Gracias', 'Tu calificación ha sido enviada.');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  rowCenterGap10: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  monoText: { fontFamily: MONO_FONT, ...TABULAR_NUMS },
  container: { flex: 1 },
  fullscreenMap: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  loadingText: { marginTop: 12, fontSize: 13, fontWeight: '600' },

  topControlBar: {
    position: 'absolute',
    left: SPACING.md,
    right: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 20,
  },
  floatingRoundBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  floatingActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  floatingActionText: {
    fontSize: 12,
    fontWeight: '700',
  },

  etaOverlay: {
    position: 'absolute',
    left: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    borderLeftWidth: 3,
    zIndex: 15,
  },
  etaText: { fontSize: 12, fontWeight: '800', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  etaDivider: { fontSize: 12 },
  etaDistance: { fontSize: 11, fontFamily: MONO_FONT, ...TABULAR_NUMS },

  trackingOverlay: {
    position: 'absolute',
    right: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    borderLeftWidth: 3,
    zIndex: 15,
  },
  trackingOverlayText: { fontSize: 11, fontWeight: '700' },

  liveTrackingBadge: {
    position: 'absolute',
    left: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    zIndex: 15,
  },
  liveTrackingText: { fontSize: 10, fontWeight: '800', fontFamily: MONO_FONT, ...TABULAR_NUMS, letterSpacing: 0.5 },

  legendOverlay: {
    position: 'absolute',
    right: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    zIndex: 15,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontSize: 10, fontWeight: '700' },

  slideSheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: RADIUS.md,
    borderTopRightRadius: RADIUS.md,
    borderWidth: 1,
    borderBottomWidth: 0,
    zIndex: 30,
  },
  slideSheetCollapsed: {
    height: 156,
    paddingHorizontal: SPACING.md,
  },
  slideSheetExpanded: {
    height: SCREEN_HEIGHT * 0.76,
    paddingHorizontal: SPACING.md,
  },
  dragHandleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  dragHandlePill: {
    width: 38,
    height: 4,
    borderRadius: RADIUS.sharp,
  },

  collapsedContent: {
    flex: 1,
    justifyContent: 'center',
  },
  collapsedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  collapsedBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  miniStatusLabel: { fontSize: 11, fontWeight: '800' },
  miniLiveTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  miniLiveText: {
    color: COLORS.onAmber,
    fontSize: 9,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  miniInspectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  miniInspectText: { fontSize: 10, fontWeight: '800', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  collapsedTitle: { fontSize: 15, fontWeight: '800' },
  collapsedDate: { fontSize: 11, fontFamily: MONO_FONT, ...TABULAR_NUMS, marginTop: 2 },
  expandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  expandBtnText: { fontSize: 12, fontWeight: '700' },

  expandedScrollView: { flex: 1 },
  expandedHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  minimizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  minimizeText: { fontSize: 12, fontWeight: '700' },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  statusBannerLabel: { fontSize: 12, fontWeight: '800' },
  title: { fontSize: 18, fontWeight: '800', marginBottom: 8 },
  description: {
    fontSize: 13,
    fontStyle: 'italic',
    lineHeight: 19,
    marginBottom: 14,
    borderLeftWidth: 3,
    paddingLeft: 10,
  },
  scheduledBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
    padding: 12,
    marginBottom: 12,
  },
  scheduledLabel: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 0.8,
  },
  scheduledValue: { fontSize: 13, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS, marginTop: 2 },
  suppliesRef: { fontSize: 12, marginTop: 2 },

  techCard: {
    borderRadius: RADIUS.md,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  techCardLabel: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 1,
    marginBottom: 10,
  },
  techRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  techAvatar: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
  },
  techInitial: { fontSize: 18, fontWeight: '800' },
  techName: { fontSize: 15, fontWeight: '800', marginBottom: 4 },
  badgesRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  ratingText: { fontSize: 11, fontWeight: '700', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verifiedText: { fontSize: 11, fontWeight: '600' },
  techActions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  profileBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBtnText: { fontSize: 12, fontWeight: '700' },
  callBtnFull: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  callBtnText: { fontSize: 12, fontWeight: '700' },

  mt14Full: { marginTop: 14, width: '100%' },
  mt12Full: { marginTop: 12, width: '100%' },

  infoGrid: { gap: 8, marginBottom: 12 },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
  },
  infoIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  infoLabel: { fontSize: 11, fontWeight: '600', marginBottom: 2 },
  infoValue: { fontSize: 13, fontWeight: '700' },
  infoSub: { fontSize: 11, marginTop: 2 },
  mapsSmallBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  vehiclePhoto: {
    width: '100%',
    height: 160,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 12,
  },

  actionGroup: { gap: 10, marginBottom: 14 },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  actionText: { fontSize: 13, fontWeight: '700' },

  completedBanner: {
    alignItems: 'center',
    padding: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 3,
    marginBottom: 12,
  },
  completedIconTile: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  completedTitle: { fontSize: 17, fontWeight: '800', textAlign: 'center' },
  completedSub: { fontSize: 12, textAlign: 'center', marginTop: 4, lineHeight: 18 },

  inspectionCard: {
    borderRadius: RADIUS.md,
    padding: 14,
    borderWidth: 1,
    borderLeftWidth: 3,
    marginBottom: 12,
  },
  inspectionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  inspectionIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inspectionCardTitle: { fontSize: 14, fontWeight: '700' },
  inspectionCardSub: { fontSize: 12, marginTop: 2 },
  inspectionActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  inspectionActionText: { fontSize: 13, fontWeight: '700' },
  inspectionConfirmedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    borderLeftWidth: 3,
    marginBottom: 12,
  },
  inspectionConfirmedText: { fontSize: 12, fontWeight: '600' },

  supportBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 56,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderLeftWidth: 3,
    marginTop: 4,
    marginBottom: 14,
  },
  supportBtnTitle: { fontSize: 13, fontWeight: '700' },
  supportBtnSub: { fontSize: 11, marginTop: 1 },

  clientWarrantyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
    padding: 12,
    marginTop: 12,
    width: '100%',
  },
  clientWarrantyTitle: { fontSize: 13, fontWeight: '700' },
  clientWarrantySub: {
    fontSize: 12,
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    marginTop: 2,
    lineHeight: 17,
  },

  clientInvoiceCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: 14,
    marginTop: 12,
    width: '100%',
    gap: 12,
  },
  clientInvoiceIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  clientInvoiceTitle: { fontSize: 14, fontWeight: '700' },
  clientInvoiceSub: { fontSize: 11, marginTop: 2 },

  alreadyRatedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  alreadyRatedText: { fontSize: 12, fontWeight: '700' },

  clientRadarCard: {
    marginBottom: 14,
    padding: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  clientRadarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  clientRadarIconWrap: {
    width: 38,
    height: 38,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientRadarBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 3,
  },
  clientRadarBadge: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 0.5,
  },
  waveTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  clientRadarWaveText: { fontSize: 9, fontWeight: '800', fontFamily: MONO_FONT, ...TABULAR_NUMS },
  clientRadarTitle: { fontSize: 14, fontWeight: '800' },
  clientRadarDesc: { fontSize: 12, lineHeight: 18 },
});
