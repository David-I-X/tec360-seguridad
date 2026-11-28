import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NeuIcon, StatusLed, type LedTone } from '@/components/neu';
import {
  COLORS,
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
} from '@/constants/theme';
import { fetchWithAuth } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';

type IconName = keyof typeof Ionicons.glyphMap;
type FilterKey = 'all' | 'completed' | 'cancelled';

interface HistoryServiceItem {
  id: string;
  title: string;
  status: string;
  service_type?: string;
  service_city?: string;
  created_at?: string;
  warranty_status?: string;
  warranty_days_left?: number | null;
  factus_bill_number?: string | null;
}

const typeIconMap: Record<string, { icon: IconName; tone: LedTone }> = {
  camera_installation: { icon: 'videocam-outline', tone: 'violet' },
  camera_maintenance: { icon: 'videocam-outline', tone: 'violet' },
  alarm_installation: { icon: 'notifications-outline', tone: 'amber' },
  alarm_maintenance: { icon: 'notifications-outline', tone: 'amber' },
  gps_installation: { icon: 'radio-outline', tone: 'violet' },
  gps_maintenance: { icon: 'radio-outline', tone: 'violet' },
  oil_change: { icon: 'water-outline', tone: 'amber' },
  tire_change: { icon: 'disc-outline', tone: 'amber' },
  battery_service: { icon: 'battery-charging-outline', tone: 'violet' },
  brake_service: { icon: 'hand-left-outline', tone: 'red' },
  chain_kit_service: { icon: 'link-outline', tone: 'violet' },
  spark_bulbs_wipers: { icon: 'flash-outline', tone: 'amber' },
  vehicle_recovery: { icon: 'shield-half-outline', tone: 'red' },
  other: { icon: 'construct-outline', tone: 'neutral' },
};

export default function HistoryScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, polarity, isDark } = useAppTheme();
  const [services, setServices] = useState<HistoryServiceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');

  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';
  const accentFg = isDark ? palette.text : palette.primary;

  const load = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/services?page_size=50');
      if (!res.ok) return;
      const data = await res.json();
      const list: unknown = data.services || data.items || [];
      const historyList = (Array.isArray(list) ? (list as HistoryServiceItem[]) : []).filter((s) =>
        ['completed', 'confirmed', 'cancelled'].includes(s.status)
      );
      setServices(historyList);
    } catch (e: unknown) {
      console.error(e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  const filtered = services.filter((s) => {
    if (filter === 'all') return true;
    if (filter === 'completed') return ['completed', 'confirmed'].includes(s.status);
    if (filter === 'cancelled') return s.status === 'cancelled';
    return true;
  });

  const filters: { key: FilterKey; label: string }[] = [
    { key: 'all', label: `Todos (${services.length})` },
    { key: 'completed', label: 'Completados' },
    { key: 'cancelled', label: 'Cancelados' },
  ];

  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;

  const renderServiceCard = ({ item }: { item: HistoryServiceItem }) => {
    const isCompleted = ['completed', 'confirmed'].includes(item.status);
    const isCancelled = item.status === 'cancelled';
    const date = item.created_at
      ? new Date(item.created_at).toLocaleDateString('es-CO', {
          day: '2-digit',
          month: 'short',
        })
      : '';
    const hasActiveWarranty =
      isCompleted && (item.warranty_status === 'active' || (item.warranty_days_left ?? 30) > 0);
    const hasExpiredWarranty =
      isCompleted && (item.warranty_status === 'expired' || item.warranty_days_left === 0);
    const typeCfg = typeIconMap[item.service_type || 'other'] || typeIconMap.other;

    return (
      <View
        style={[
          styles.serviceCard,
          raisedCardStyle,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderLeftColor: isCancelled ? COLORS.red : COLORS.primary,
          },
        ]}
      >
        <Pressable
          style={({ pressed }) => [styles.cardRow, { opacity: pressed ? 0.85 : 1 }]}
          onPress={() => router.push(`/(client)/service/${item.id}` as Href)}
          accessibilityRole="button"
          accessibilityLabel={`${item.title}, ${isCancelled ? 'Cancelado' : 'Completado'}`}
        >
          <NeuIcon
            name={typeCfg.icon}
            color={palette.text}
            size={42}
            inset
            polarity={polarity}
          />
          <View style={styles.cardContent}>
            <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={1}>
              {item.title}
            </Text>
            <View style={styles.cardMeta}>
              <Text style={[styles.metaText, { color: palette.textSecondary }]} numberOfLines={1}>
                {item.service_city || 'Medellín'}
              </Text>
              {date ? (
                <Text
                  style={[styles.metaDateText, TABULAR_NUMS, { color: palette.textSecondary }]}
                >
                  · {date}
                </Text>
              ) : null}
            </View>
          </View>
          <View
            style={[
              styles.statusBadge,
              isCancelled
                ? {
                    backgroundColor: palette.bgFlat,
                    borderColor: COLORS.red,
                  }
                : {
                    backgroundColor: COLORS.primary,
                    borderColor: accentBorder,
                  },
            ]}
          >
            {isCancelled ? <StatusLed tone="red" polarity={polarity} /> : null}
            <Text
              style={[
                styles.statusText,
                { color: isCancelled ? palette.text : COLORS.onPrimary },
              ]}
            >
              {isCancelled ? 'Cancelado' : 'Completado'}
            </Text>
          </View>
        </Pressable>

        {isCompleted ? (
          <View style={[styles.bottomCardRow, { borderTopColor: palette.border }]}>
            {hasActiveWarranty ? (
              <View
                style={[
                  styles.warrantyBadge,
                  {
                    backgroundColor: palette.bgFlat,
                    borderColor: palette.border,
                    borderLeftColor: COLORS.primary,
                  },
                ]}
              >
                <Ionicons name="shield-checkmark" size={13} color={accentFg} />
                <Text style={[styles.warrantyText, TABULAR_NUMS, { color: palette.text }]}>
                  Garantía activa ({item.warranty_days_left ?? 30}d)
                </Text>
              </View>
            ) : null}
            {hasExpiredWarranty ? (
              <View
                style={[
                  styles.warrantyBadge,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <Ionicons name="shield-outline" size={13} color={palette.textSecondary} />
                <Text style={[styles.warrantyText, { color: palette.textSecondary }]}>
                  Garantía vencida
                </Text>
              </View>
            ) : null}
            {item.factus_bill_number ? (
              <Pressable
                style={({ pressed }) => [
                  styles.invoiceBtn,
                  {
                    backgroundColor: COLORS.primary,
                    borderColor: accentBorder,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                onPress={() =>
                  Linking.openURL(
                    `https://api.factus.com.co/v1/bills/download-pdf/${item.factus_bill_number}`
                  )
                }
                accessibilityRole="button"
                accessibilityLabel={`Descargar factura DIAN ${item.factus_bill_number}`}
              >
                <Ionicons name="receipt-outline" size={14} color={COLORS.onPrimary} />
                <Text style={[styles.invoiceBtnText, { color: COLORS.onPrimary }]}>
                  Factura DIAN
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.bg, paddingTop: Math.max(insets.top, 16) + 12 },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Historial</Text>
        <View
          style={[
            styles.countWell,
            { backgroundColor: palette.bgFlat, borderColor: palette.border },
          ]}
        >
          <Text style={[styles.headerCount, TABULAR_NUMS, { color: palette.text }]}>
            {filtered.length}
          </Text>
        </View>
      </View>

      {/* Filter Row */}
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          accessibilityRole="tablist"
          accessibilityLabel="Filtrar historial de servicios"
        >
          {filters.map((f) => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                style={({ pressed }) => [
                  styles.filterChip,
                  {
                    backgroundColor: active ? COLORS.primary : palette.surface,
                    borderColor: active ? accentBorder : palette.border,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                onPress={() => setFilter(f.key)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={f.label}
              >
                <Text
                  style={[
                    styles.filterText,
                    TABULAR_NUMS,
                    { color: active ? COLORS.onPrimary : palette.text },
                  ]}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* List */}
      <FlatList
        data={filtered}
        renderItem={renderServiceCard}
        keyExtractor={(item) => item.id?.toString()}
        contentContainerStyle={{ paddingBottom: DOCK_CLEARANCE, paddingHorizontal: 20 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={accentFg}
            colors={[accentFg]}
            progressBackgroundColor={palette.surface}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <NeuIcon
              name="archive-outline"
              color={palette.textSecondary}
              size={64}
              inset
              polarity={polarity}
            />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>Sin historial</Text>
            <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
              Aún no tienes servicios completados en esta sección.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  headerTitle: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  countWell: {
    minWidth: 36,
    height: 30,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCount: { fontSize: 13, fontWeight: '800', fontFamily: MONO_FONT },
  filterContainer: { marginBottom: 14 },
  filterRow: { paddingHorizontal: 20, gap: 8 },
  filterChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterText: { fontSize: 12, fontWeight: '700', fontFamily: MONO_FONT },

  serviceCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 14,
    marginBottom: 12,
  },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardContent: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  cardMeta: { flexDirection: 'row', gap: 6, marginTop: 4 },
  metaText: { fontSize: 12 },
  metaDateText: { fontSize: 12, fontFamily: MONO_FONT },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  statusText: { fontSize: 11, fontWeight: '700' },

  bottomCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  warrantyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderLeftWidth: 3,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: RADIUS.sharp,
  },
  warrantyText: { fontSize: 11, fontWeight: '600', fontFamily: MONO_FONT },
  invoiceBtn: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  invoiceBtnText: { fontSize: 12, fontWeight: '700' },

  emptyContainer: { alignItems: 'center', paddingTop: 60, gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 12 },
  emptySubtitle: { fontSize: 14, textAlign: 'center', maxWidth: 260, lineHeight: 20 },
});
