import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { type LedTone, NeuButton, NeuFlatReadout, StatusLed } from '@/components/neu';
import { fetchWithAuth } from '@/lib/api';

interface TechQuotationDetail {
  id: string;
  status: string;
  amount?: number | null;
  price?: number | null;
  description?: string | null;
  counter_amount?: number | null;
  client_response?: string | null;
  service?: {
    title?: string | null;
  } | null;
}

const STATUS_META: Record<string, { label: string; led: LedTone }> = {
  pending: { label: 'Pendiente de respuesta', led: 'amber' },
  accepted: { label: 'Aceptada', led: 'violet' },
  rejected: { label: 'Rechazada', led: 'red' },
  counter_offered: { label: 'Contraoferta del cliente', led: 'amber' },
};

export default function TechQuotationDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const amberFg = isDark ? palette.amber : accentFg;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;

  const { id } = useLocalSearchParams<{ id: string }>();
  const [quotation, setQuotation] = useState<TechQuotationDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [isActioning, setIsActioning] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/quotations/me?page_size=50');
      if (res.ok) {
        const data = (await res.json()) as
          | TechQuotationDetail[]
          | { quotations?: TechQuotationDetail[]; items?: TechQuotationDetail[] };
        const list = Array.isArray(data) ? data : data.quotations || data.items || [];
        const found = list.find((q) => String(q.id) === String(id));
        if (found) {
          setQuotation(found);
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (action: 'accept-counter' | 'reject-counter') => {
    setIsActioning(true);
    try {
      const res = await fetchWithAuth(`/quotations/${id}/${action}`, { method: 'PATCH' });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(errData.detail || 'No se pudo procesar la acción.');
      }
      Alert.alert(
        'Éxito',
        action === 'accept-counter' ? 'Contraoferta aceptada.' : 'Contraoferta rechazada.'
      );
      load();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo procesar la acción.';
      Alert.alert('Error', msg);
    } finally {
      setIsActioning(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  if (!quotation) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
          No se encontró la cotización.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Volver"
          style={[raisedSmSurface, styles.emptyBackBtn, { borderColor: palette.borderNeutral }]}
          onPress={() => router.back()}
        >
          <Text style={[styles.emptyBackText, { color: accentFg }]}>Volver</Text>
        </Pressable>
      </View>
    );
  }

  const statusMeta = STATUS_META[quotation.status] || {
    label: quotation.status,
    led: 'neutral' as LedTone,
  };
  const proposalAmount = quotation.amount ?? quotation.price ?? 0;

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
        <Text style={[styles.headerTitle, { color: palette.text }]}>Detalle Cotización</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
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
      >
        <NeuFlatReadout style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={[styles.serviceTitle, { color: palette.text }]}>
              {quotation.service?.title || 'Servicio'}
            </Text>
            <View
              style={[
                styles.badge,
                { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
              ]}
            >
              <StatusLed tone={statusMeta.led} />
              <Text style={[styles.badgeText, { color: palette.text }]}>{statusMeta.label}</Text>
            </View>
          </View>

          <Text style={[styles.label, { color: palette.textSecondary }]}>TU PROPUESTA</Text>
          <Text style={[styles.amount, { color: palette.text }]}>
            ${Math.round(proposalAmount).toLocaleString('es-CO')} COP
          </Text>
          {quotation.description ? (
            <Text style={[styles.description, { color: palette.text }]}>
              {quotation.description}
            </Text>
          ) : null}

          {quotation.status === 'counter_offered' && (
            <NeuFlatReadout style={[styles.counterBox, { backgroundColor: palette.bg }]}>
              <View style={styles.counterHeader}>
                <StatusLed tone="amber" />
                <Ionicons name="alert-circle-outline" size={16} color={amberFg} />
                <Text style={[styles.counterTitle, { color: palette.text }]}>
                  Contraoferta del cliente
                </Text>
              </View>
              <Text style={[styles.counterAmount, { color: palette.text }]}>
                ${Math.round(quotation.counter_amount ?? 0).toLocaleString('es-CO')} COP
              </Text>
              {quotation.client_response ? (
                <Text style={[styles.counterMessage, { color: palette.textSecondary }]}>
                  {`«${quotation.client_response}»`}
                </Text>
              ) : null}
            </NeuFlatReadout>
          )}

          {quotation.status === 'rejected' && quotation.client_response ? (
            <NeuFlatReadout style={[styles.counterBox, { backgroundColor: palette.bg }]}>
              <View style={styles.counterHeader}>
                <StatusLed tone="red" />
                <Text style={[styles.counterTitle, { color: palette.text }]}>
                  Motivo del rechazo
                </Text>
              </View>
              <Text style={[styles.counterMessage, { color: palette.textSecondary }]}>
                {`«${quotation.client_response}»`}
              </Text>
            </NeuFlatReadout>
          ) : null}
        </NeuFlatReadout>

        {quotation.status === 'counter_offered' && (
          <View style={styles.actions}>
            <View style={styles.actionFlex}>
              <NeuButton
                label="RECHAZAR"
                icon="close-outline"
                tone="danger"
                loading={isActioning}
                onPress={() => handleAction('reject-counter')}
              />
            </View>
            <View style={styles.actionFlex}>
              <NeuButton
                label="ACEPTAR PRECIO →"
                icon="checkmark-outline"
                ledTone="violet"
                loading={isActioning}
                onPress={() => handleAction('accept-counter')}
              />
            </View>
          </View>
        )}
      </ScrollView>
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
    padding: 24,
  },
  emptyText: {
    fontSize: 15,
    fontWeight: '600',
  },
  emptyBackBtn: {
    marginTop: 18,
    minHeight: 44,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RADIUS.control,
  },
  emptyBackText: {
    fontSize: 14,
    fontWeight: '700',
  },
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
  scrollContent: {
    padding: 20,
    paddingBottom: DOCK_CLEARANCE,
    gap: 16,
  },
  card: {
    padding: 20,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 20,
  },
  serviceTitle: {
    fontSize: 18,
    fontWeight: '800',
    flex: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
  },
  label: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  amount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 28,
    fontWeight: '800',
    marginVertical: 8,
  },
  description: {
    fontSize: 15,
    lineHeight: 23,
    marginTop: 6,
  },
  counterBox: {
    marginTop: 20,
    padding: 14,
    gap: 8,
  },
  counterHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  counterTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  counterAmount: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 22,
    fontWeight: '800',
  },
  counterMessage: {
    fontSize: 13,
    lineHeight: 19,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionFlex: {
    flex: 1,
  },
});
