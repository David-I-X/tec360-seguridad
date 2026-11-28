import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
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
import { NeuButton, NeuFlatReadout, NeuWell, StatusLed } from '@/components/neu';
import { fetchWithAuth, getServiceById } from '@/lib/api';
import {
  getClientObservations,
  getMobileImageUrl,
  type ServiceLike,
} from '@/lib/service-utils';

interface QuotationTargetService extends ServiceLike {
  id: string;
  title?: string;
  vehicle_model?: string | null;
  vehicle_plate?: string | null;
  vehicle_photo_url?: string | null;
  service_address?: string | null;
  service_city?: string | null;
  scheduled_date?: string | null;
  requested_date?: string | null;
  created_at?: string | null;
}

const DASHBOARD_ROUTE: Href = '/(tech)/dashboard';
const WALLET_ROUTE: Href = '/(tech)/wallet';

export default function NewQuotationScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;

  const { id } = useLocalSearchParams<{ id: string }>();
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [expiresIn, setExpiresIn] = useState('72');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [service, setService] = useState<QuotationTargetService | null>(null);
  const [isLoadingService, setIsLoadingService] = useState(true);
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setIsLoadingService(false);
      return;
    }
    getServiceById<QuotationTargetService | { service?: QuotationTargetService }>(id)
      .then((data) => {
        if ('service' in data && data.service) {
          setService(data.service);
        } else {
          setService(data as QuotationTargetService);
        }
      })
      .catch(() => {})
      .finally(() => setIsLoadingService(false));
  }, [id]);

  const handleSubmit = async () => {
    const numAmount = parseFloat(amount.replace(/[^0-9.]/g, ''));
    if (!numAmount || numAmount <= 0) {
      Alert.alert('Monto inválido', 'Ingresa un precio válido para la cotización.');
      return;
    }
    if (description.trim().length < 10) {
      Alert.alert(
        'Descripción corta',
        'La descripción debe tener al menos 10 caracteres para que el cliente entienda la propuesta.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetchWithAuth(`/quotations/service/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: numAmount,
          description: description.trim(),
          expires_in_hours: parseInt(expiresIn, 10) || 72,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(err.detail || 'Error al enviar cotización');
      }

      Alert.alert('Cotización enviada', 'El cliente será notificado de tu propuesta.', [
        { text: 'OK', onPress: () => router.replace(DASHBOARD_ROUTE) },
      ]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'No se pudo enviar la cotización';
      if (/cr[eé]ditos insuficientes|saldo insuficiente|cupo individual insuficiente/i.test(msg)) {
        Alert.alert('Créditos insuficientes', msg, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Ir a Billetera', onPress: () => router.push(WALLET_ROUTE) },
        ]);
      } else {
        Alert.alert('Error', msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + SPACING.sm,
            backgroundColor: palette.bg,
            borderBottomColor: palette.borderNeutral,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar formulario de cotización"
          onPress={() => router.back()}
          style={[raisedSmSurface, styles.backBtn, { borderColor: palette.borderNeutral }]}
        >
          <Ionicons name="close" size={20} color={palette.text} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Cotizar Servicio</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        style={styles.form}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.formContent}
      >
        {isLoadingService ? (
          <NeuFlatReadout style={styles.loaderCard}>
            <ActivityIndicator color={accentFg} />
          </NeuFlatReadout>
        ) : (
          service &&
          (() => {
            const obs = getClientObservations(service);
            const clientPhoto = getMobileImageUrl(service.vehicle_photo_url);
            const dateVal =
              service.scheduled_date || service.requested_date || service.created_at;

            return (
              <NeuFlatReadout style={styles.summaryCard}>
                <Text style={[styles.summaryEyebrow, { color: palette.textSecondary }]}>
                  01 / DETALLE DEL SERVICIO
                </Text>
                <Text style={[styles.summaryTitle, { color: palette.text }]}>
                  {service.title}
                </Text>

                {(service.vehicle_model || service.vehicle_plate) && (
                  <View style={styles.summaryMetaRow}>
                    <Ionicons name="car-outline" size={14} color={accentFg} />
                    <Text style={[styles.summaryMetaText, styles.monoText, { color: palette.textSecondary }]}>
                      {service.vehicle_model ? `${service.vehicle_model} · ` : ''}
                      {service.vehicle_plate || 'Sin placa'}
                    </Text>
                  </View>
                )}

                {service.service_address && (
                  <View style={styles.summaryMetaRow}>
                    <Ionicons name="location-outline" size={14} color={accentFg} />
                    <Text style={[styles.summaryMetaText, { color: palette.textSecondary }]}>
                      {service.service_address}
                      {service.service_city ? `, ${service.service_city}` : ''}
                    </Text>
                  </View>
                )}

                {dateVal && (
                  <View style={styles.summaryMetaRow}>
                    <Ionicons name="calendar-outline" size={14} color={accentFg} />
                    <Text style={[styles.summaryMetaText, styles.monoText, { color: palette.textSecondary }]}>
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
                )}

                <NeuFlatReadout style={[styles.obsBox, { backgroundColor: palette.bg }]}>
                  <View style={styles.obsHeader}>
                    <StatusLed tone="amber" />
                    <Ionicons name="chatbubble-ellipses-outline" size={14} color={accentFg} />
                    <Text style={[styles.obsLabel, { color: palette.textSecondary }]}>
                      OBSERVACIONES Y FALLA REPORTADA
                    </Text>
                  </View>
                  <Text style={[styles.obsText, { color: palette.text }]}>
                    {obs.primary || 'El cliente no registró observaciones adicionales.'}
                  </Text>
                  {obs.notes ? (
                    <Text style={[styles.obsNote, { color: palette.textSecondary }]}>
                      Nota adicional: {obs.notes}
                    </Text>
                  ) : null}
                </NeuFlatReadout>

                {clientPhoto && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ampliar foto del vehículo enviada por el cliente"
                    style={[
                      styles.photoWrap,
                      {
                        borderColor: palette.borderNeutral,
                        backgroundColor: palette.sunken,
                      },
                    ]}
                    onPress={() => setZoomPhotoUrl(clientPhoto)}
                  >
                    <Image
                      source={{ uri: clientPhoto }}
                      style={styles.photoImg}
                      resizeMode="cover"
                    />
                    <View
                      style={[
                        styles.photoBadge,
                        {
                          backgroundColor: COLORS.obsidian,
                          borderColor: palette.borderNeutral,
                        },
                      ]}
                    >
                      <Ionicons name="camera-outline" size={12} color={COLORS.onPrimary} />
                      <Text style={[styles.photoBadgeText, { color: COLORS.onPrimary }]}>
                        Foto del cliente · Toca para ampliar
                      </Text>
                    </View>
                  </Pressable>
                )}
              </NeuFlatReadout>
            );
          })()
        )}

        <NeuFlatReadout style={styles.card}>
          <Text style={[styles.cardEyebrow, { color: palette.textSecondary }]}>
            02 / PROPUESTA ECONÓMICA
          </Text>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            PRECIO PROPUESTO (COP)
          </Text>
          <NeuWell style={styles.priceInputContainer}>
            <Text style={[styles.currencySymbol, { color: accentFg }]}>$</Text>
            <TextInput
              style={[styles.priceInput, { color: palette.text }]}
              keyboardType="numeric"
              placeholder="150000"
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="Precio propuesto en pesos colombianos"
              value={amount}
              onChangeText={setAmount}
              maxLength={10}
            />
          </NeuWell>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            DETALLE Y ALCANCE DEL TRABAJO
          </Text>
          <NeuWell style={styles.textAreaWell}>
            <TextInput
              style={[styles.textArea, { color: palette.text }]}
              placeholder="Describe materiales incluidos, tiempo estimado y alcance (mín. 10 caracteres)"
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="Detalle y alcance del trabajo"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              maxLength={1000}
            />
          </NeuWell>

          <Text style={[styles.label, { color: palette.textSecondary }]}>
            VALIDEZ DE LA OFERTA (HORAS)
          </Text>
          <NeuWell style={styles.inputWell}>
            <TextInput
              style={[styles.input, { color: palette.text }]}
              keyboardType="number-pad"
              placeholder="72"
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="Validez de la oferta en horas"
              value={expiresIn}
              onChangeText={setExpiresIn}
              maxLength={3}
            />
          </NeuWell>
        </NeuFlatReadout>
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: palette.bg,
            borderTopColor: palette.borderNeutral,
            paddingBottom: Math.max(insets.bottom, SPACING.md),
          },
        ]}
      >
        <NeuButton
          label="ENVIAR AL CLIENTE →"
          icon="send-outline"
          ledTone="violet"
          loading={isSubmitting}
          onPress={handleSubmit}
        />
      </View>

      <Modal
        visible={!!zoomPhotoUrl}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomPhotoUrl(null)}
      >
        <View style={[styles.zoomBackdrop, { backgroundColor: COLORS.bgOverlay }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar vista ampliada"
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
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    zIndex: 10,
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
  form: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 14,
  },
  formContent: {
    paddingBottom: DOCK_CLEARANCE,
    gap: 14,
  },
  loaderCard: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  summaryCard: {
    padding: 16,
    gap: 8,
  },
  summaryEyebrow: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  summaryTitle: {
    fontSize: 16,
    fontWeight: '800',
    lineHeight: 22,
  },
  summaryMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryMetaText: {
    fontSize: 12,
    flex: 1,
  },
  monoText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
  },
  obsBox: {
    marginTop: 6,
    padding: 12,
    gap: 6,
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
    letterSpacing: 0.8,
  },
  obsText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 19,
  },
  obsNote: {
    fontSize: 12,
    marginTop: 2,
  },
  photoWrap: {
    marginTop: 6,
    borderRadius: RADIUS.control,
    overflow: 'hidden',
    borderWidth: 1,
    height: 150,
  },
  photoImg: {
    width: '100%',
    height: '100%',
  },
  photoBadge: {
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
  photoBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  card: {
    padding: 16,
  },
  cardEyebrow: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  label: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 14,
  },
  priceInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    minHeight: 54,
  },
  currencySymbol: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 22,
    fontWeight: '800',
    marginRight: 8,
  },
  priceInput: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    flex: 1,
    minHeight: 48,
    fontSize: 22,
    fontWeight: '800',
    paddingVertical: 10,
  },
  inputWell: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    minHeight: 48,
    justifyContent: 'center',
  },
  input: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    minHeight: 44,
    fontSize: 15,
    fontWeight: '700',
    paddingVertical: 10,
  },
  textAreaWell: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  textArea: {
    fontSize: 14,
    minHeight: 110,
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  zoomBackdrop: {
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
