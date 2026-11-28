import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechLevel, { getRankBorderColor } from '@/components/tech-level';
import {
  COLORS,
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
} from '@/constants/theme';
import { fetchWithAuth, getServiceById } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';

interface QuotationTechnician {
  full_name?: string;
  rank?: string;
  rank_points?: number;
  average_rating?: number;
  total_services?: number;
}

interface QuotationItem {
  id: string;
  amount?: number;
  price?: number;
  message?: string;
  estimated_time?: string;
  technician_name?: string;
  technician_rank?: string;
  technician_rank_points?: number;
  technician_rating?: number;
  technician_total_services?: number;
  technician?: QuotationTechnician | null;
}

interface QuotationServiceSummary {
  id?: string;
  title?: string;
}

export default function QuotationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { palette, polarity, isDark } = useAppTheme();

  const [quotations, setQuotations] = useState<QuotationItem[]>([]);
  const [service, setService] = useState<QuotationServiceSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accepting, setAccepting] = useState<string | null>(null);

  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;

  const load = useCallback(async () => {
    if (!id) {
      setIsLoading(false);
      return;
    }
    try {
      const [serviceData, quoteRes] = await Promise.all([
        getServiceById<{ service?: QuotationServiceSummary } & QuotationServiceSummary>(id),
        fetchWithAuth(`/quotations/service/${id}`),
      ]);
      setService(serviceData.service || serviceData);
      if (quoteRes.ok) {
        const quoteData = await quoteRes.json();
        const list = quoteData?.quotations || quoteData || [];
        setQuotations(Array.isArray(list) ? (list as QuotationItem[]) : []);
      }
    } catch (e: unknown) {
      console.error('[Quotations] Error loading:', e);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAccept = (quotationId: string) => {
    Alert.alert(
      'Aceptar cotización',
      '¿Deseas aceptar esta cotización? El técnico será asignado a tu servicio.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Aceptar',
          style: 'default',
          onPress: async () => {
            setAccepting(quotationId);
            try {
              const res = await fetchWithAuth(`/quotations/${quotationId}/approve`, {
                method: 'PATCH',
              });
              if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(errData?.detail || 'No se pudo aceptar la cotización');
              }
              Alert.alert('Cotización aceptada', 'Tu técnico ha sido notificado.', [
                {
                  text: 'OK',
                  onPress: () => router.replace(`/(client)/service/${id ?? ''}` as Href),
                },
              ]);
            } catch (err: unknown) {
              const msg = err instanceof Error ? err.message : 'No se pudo aceptar la cotización';
              Alert.alert('Error', msg);
            } finally {
              setAccepting(null);
            }
          },
        },
      ]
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
        <Text style={[styles.headerTitle, { color: palette.text }]}>Cotizaciones</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Service Info */}
      <View style={styles.serviceInfo}>
        <Text style={[styles.serviceTitle, { color: palette.text }]}>
          {service?.title || 'Solicitud de Servicio'}
        </Text>
        <Text style={[styles.serviceSubtitle, TABULAR_NUMS, { color: palette.textSecondary }]}>
          {quotations.length} cotizaciones recibidas
        </Text>
      </View>

      {/* Quotation Cards */}
      {quotations.length === 0 ? (
        <View style={styles.emptyContainer}>
          <View
            style={[
              styles.emptyIconTile,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Ionicons name="mail-open-outline" size={30} color={palette.textSecondary} />
          </View>
          <Text style={[styles.emptyTitle, { color: palette.text }]}>Sin cotizaciones aún</Text>
          <Text style={[styles.emptySubtitle, { color: palette.textSecondary }]}>
            Los técnicos están revisando tu solicitud.
          </Text>
        </View>
      ) : (
        quotations.map((q) => {
          const rankColor = getRankBorderColor(q.technician_rank || q.technician?.rank, polarity);
          const techName = q.technician_name || q.technician?.full_name || 'Técnico';
          const priceValue = Number(q.amount ?? q.price ?? 0);
          const isBusy = accepting === q.id;
          const isAnyAccepting = Boolean(accepting);

          return (
            <View
              key={q.id}
              style={[
                styles.quoteCard,
                raisedCardStyle,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.border,
                  borderLeftColor: COLORS.primary,
                },
              ]}
            >
              <View style={styles.quoteHeader}>
                <View style={styles.techRow}>
                  <View style={[styles.techAvatarWrap, { borderColor: rankColor }]}>
                    <View
                      style={[
                        styles.techAvatar,
                        { backgroundColor: COLORS.primary, borderColor: accentBorder },
                      ]}
                    >
                      <Text style={[styles.techInitial, { color: COLORS.onPrimary }]}>
                        {techName.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={[styles.techName, { color: palette.text }]} numberOfLines={1}>
                      {techName}
                    </Text>
                    <TechLevel
                      rank={q.technician_rank || q.technician?.rank || 'bronze'}
                      points={q.technician_rank_points || q.technician?.rank_points || 0}
                      rating={q.technician_rating || q.technician?.average_rating || 0}
                      totalServices={
                        q.technician_total_services || q.technician?.total_services || 0
                      }
                      size="sm"
                      showPoints
                    />
                  </View>
                </View>

                <View style={styles.priceBox}>
                  <Text style={[styles.priceLabel, { color: palette.textSecondary }]}>PRECIO</Text>
                  <Text style={[styles.price, TABULAR_NUMS, { color: palette.text }]}>
                    ${priceValue.toLocaleString('es-CO')}
                  </Text>
                </View>
              </View>

              {q.message ? (
                <Text style={[styles.quoteMessage, { color: palette.textSecondary }]}>
                  {`"${q.message}"`}
                </Text>
              ) : null}

              <View
                style={[
                  styles.quoteMetaRow,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <Ionicons name="time-outline" size={14} color={accentFg} />
                <Text style={[styles.quoteMetaText, TABULAR_NUMS, { color: palette.text }]}>
                  Tiempo estimado: {q.estimated_time || 'Sin estimar'}
                </Text>
              </View>

              <Pressable
                style={({ pressed }) => [
                  styles.acceptButton,
                  {
                    backgroundColor: COLORS.primary,
                    borderColor: accentBorder,
                    opacity: isAnyAccepting ? 0.6 : pressed ? 0.88 : 1,
                  },
                ]}
                onPress={() => handleAccept(q.id)}
                disabled={isAnyAccepting}
                accessibilityRole="button"
                accessibilityLabel={`Aceptar cotización de ${techName} por $${priceValue.toLocaleString('es-CO')}`}
                accessibilityState={{ disabled: isAnyAccepting, busy: isBusy }}
              >
                {isBusy ? (
                  <ActivityIndicator color={COLORS.onPrimary} />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={18} color={COLORS.onPrimary} />
                    <Text style={[styles.acceptText, { color: COLORS.onPrimary }]}>
                      Aceptar Cotización
                    </Text>
                  </>
                )}
              </Pressable>
            </View>
          );
        })
      )}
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
    paddingBottom: 18,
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
  serviceInfo: { paddingHorizontal: 20, marginBottom: 18 },
  serviceTitle: { fontSize: 21, fontWeight: '800' },
  serviceSubtitle: { fontSize: 13, fontFamily: MONO_FONT, marginTop: 4 },
  emptyContainer: { alignItems: 'center', paddingTop: 56, paddingHorizontal: 24 },
  emptyIconTile: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptySubtitle: { fontSize: 13, marginTop: 4, textAlign: 'center' },
  quoteCard: {
    marginHorizontal: 20,
    borderRadius: RADIUS.md,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderLeftWidth: 3,
  },
  quoteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  techRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  techAvatarWrap: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.control,
    borderWidth: 2,
    padding: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  techAvatar: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  techInitial: { fontSize: 16, fontWeight: '800' },
  techName: { fontSize: 15, fontWeight: '700', marginBottom: 4 },
  priceBox: { alignItems: 'flex-end' },
  priceLabel: {
    fontSize: 9,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    letterSpacing: 0.6,
  },
  price: { fontSize: 18, fontWeight: '800', fontFamily: MONO_FONT, marginTop: 2 },
  quoteMessage: {
    fontSize: 13,
    fontStyle: 'italic',
    marginBottom: 12,
    lineHeight: 19,
  },
  quoteMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 14,
  },
  quoteMetaText: { fontSize: 12, fontFamily: MONO_FONT, fontWeight: '600' },
  acceptButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  acceptText: { fontSize: 14, fontWeight: '700' },
});
