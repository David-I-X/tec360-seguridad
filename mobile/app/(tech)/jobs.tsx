import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fetchWithAuth } from '@/lib/api';
import { safeOpenHttpsUrl } from '@/lib/safe-url';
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
import { type LedTone, NeuFlatReadout, NeuIcon, StatusLed } from '@/components/neu';

interface TechJobItem {
  id: string;
  title?: string;
  status: string;
  service_city?: string | null;
  service_address?: string | null;
  scheduled_date?: string | null;
  warranty_status?: string | null;
  warranty_days_left?: number | null;
  factus_bill_number?: string | number | null;
  technician_invoice_url?: string | null;
}

const STATUS_META: Record<string, { label: string; led: LedTone }> = {
  pending: { label: 'Pendiente', led: 'amber' },
  assigned: { label: 'Asignado', led: 'violet' },
  en_route: { label: 'En camino', led: 'violet' },
  arrived: { label: 'Llegó', led: 'amber' },
  in_progress: { label: 'En progreso', led: 'violet' },
  completed: { label: 'Completado', led: 'violet' },
  confirmed: { label: 'Completado', led: 'violet' },
  cancelled: { label: 'Cancelado', led: 'red' },
};

type JobFilter = 'all' | 'active' | 'completed' | 'warranty_active' | 'warranty_expired';

export default function TechJobsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';
  const raisedSurface = isDark ? NEU.raised : NEU.raisedLight;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const [services, setServices] = useState<TechJobItem[]>([]);
  const [filter, setFilter] = useState<JobFilter>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/services?page_size=50');
      if (res.ok) {
        const data = (await res.json()) as
          | TechJobItem[]
          | { services?: TechJobItem[]; items?: TechJobItem[] };
        const list = Array.isArray(data) ? data : data.services || data.items || [];
        setServices(Array.isArray(list) ? list : []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredServices = services.filter((item) => {
    const isActive = ['assigned', 'en_route', 'arrived', 'in_progress'].includes(item.status);
    const isCompleted = ['completed', 'confirmed'].includes(item.status);
    const isWarrantyActive =
      isCompleted && (item.warranty_status === 'active' || (item.warranty_days_left ?? 30) > 0);
    const isWarrantyExpired =
      isCompleted && (item.warranty_status === 'expired' || item.warranty_days_left === 0);

    if (filter === 'active') return isActive;
    if (filter === 'completed') return isCompleted;
    if (filter === 'warranty_active') return isWarrantyActive;
    if (filter === 'warranty_expired') return isWarrantyExpired;
    return true;
  });

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  const filterTabs: { key: JobFilter; label: string }[] = [
    { key: 'all', label: `Todos (${services.length})` },
    { key: 'active', label: 'Activos' },
    { key: 'completed', label: 'Completados' },
    { key: 'warranty_active', label: 'Con garantía' },
    { key: 'warranty_expired', label: 'Vencida' },
  ];

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.bg, paddingTop: Math.max(insets.top, 16) + SPACING.sm },
      ]}
    >
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Mis Trabajos</Text>
        <NeuFlatReadout style={styles.countWell}>
          <Text style={[styles.headerCount, { color: palette.text }]}>
            {filteredServices.length}
          </Text>
        </NeuFlatReadout>
      </View>

      {/* Filter Chips */}
      <View
        style={styles.filterWrap}
        accessibilityRole="radiogroup"
        accessibilityLabel="Filtrar lista de trabajos"
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={tab.label}
                style={({ pressed }) => [
                  styles.filterChip,
                  active
                    ? { backgroundColor: COLORS.primary, borderColor: accentBorder }
                    : [raisedSmSurface, { borderColor: palette.borderNeutral }],
                  pressed && { opacity: 0.85 },
                ]}
                onPress={() => setFilter(tab.key)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    { color: active ? COLORS.onPrimary : palette.text },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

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
        renderItem={({ item }) => {
          const meta = STATUS_META[item.status] || {
            label: item.status,
            led: 'neutral' as LedTone,
          };
          const isActive = ['assigned', 'en_route', 'arrived', 'in_progress'].includes(item.status);
          const isCompleted = ['completed', 'confirmed'].includes(item.status);
          const hasActiveWarranty =
            isCompleted &&
            (item.warranty_status === 'active' || (item.warranty_days_left ?? 30) > 0);
          const daysLeft = item.warranty_days_left ?? 30;

          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Abrir servicio ${item.title || 'sin título'}, ${meta.label}`}
              style={({ pressed }) => [
                raisedSurface,
                pressed && insetSurface,
                pressed && styles.cardPressed,
                styles.card,
                isActive && { borderColor: accentFg },
              ]}
              onPress={() => router.push(`/(tech)/service/${item.id}` as Href)}
            >
              <View style={styles.cardRow}>
                <StatusLed tone={meta.led} />
                <View style={styles.cardInfo}>
                  <Text style={[styles.cardTitle, { color: palette.text }]} numberOfLines={2}>
                    {item.title || 'Servicio'}
                  </Text>
                  <Text
                    style={[styles.cardMeta, { color: palette.textSecondary }]}
                    numberOfLines={1}
                  >
                    {item.service_city || item.service_address || 'Medellín'} ·{' '}
                    {item.scheduled_date
                      ? new Date(item.scheduled_date).toLocaleDateString('es-CO')
                      : 'Sin fecha'}
                  </Text>
                </View>
                <NeuFlatReadout style={styles.badge}>
                  <Text style={[styles.badgeText, { color: palette.text }]}>{meta.label}</Text>
                </NeuFlatReadout>
              </View>

              {/* Warranty Info */}
              {isCompleted && (
                <View style={[styles.warrantyRow, { borderTopColor: palette.borderNeutral }]}>
                  <NeuFlatReadout style={styles.warrantyBadge}>
                    <Ionicons
                      name={hasActiveWarranty ? 'shield-checkmark-outline' : 'shield-outline'}
                      size={13}
                      color={hasActiveWarranty ? accentFg : palette.textSecondary}
                    />
                    <Text
                      style={[
                        styles.warrantyBadgeText,
                        { color: hasActiveWarranty ? palette.text : palette.textSecondary },
                      ]}
                    >
                      {hasActiveWarranty
                        ? `Garantía activa (${daysLeft}d restantes)`
                        : 'Garantía vencida'}
                    </Text>
                  </NeuFlatReadout>
                </View>
              )}

              {/* Electronic Invoice Buttons */}
              {isCompleted && (item.factus_bill_number || item.technician_invoice_url) && (
                <View style={styles.invoiceRow}>
                  {item.technician_invoice_url ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Abrir cuenta de cobro"
                      style={({ pressed }) => [
                        raisedSmSurface,
                        pressed && insetSurface,
                        styles.invoiceBtn,
                      ]}
                      onPress={(e) => {
                        e.stopPropagation();
                        safeOpenHttpsUrl(item.technician_invoice_url!);
                      }}
                    >
                      <Ionicons name="document-text-outline" size={14} color={accentFg} />
                      <Text style={[styles.invoiceBtnText, { color: accentFg }]}>
                        Cuenta de cobro
                      </Text>
                    </Pressable>
                  ) : null}
                  {item.factus_bill_number ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Descargar factura DIAN ${item.factus_bill_number}`}
                      style={({ pressed }) => [
                        raisedSmSurface,
                        pressed && insetSurface,
                        styles.invoiceBtn,
                      ]}
                      onPress={(e) => {
                        e.stopPropagation();
                        safeOpenHttpsUrl(
                          `https://api.factus.com.co/v1/bills/download-pdf/${encodeURIComponent(
                            String(item.factus_bill_number)
                          )}`
                        );
                      }}
                    >
                      <Ionicons name="receipt-outline" size={14} color={accentFg} />
                      <Text style={[styles.invoiceBtnText, { color: accentFg }]}>
                        Factura DIAN ({item.factus_bill_number})
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              )}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <NeuFlatReadout style={styles.emptyContainer}>
            <NeuIcon name="briefcase-outline" color={accentFg} size={64} inset />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>Sin trabajos aquí</Text>
            <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
              No hay servicios registrados en este filtro.
            </Text>
          </NeuFlatReadout>
        }
      />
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  countWell: {
    minWidth: 36,
    height: 30,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '800',
  },
  filterWrap: {
    marginBottom: 14,
  },
  filterScroll: {
    paddingHorizontal: 20,
    gap: 8,
  },
  filterChip: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: DOCK_CLEARANCE,
    gap: 12,
  },
  card: {
    borderRadius: RADIUS.md,
    minHeight: 72,
    padding: 16,
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  cardInfo: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  cardMeta: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    marginTop: 4,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
  },
  warrantyRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    flexDirection: 'row',
  },
  warrantyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  warrantyBadgeText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '600',
  },
  invoiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  invoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RADIUS.control,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  invoiceBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 36,
    paddingHorizontal: 20,
    marginTop: 20,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    marginTop: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
  },
});
