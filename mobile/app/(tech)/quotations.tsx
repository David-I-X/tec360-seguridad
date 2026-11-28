import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';
import { type LedTone, NeuFlatReadout, NeuIcon, StatusLed } from '@/components/neu';
import { fetchWithAuth } from '@/lib/api';

interface TechQuotationItem {
  id: string;
  status: string;
  price?: number | null;
  amount?: number | null;
  message?: string | null;
  description?: string | null;
  service?: {
    title?: string | null;
    service_city?: string | null;
  } | null;
}

const STATUS_META: Record<string, { label: string; led: LedTone }> = {
  pending: { label: 'PENDIENTE', led: 'amber' },
  accepted: { label: 'ACEPTADA', led: 'violet' },
  counter_offered: { label: 'CONTRAOFERTA', led: 'amber' },
  rejected: { label: 'RECHAZADA', led: 'red' },
};

export default function TechQuotationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSurface = isDark ? NEU.raised : NEU.raisedLight;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;

  const [quotations, setQuotations] = useState<TechQuotationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/quotations/me');
      if (res.ok) {
        const data = (await res.json()) as
          | TechQuotationItem[]
          | { quotations?: TechQuotationItem[]; items?: TechQuotationItem[] };
        const list = Array.isArray(data) ? data : data.quotations || data.items || [];
        setQuotations(list);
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

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + SPACING.sm, borderBottomColor: palette.borderNeutral },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={() => router.back()}
          style={[raisedSmSurface, styles.backBtn, { borderColor: palette.borderNeutral }]}
        >
          <Ionicons name="arrow-back" size={20} color={palette.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Mis Cotizaciones</Text>
        <View style={styles.headerSpacer} />
      </View>

      <FlatList
        data={quotations}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={palette.text}
            colors={[accentFg]}
          />
        }
        renderItem={({ item }) => {
          const meta = STATUS_META[item.status] || {
            label: item.status.toUpperCase(),
            led: 'neutral' as LedTone,
          };
          const quotePrice = item.amount ?? item.price ?? 0;
          const noteText = item.message || item.description;

          return (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Ver cotización ${item.service?.title || 'Servicio'}, ${meta.label}`}
              style={({ pressed }) => [
                raisedSurface,
                pressed && insetSurface,
                pressed && styles.cardPressed,
                styles.quoteCard,
              ]}
              onPress={() => router.push(`/(tech)/quotation/${item.id}` as Href)}
            >
              <View style={styles.quoteHeader}>
                <View style={styles.quoteInfoCol}>
                  <Text style={[styles.quoteTitle, { color: palette.text }]} numberOfLines={2}>
                    {item.service?.title || 'Servicio'}
                  </Text>
                  {item.service?.service_city ? (
                    <Text style={[styles.quoteCity, { color: palette.textSecondary }]}>
                      {item.service.service_city}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.quotePriceCol}>
                  <Text style={[styles.quotePrice, { color: palette.text }]}>
                    ${Math.round(quotePrice).toLocaleString('es-CO')}
                  </Text>
                  <NeuFlatReadout style={styles.quoteBadge}>
                    <StatusLed tone={meta.led} />
                    <Text style={[styles.quoteBadgeText, { color: palette.text }]}>
                      {meta.label}
                    </Text>
                  </NeuFlatReadout>
                </View>
              </View>
              {noteText ? (
                <Text
                  style={[styles.quoteMessage, { color: palette.textSecondary }]}
                  numberOfLines={2}
                >
                  {`«${noteText}»`}
                </Text>
              ) : null}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <NeuFlatReadout style={styles.emptyCard}>
            <NeuIcon name="pricetags-outline" size={52} inset color={accentFg} />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>Sin cotizaciones</Text>
            <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
              Cotiza servicios disponibles desde tu panel de inicio.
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
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    marginBottom: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  headerSpacer: {
    width: 44,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: DOCK_CLEARANCE,
    gap: 12,
  },
  quoteCard: {
    borderRadius: RADIUS.md,
    minHeight: 72,
    padding: 16,
  },
  cardPressed: {
    transform: [{ scale: 0.985 }],
  },
  quoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  quoteInfoCol: {
    flex: 1,
  },
  quoteTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  quoteCity: {
    fontSize: 12,
    marginTop: 4,
  },
  quotePriceCol: {
    alignItems: 'flex-end',
    gap: 6,
  },
  quotePrice: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'right',
  },
  quoteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  quoteBadgeText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  quoteMessage: {
    fontSize: 13,
    marginTop: 10,
    lineHeight: 18,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    marginTop: 24,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
