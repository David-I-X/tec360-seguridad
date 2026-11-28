import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FleetMarker, TecMapView } from '@/components/map';
import { NeuButton, StatusLed, type LedTone } from '@/components/neu';
import {
  COLORS,
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { API_URL, fetchWithAuth } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { getServiceStatusMeta, type ServiceStatusMeta } from '@/lib/status-meta';
import { useAppTheme } from '@/lib/theme-context';

type IconName = keyof typeof Ionicons.glyphMap;
type StatusFilter = 'all' | 'active' | 'quoted' | 'completed';
type ViewMode = 'cards' | 'map';

interface ServiceTechnicianSummary {
  full_name?: string;
  avatar_url?: string | null;
  average_rating?: number | null;
}

interface ClientServiceItem {
  id: string;
  title: string;
  description?: string;
  status: string;
  service_type?: string;
  service_city?: string;
  service_address?: string;
  service_lat?: number;
  service_lon?: number;
  estimated_price?: number | null;
  scheduled_date?: string | null;
  requested_date?: string | null;
  created_at?: string | null;
  technician?: ServiceTechnicianSummary | null;
}

const serviceTypeConfigs: Record<string, { label: string; icon: IconName }> = {
  gps_installation: { label: 'Instalación GPS Satelital', icon: 'radio-outline' },
  gps_maintenance: { label: 'Mantenimiento GPS', icon: 'radio-outline' },
  camera_installation: { label: 'Instalación Dashcam HD', icon: 'videocam-outline' },
  camera_maintenance: { label: 'Mantenimiento Dashcam', icon: 'videocam-outline' },
  alarm_installation: { label: 'Instalación de Alarma', icon: 'notifications-outline' },
  alarm_maintenance: { label: 'Mantenimiento de Alarma', icon: 'notifications-outline' },
  oil_change: { label: 'Cambio de Aceite y Filtro', icon: 'water-outline' },
  tire_change: { label: 'Cambio / Desvare de Llantas', icon: 'disc-outline' },
  battery_service: { label: 'Batería (Inicio / Cambio)', icon: 'battery-charging-outline' },
  brake_service: { label: 'Pastillas y Ajuste Frenos', icon: 'hand-left-outline' },
  chain_kit_service: { label: 'Kit de Arrastre / Cadena', icon: 'link-outline' },
  spark_bulbs_wipers: { label: 'Vehículo no enciende', icon: 'flash-outline' },
  vehicle_recovery: { label: 'Equipo de Reacción', icon: 'shield-half-outline' },
  other: { label: 'Servicio Técnico', icon: 'construct-outline' },
};

const ACTIVE_STATUSES = ['assigned', 'en_route', 'arrived', 'in_progress'];

function formatServiceDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '';
    const day = d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' });
    const time = d.toLocaleTimeString('es-CO', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    return `${day} · ${time}`;
  } catch {
    return '';
  }
}

export default function ServicesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { palette, polarity, isDark } = useAppTheme();

  const [services, setServices] = useState<ClientServiceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<ViewMode>('cards');
  const [selectedMapService, setSelectedMapService] = useState<ClientServiceItem | null>(null);

  const staticUrl = API_URL.replace(/\/api\/?$/, '');
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const loadServices = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/services?page_size=100');
      if (res.ok) {
        const data = await res.json();
        const list: unknown = data.services || data.items || [];
        setServices(Array.isArray(list) ? (list as ClientServiceItem[]) : []);
      }
    } catch (e: unknown) {
      console.error('[Services] Error al cargar servicios:', e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  const onRefresh = () => {
    setRefreshing(true);
    loadServices();
  };

  const filteredServices = useMemo(() => {
    return services.filter((service) => {
      if (statusFilter === 'active' && !ACTIVE_STATUSES.includes(service.status)) {
        return false;
      }
      if (
        statusFilter === 'quoted' &&
        service.status !== 'quoted' &&
        service.status !== 'pending'
      ) {
        return false;
      }
      if (
        statusFilter === 'completed' &&
        service.status !== 'completed' &&
        service.status !== 'confirmed'
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const titleMatch = (service.title || '').toLowerCase().includes(query);
        const typeMatch = (service.service_type || '').toLowerCase().includes(query);
        const cityMatch = (service.service_city || '').toLowerCase().includes(query);
        const addressMatch = (service.service_address || '').toLowerCase().includes(query);
        const descMatch = (service.description || '').toLowerCase().includes(query);
        const techMatch = service.technician?.full_name?.toLowerCase().includes(query);
        return Boolean(
          titleMatch || typeMatch || cityMatch || addressMatch || descMatch || techMatch
        );
      }

      return true;
    });
  }, [services, statusFilter, searchQuery]);

  const activeCount = useMemo(
    () => services.filter((s) => ACTIVE_STATUSES.includes(s.status)).length,
    [services]
  );
  const quotedCount = useMemo(
    () => services.filter((s) => ['quoted', 'pending'].includes(s.status)).length,
    [services]
  );
  const completedCount = useMemo(
    () => services.filter((s) => ['completed', 'confirmed'].includes(s.status)).length,
    [services]
  );

  const liveMissionService = useMemo(
    () => services.find((s) => ACTIVE_STATUSES.includes(s.status)),
    [services]
  );

  const mapServices = useMemo(
    () =>
      filteredServices.filter(
        (s) =>
          typeof s.service_lat === 'number' &&
          typeof s.service_lon === 'number' &&
          (s.service_lat !== 0 || s.service_lon !== 0)
      ),
    [filteredServices]
  );

  const initialMapRegion = useMemo(() => {
    if (mapServices.length > 0) {
      return {
        latitude: mapServices[0].service_lat as number,
        longitude: mapServices[0].service_lon as number,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      };
    }
    return {
      latitude: 6.2442,
      longitude: -75.5636,
      latitudeDelta: 0.1,
      longitudeDelta: 0.1,
    };
  }, [mapServices]);

  const renderStatusPill = (cfg: ServiceStatusMeta) => {
    const isAmber = cfg.variant === 'amber';
    const isPrimary = cfg.variant === 'primary';
    const bg = isAmber ? COLORS.amber : palette.bgFlat;
    const fg = isAmber ? COLORS.onAmber : palette.text;
    const border = isAmber ? '#0B0B0D' : isPrimary ? palette.border : COLORS.red;

    return (
      <View
        style={[
          styles.statusBadge,
          { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: bg, borderColor: border },
        ]}
      >
        {isPrimary ? <StatusLed tone="violet" polarity={polarity} /> : null}
        <Text style={[styles.statusBadgeText, { color: fg }]}>{cfg.label}</Text>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
        <Text style={[styles.loadingText, { color: palette.textSecondary }]}>
          Conectando con enlace telemático...
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.bg, paddingTop: Math.max(insets.top, 10) + 6 },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.flexOne}>
          <View style={styles.headerTopBadge}>
            <StatusLed tone="violet" polarity={polarity} />
            <Text style={[styles.headerBadgeText, { color: accentFg }]}>ORVA LIVE</Text>
          </View>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Centro de Control</Text>
          <Text style={[styles.headerSubtitle, { color: palette.textSecondary }]}>
            Hola, {user?.full_name?.split(' ')[0] || 'Cliente'} · Monitoreo y servicios
          </Text>
        </View>
      </View>

      {/* Toolbar: Search + View Mode */}
      <View style={styles.toolbarContainer}>
        <View
          style={[
            styles.searchBox,
            { backgroundColor: palette.bgFlat, borderColor: palette.border },
          ]}
        >
          <Ionicons name="search" size={16} color={palette.textSecondary} style={styles.searchIcon} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Buscar servicio, técnico, ciudad..."
            placeholderTextColor={palette.textSecondary}
            style={[styles.searchInput, { color: palette.text }]}
            accessibilityLabel="Buscar servicio, técnico o ciudad"
          />
          {searchQuery.length > 0 ? (
            <Pressable
              onPress={() => setSearchQuery('')}
              style={styles.searchClearBtn}
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda"
            >
              <Ionicons name="close-circle" size={18} color={palette.textSecondary} />
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.viewModeToggle,
            { backgroundColor: palette.bgFlat, borderColor: palette.border },
          ]}
          accessibilityRole="tablist"
          accessibilityLabel="Modo de visualización de servicios"
        >
          <Pressable
            style={({ pressed }) => [
              styles.viewModeBtn,
              viewMode === 'cards' ? insetSurface : raisedSmSurface,
              pressed && insetSurface,
              viewMode === 'cards' && { borderLeftWidth: 3, borderLeftColor: accentFg },
            ]}
            onPress={() => setViewMode('cards')}
            accessibilityRole="tab"
            accessibilityState={{ selected: viewMode === 'cards' }}
            accessibilityLabel="Vista de lista"
          >
            <StatusLed tone={viewMode === 'cards' ? 'violet' : 'neutral'} polarity={polarity} />
            <Ionicons name="grid-outline" size={16} color={palette.text} />
            <Text style={[styles.viewModeText, { color: palette.text }]}>Lista</Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.viewModeBtn,
              viewMode === 'map' ? insetSurface : raisedSmSurface,
              pressed && insetSurface,
              viewMode === 'map' && { borderLeftWidth: 3, borderLeftColor: accentFg },
            ]}
            onPress={() => setViewMode('map')}
            accessibilityRole="tab"
            accessibilityState={{ selected: viewMode === 'map' }}
            accessibilityLabel={`Vista de mapa con ${mapServices.length} servicios`}
          >
            <StatusLed tone={viewMode === 'map' ? 'violet' : 'neutral'} polarity={polarity} />
            <Ionicons name="map-outline" size={16} color={palette.text} />
            <Text style={[styles.viewModeText, TABULAR_NUMS, { color: palette.text }]}>
              Mapa ({mapServices.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {/* HUD KPIs interactivos (Fusión Pareto: métricas + filtro único) */}
      <View
        style={styles.hudContainer}
        accessibilityRole="tablist"
        accessibilityLabel="Filtrar servicios por estado"
      >
        {(
          [
            {
              key: 'all' as StatusFilter,
              label: 'TODOS',
              count: services.length,
              led: 'neutral' as LedTone,
              accent: palette.border,
            },
            {
              key: 'active' as StatusFilter,
              label: 'EN VIVO',
              count: activeCount,
              led: 'amber' as LedTone,
              accent: isDark ? COLORS.amber : palette.text,
            },
            {
              key: 'quoted' as StatusFilter,
              label: 'COTIZ.',
              count: quotedCount,
              led: 'violet' as LedTone,
              accent: accentFg,
            },
            {
              key: 'completed' as StatusFilter,
              label: 'HECHOS',
              count: completedCount,
              led: 'violet' as LedTone,
              accent: accentFg,
            },
          ] as const
        ).map((kpi) => {
          const active = statusFilter === kpi.key;
          return (
            <Pressable
              key={kpi.key}
              onPress={() => setStatusFilter(kpi.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${kpi.label}: ${kpi.count} servicios`}
              style={({ pressed }) => [
                styles.hudCard,
                active ? insetSurface : raisedSmSurface,
                pressed && insetSurface,
                {
                  borderLeftColor: active ? kpi.accent : palette.border,
                },
              ]}
            >
              <View style={styles.hudHeaderRow}>
                <Text
                  style={[
                    styles.hudLabel,
                    { color: active ? palette.text : palette.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  {kpi.label}
                </Text>
                <StatusLed tone={active ? kpi.led : 'neutral'} polarity={polarity} />
              </View>
              <Text style={[styles.hudNumber, TABULAR_NUMS, { color: palette.text }]}>
                {kpi.count}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Content */}
      {viewMode === 'map' ? (
        <View style={styles.mapViewContainer}>
          <TecMapView
            style={styles.fullscreenMap}
            theme={polarity}
            initialRegion={initialMapRegion}
          >
            {mapServices.map((item) => {
              const cfg = getServiceStatusMeta(item.status);
              const isSelected = selectedMapService?.id === item.id;
              const safeMarkerColor =
                cfg.variant === 'amber'
                  ? isDark
                    ? COLORS.amber
                    : palette.text
                  : cfg.variant === 'primary'
                    ? accentFg
                    : COLORS.red;

              return (
                <Marker
                  key={item.id}
                  coordinate={{
                    latitude: item.service_lat as number,
                    longitude: item.service_lon as number,
                  }}
                  title={item.title}
                  onPress={() => setSelectedMapService(item)}
                >
                  <FleetMarker
                    color={safeMarkerColor}
                    isSelected={isSelected}
                    isDark={isDark}
                  />
                </Marker>
              );
            })}
          </TecMapView>

          {selectedMapService ? (
            <View
              style={[
                styles.mapFloatingCard,
                raisedCardStyle,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <View style={styles.mapFloatingHeader}>
                <View style={styles.flexOne}>
                  <Text style={[styles.mapFloatingTitle, { color: palette.text }]} numberOfLines={1}>
                    {selectedMapService.title}
                  </Text>
                  <Text
                    style={[styles.mapFloatingSub, { color: palette.textSecondary }]}
                    numberOfLines={1}
                  >
                    {selectedMapService.service_address ||
                      selectedMapService.service_city ||
                      'Sin dirección'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setSelectedMapService(null)}
                  style={[
                    styles.mapFloatingClose,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar ficha de servicio en mapa"
                >
                  <Ionicons name="close" size={18} color={palette.text} />
                </Pressable>
              </View>

              <View style={[styles.mapFloatingBottom, { borderTopColor: palette.border }]}>
                <View style={styles.mapFloatingStatus}>
                  <StatusLed
                    tone={getServiceStatusMeta(selectedMapService.status).ledTone}
                    polarity={polarity}
                  />
                  <Text style={[styles.miniStatusText, { color: palette.text }]}>
                    {getServiceStatusMeta(selectedMapService.status).label}
                  </Text>
                </View>

                <Pressable
                  onPress={() =>
                    router.push(`/(client)/service/${selectedMapService.id}` as Href)
                  }
                  style={({ pressed }) => [
                    styles.mapFloatingBtn,
                    raisedSmSurface,
                    pressed && insetSurface,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir servicio ${selectedMapService.title}`}
                >
                  <StatusLed tone="violet" polarity={polarity} />
                  <Text style={[styles.mapFloatingBtnText, { color: palette.text }]}>
                    Abrir Servicio →
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.mapHintBadge,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Ionicons name="information-circle-outline" size={14} color={palette.textSecondary} />
              <Text style={[styles.mapHintText, { color: palette.text }]}>
                Toca un marcador para inspeccionar el servicio
              </Text>
            </View>
          )}

          {!selectedMapService ? (
            <View
              style={[
                styles.mapLegend,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <View style={styles.mapLegendItem}>
                <StatusLed tone="amber" polarity={polarity} />
                <Text style={[styles.mapLegendLabel, { color: palette.text }]}>En Operación</Text>
              </View>
              <View style={styles.mapLegendItem}>
                <StatusLed tone="violet" polarity={polarity} />
                <Text style={[styles.mapLegendLabel, { color: palette.text }]}>Cotizado</Text>
              </View>
              <View style={styles.mapLegendItem}>
                <StatusLed tone="red" polarity={polarity} />
                <Text style={[styles.mapLegendLabel, { color: palette.text }]}>Alerta</Text>
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={filteredServices}
          keyExtractor={(item) => item.id?.toString()}
          contentContainerStyle={{ paddingBottom: DOCK_CLEARANCE, paddingHorizontal: SPACING.md }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={accentFg}
              colors={[accentFg]}
              progressBackgroundColor={palette.surface}
            />
          }
          ListHeaderComponent={
            liveMissionService ? (
              <Pressable
                style={({ pressed }) => [
                  styles.heroCard,
                  raisedCardStyle,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.border,
                    borderLeftColor: isDark ? COLORS.amber : palette.text,
                    opacity: pressed ? 0.9 : 1,
                  },
                ]}
                onPress={() =>
                  router.push(`/(client)/service/${liveMissionService.id}` as Href)
                }
                accessibilityRole="button"
                accessibilityLabel={`Operación en curso: ${liveMissionService.title}. Abrir telemetría en vivo`}
              >
                <View style={styles.heroTopRow}>
                  <View style={styles.heroPulseBadge}>
                    <StatusLed tone="amber" polarity={polarity} />
                    <Text style={[styles.heroPulseText, { color: palette.text }]}>
                      OPERACIÓN EN CURSO · ENLACE ACTIVO
                    </Text>
                  </View>
                  {renderStatusPill(getServiceStatusMeta(liveMissionService.status))}
                </View>

                <Text style={[styles.heroTitle, { color: palette.text }]} numberOfLines={1}>
                  {liveMissionService.title}
                </Text>

                <View style={styles.heroMetaRow}>
                  <View style={styles.heroMetaItem}>
                    <Ionicons name="location-outline" size={14} color={palette.textSecondary} />
                    <Text
                      style={[styles.heroMetaText, { color: palette.textSecondary }]}
                      numberOfLines={1}
                    >
                      {liveMissionService.service_address ||
                        liveMissionService.service_city ||
                        'Medellín, Colombia'}
                    </Text>
                  </View>

                  {liveMissionService.scheduled_date ? (
                    <View style={styles.heroMetaItem}>
                      <Ionicons name="time-outline" size={14} color={palette.textSecondary} />
                      <Text
                        style={[
                          styles.heroMetaText,
                          TABULAR_NUMS,
                          styles.monoDateText,
                          { color: palette.textSecondary },
                        ]}
                      >
                        {formatServiceDate(liveMissionService.scheduled_date)}
                      </Text>
                    </View>
                  ) : null}

                  {liveMissionService.technician?.full_name ? (
                    <View style={styles.heroMetaItem}>
                      <Ionicons name="person-outline" size={14} color={palette.textSecondary} />
                      <Text
                        style={[styles.heroMetaText, { color: palette.textSecondary }]}
                        numberOfLines={1}
                      >
                        {liveMissionService.technician.full_name}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.heroActionBtn,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                >
                  <StatusLed tone="violet" polarity={polarity} />
                  <Ionicons name="navigate" size={14} color={accentFg} />
                  <Text style={[styles.heroActionText, { color: palette.text }]}>
                    Abrir Telemetría en Vivo →
                  </Text>
                </View>
              </Pressable>
            ) : null
          }
          renderItem={({ item }) => {
            const isLive = ACTIVE_STATUSES.includes(item.status);
            const cfg = getServiceStatusMeta(item.status);
            const typeConfig =
              serviceTypeConfigs[item.service_type || 'other'] || serviceTypeConfigs.other;
            const dateStr = formatServiceDate(
              item.scheduled_date || item.requested_date || item.created_at
            );
            const formattedPrice = item.estimated_price
              ? `$${Number(item.estimated_price).toLocaleString('es-CO')}`
              : null;

            return (
              <Pressable
                style={({ pressed }) => [
                  styles.serviceCard,
                  raisedCardStyle,
                  {
                    backgroundColor: isLive ? palette.surfaceHigh : palette.surface,
                    borderColor: palette.border,
                    borderLeftColor: isLive
                      ? isDark
                        ? COLORS.amber
                        : palette.text
                      : item.status === 'cancelled'
                        ? COLORS.red
                        : accentFg,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
                onPress={() => router.push(`/(client)/service/${item.id}` as Href)}
                accessibilityRole="button"
                accessibilityLabel={`${item.title}, ${cfg.label}`}
              >
                <View style={styles.cardHeaderRow}>
                  <View
                    style={[
                      styles.typeIconBox,
                      { backgroundColor: palette.bgFlat, borderColor: palette.border },
                    ]}
                  >
                    <Ionicons name={typeConfig.icon} size={18} color={accentFg} />
                  </View>

                  <View style={styles.cardHeaderBadges}>
                    {isLive ? (
                      <View
                        style={[
                          styles.livePulsePill,
                          { backgroundColor: palette.bgFlat, borderColor: palette.border },
                        ]}
                      >
                        <StatusLed tone="amber" polarity={polarity} />
                        <Text style={[styles.livePulseText, { color: palette.text }]}>EN VIVO</Text>
                      </View>
                    ) : null}
                    {renderStatusPill(cfg)}
                  </View>
                </View>

                <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text
                  style={[styles.cardCategory, { color: palette.textSecondary }]}
                  numberOfLines={1}
                >
                  {typeConfig.label}
                </Text>

                <View style={styles.cardMetaBlock}>
                  <View style={styles.cardMetaItem}>
                    <Ionicons name="location-outline" size={13} color={palette.textSecondary} />
                    <Text
                      style={[styles.cardMetaText, { color: palette.textSecondary }]}
                      numberOfLines={1}
                    >
                      {item.service_address
                        ? `${item.service_address}${item.service_city ? `, ${item.service_city}` : ''}`
                        : item.service_city || 'Ubicación por definir'}
                    </Text>
                  </View>

                  <View style={styles.cardMetaItem}>
                    <Ionicons name="time-outline" size={13} color={palette.textSecondary} />
                    <Text
                      style={[
                        styles.cardMetaText,
                        TABULAR_NUMS,
                        styles.monoDateText,
                        { color: palette.textSecondary },
                      ]}
                    >
                      {dateStr || 'Fecha no programada'}
                    </Text>
                  </View>
                </View>

                <View style={[styles.cardMiddleRow, { borderTopColor: palette.border }]}>
                  {item.technician ? (
                    <View style={styles.techPreviewRow}>
                      {item.technician.avatar_url ? (
                        <Image
                          source={{
                            uri: item.technician.avatar_url.startsWith('http')
                              ? item.technician.avatar_url
                              : `${staticUrl}${item.technician.avatar_url}`,
                          }}
                          style={[styles.techAvatar, { borderColor: palette.border }]}
                          accessibilityLabel={`Foto de ${item.technician.full_name || 'técnico'}`}
                        />
                      ) : (
                        <View
                          style={[
                            styles.techInitialBox,
                            { backgroundColor: palette.bgFlat, borderColor: palette.border },
                          ]}
                        >
                          <Text style={[styles.techInitialText, { color: palette.text }]}>
                            {(item.technician.full_name || 'T').charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                      <View style={styles.flexOne}>
                        <Text
                          style={[styles.techNameText, { color: palette.text }]}
                          numberOfLines={1}
                        >
                          {item.technician.full_name}
                        </Text>
                        {item.technician.average_rating && item.technician.average_rating > 0 ? (
                          <View style={styles.techRatingRow}>
                            <Ionicons
                              name="star"
                              size={11}
                              color={isDark ? COLORS.amber : COLORS.primary}
                            />
                            <Text
                              style={[
                                styles.techRatingText,
                                TABULAR_NUMS,
                                { color: palette.textSecondary },
                              ]}
                            >
                              {Number(item.technician.average_rating).toFixed(1)}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                  ) : item.status === 'quoted' ? (
                    <View style={styles.noticeRow}>
                      <Ionicons name="document-text-outline" size={14} color={accentFg} />
                      <Text style={[styles.noticeText, { color: palette.text }]}>
                        Cotizaciones disponibles para revisar
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.noticeRow}>
                      <Ionicons name="radio-outline" size={14} color={palette.textSecondary} />
                      <Text style={[styles.noticeText, { color: palette.textSecondary }]}>
                        Buscando técnicos certificados en zona
                      </Text>
                    </View>
                  )}
                </View>

                <View style={[styles.cardBottomRow, { borderTopColor: palette.border }]}>
                  <View>
                    <Text style={[styles.cardPriceLabel, { color: palette.textSecondary }]}>
                      {formattedPrice ? 'PRECIO ESTIMADO' : 'COTIZACIÓN'}
                    </Text>
                    <Text style={[styles.cardPriceValue, TABULAR_NUMS, { color: palette.text }]}>
                      {formattedPrice || 'Por definir'}
                    </Text>
                  </View>

                  <View style={styles.cardCtaRow}>
                    <Text style={[styles.cardCtaText, { color: accentFg }]}>
                      {isLive
                        ? 'Telemetría →'
                        : item.status === 'quoted'
                          ? 'Cotizaciones →'
                          : 'Detalles →'}
                    </Text>
                  </View>
                </View>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <View
                style={[
                  styles.emptyIconTile,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <Ionicons name="clipboard-outline" size={30} color={accentFg} />
              </View>
              <Text style={[styles.emptyTitle, { color: palette.text }]}>
                {searchQuery ? 'Sin resultados' : 'No tienes servicios aquí'}
              </Text>
              <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
                {searchQuery
                  ? `No encontramos coincidencias para "${searchQuery}".`
                  : 'Comienza blindando tu vehículo con instalación de GPS satelital o dashcam.'}
              </Text>
              {searchQuery ? (
                <Pressable
                  style={({ pressed }) => [
                    styles.emptyBtn,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.border,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  onPress={() => setSearchQuery('')}
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda"
                >
                  <Text style={[styles.emptyBtnText, { color: palette.text }]}>
                    Limpiar búsqueda
                  </Text>
                </Pressable>
              ) : (
                <NeuButton
                  label="Solicitar mi primer servicio →"
                  icon="add-circle-outline"
                  ledTone="violet"
                  onPress={() => router.push('/(client)/new-service' as Href)}
                />
              )}
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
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

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    gap: 12,
  },
  headerTopBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  headerBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 1,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },

  toolbarContainer: {
    paddingHorizontal: SPACING.md,
    marginBottom: SPACING.sm,
    gap: SPACING.sm,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 4,
    minHeight: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 8,
  },
  searchClearBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewModeToggle: {
    flexDirection: 'row',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  viewModeBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  viewModeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },

  hudContainer: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.md,
    gap: 8,
    marginBottom: 12,
  },
  hudCard: {
    flex: 1,
    minHeight: 56,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 9,
  },
  hudHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  hudLabel: {
    fontSize: 9,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 0.5,
  },
  hudNumber: {
    fontSize: 18,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  monoDateText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },

  heroCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 14,
    marginBottom: 14,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
    gap: 8,
  },
  heroPulseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  heroPulseText: {
    fontSize: 10,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 0.4,
  },
  heroTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 8,
  },
  heroMetaRow: {
    gap: 4,
    marginBottom: 12,
  },
  heroMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroMetaText: {
    fontSize: 12,
    flex: 1,
  },
  heroActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  heroActionText: {
    fontSize: 12,
    fontWeight: '700',
  },

  serviceCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 14,
    marginBottom: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  typeIconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardHeaderBadges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  livePulsePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  livePulseText: {
    fontSize: 9,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  statusBadge: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  statusBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  cardCategory: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 10,
  },
  cardMetaBlock: {
    gap: 4,
    marginBottom: 10,
  },
  cardMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardMetaText: {
    fontSize: 12,
    flex: 1,
  },
  cardMiddleRow: {
    paddingTop: 8,
    borderTopWidth: 1,
    marginBottom: 10,
  },
  techPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  techAvatar: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  techInitialBox: {
    width: 26,
    height: 26,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  techInitialText: {
    fontSize: 11,
    fontWeight: '800',
  },
  techNameText: {
    fontSize: 12,
    fontWeight: '700',
  },
  techRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  techRatingText: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  noticeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  cardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
  },
  cardPriceLabel: {
    fontSize: 9,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    letterSpacing: 0.5,
  },
  cardPriceValue: {
    fontSize: 14,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    marginTop: 2,
  },
  cardCtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardCtaText: {
    fontSize: 12,
    fontWeight: '700',
  },

  mapViewContainer: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  mapFloatingCard: {
    position: 'absolute',
    bottom: DOCK_CLEARANCE + 8,
    left: SPACING.md,
    right: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 14,
  },
  mapFloatingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  mapFloatingTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  mapFloatingSub: {
    fontSize: 12,
    marginTop: 2,
  },
  mapFloatingClose: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapFloatingBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
  },
  mapFloatingStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  miniStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  mapFloatingBtn: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  mapFloatingBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  mapHintBadge: {
    position: 'absolute',
    bottom: DOCK_CLEARANCE + 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  mapHintText: {
    fontSize: 11,
    fontWeight: '600',
  },
  mapLegend: {
    position: 'absolute',
    bottom: DOCK_CLEARANCE - 10,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  mapLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  mapLegendLabel: {
    fontSize: 10,
    fontWeight: '700',
  },

  emptyContainer: {
    alignItems: 'center',
    paddingTop: 40,
    paddingHorizontal: SPACING.lg,
  },
  emptyIconTile: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 18,
    lineHeight: 19,
  },
  emptyBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 18,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  emptyBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
