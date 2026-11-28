import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MONO_FONT, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { confirmDigitalPayment, createDigitalPaymentIntent } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';

type PaymentMethodId = 'pse' | 'card' | 'nequi' | 'daviplata';

const ONLINE_TABS: readonly { id: PaymentMethodId; label: string }[] = [
  { id: 'pse', label: 'PSE' },
  { id: 'card', label: 'Tarjeta' },
  { id: 'nequi', label: 'Nequi' },
  { id: 'daviplata', label: 'Daviplata' },
];

interface PaymentModalProps {
  visible: boolean;
  onClose: () => void;
  amount: number;
  serviceId?: string;
  onConfirm: (method: string) => void;
}

export default function PaymentModal({
  visible,
  onClose,
  amount,
  serviceId,
  onConfirm,
}: PaymentModalProps) {
  const { palette, isDark } = useAppTheme();
  const [method, setMethod] = useState<'online' | 'cash'>('online');
  const [onlineType, setOnlineType] = useState<PaymentMethodId>('pse');
  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('Procesando pago...');
  const [isSuccess, setIsSuccess] = useState(false);
  const [paymentResult, setPaymentResult] = useState<{
    txId?: string;
    invoiceNumber?: string;
  } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (method === 'cash') {
      onConfirm('cash');
      onClose();
      return;
    }

    if (!serviceId) {
      setErrorMessage('No se encontró el identificador del servicio');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setStatusMessage('Creando intención de pago segura...');

    try {
      const intent = await createDigitalPaymentIntent(serviceId, amount, onlineType);

      setStatusMessage('Validando transacción con la entidad financiera...');
      await new Promise((r) => setTimeout(r, 1800));

      setStatusMessage('Generando factura electrónica DIAN...');
      const confirmRes = await confirmDigitalPayment(intent.transaction_id);

      setPaymentResult({
        txId: confirmRes.transaction_id,
        invoiceNumber: confirmRes.invoice_number,
      });

      setIsSuccess(true);
      if (onConfirm) onConfirm(onlineType);
    } catch (e: unknown) {
      console.error('[PaymentModal] Error al procesar pago:', e);
      const message =
        e instanceof Error && e.message
          ? e.message
          : 'Ocurrió un error al procesar el pago. Intenta de nuevo.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDone = () => {
    setIsSuccess(false);
    setPaymentResult(null);
    onClose();
  };

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      minimumFractionDigits: 0,
    }).format(val);

  if (!visible) return null;

  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';
  const accentFg = isDark ? palette.text : palette.primary;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { backgroundColor: palette.bgOverlay }]}>
        <View
          style={[
            styles.modalContent,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          {isSuccess ? (
            <View style={styles.successContainer}>
              <View
                style={[
                  styles.successIconTile,
                  { backgroundColor: COLORS.primary, borderColor: accentBorder },
                ]}
              >
                <Ionicons name="checkmark-circle" size={40} color={COLORS.onPrimary} />
              </View>
              <Text style={[styles.successTitle, { color: palette.text }]}>Pago Confirmado</Text>
              <Text style={[styles.successText, { color: palette.textSecondary }]}>
                Tu servicio ha sido pagado y validado satisfactoriamente.
              </Text>

              {paymentResult ? (
                <View
                  style={[
                    styles.receiptBox,
                    { backgroundColor: palette.bgFlat, borderColor: palette.border },
                  ]}
                >
                  {paymentResult.txId ? (
                    <Text style={[styles.receiptText, TABULAR_NUMS, { color: palette.textSecondary }]}>
                      REF: {paymentResult.txId}
                    </Text>
                  ) : null}
                  {paymentResult.invoiceNumber ? (
                    <Text
                      style={[
                        styles.receiptText,
                        TABULAR_NUMS,
                        { color: accentFg, fontWeight: '700' },
                      ]}
                    >
                      FACTURA DIAN: {paymentResult.invoiceNumber}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  styles.primaryActionBtn,
                  {
                    backgroundColor: COLORS.primary,
                    borderColor: accentBorder,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
                onPress={handleDone}
                accessibilityRole="button"
                accessibilityLabel="Aceptar y finalizar comprobante de pago"
              >
                <Ionicons name="checkmark" size={18} color={COLORS.onPrimary} />
                <Text style={[styles.confirmText, { color: COLORS.onPrimary }]}>
                  Aceptar y Finalizar
                </Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
              {/* Header */}
              <View style={styles.header}>
                <View style={styles.headerTextWrap}>
                  <Text style={[styles.headerTitle, { color: palette.text }]}>
                    Confirmar y Pagar
                  </Text>
                  <Text style={[styles.headerSubtitle, { color: palette.textSecondary }]}>
                    Completa la transacción para cerrar el servicio
                  </Text>
                </View>
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    {
                      backgroundColor: palette.bgFlat,
                      borderColor: palette.border,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  disabled={isLoading}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: isLoading }}
                  accessibilityLabel="Cerrar modal de pago"
                >
                  <Ionicons name="close" size={20} color={palette.text} />
                </Pressable>
              </View>

              {/* Amount Readout */}
              <View
                style={[
                  styles.amountCard,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <View style={styles.amountInfo}>
                  <Text style={[styles.amountLabel, { color: palette.textSecondary }]}>
                    TOTAL A PAGAR
                  </Text>
                  <Text style={[styles.amountValue, TABULAR_NUMS, { color: palette.text }]}>
                    {formatCurrency(amount || 0)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.amountIconWrapper,
                    { backgroundColor: COLORS.primary, borderColor: accentBorder },
                  ]}
                >
                  <Ionicons name="shield-checkmark" size={22} color={COLORS.onPrimary} />
                </View>
              </View>

              {/* Method Selection */}
              <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
                Método de Pago
              </Text>
              <View
                style={styles.methodsRow}
                accessibilityRole="radiogroup"
                accessibilityLabel="Método de pago"
              >
                <Pressable
                  style={({ pressed }) => [
                    styles.methodBtn,
                    {
                      backgroundColor: method === 'online' ? palette.surfaceHigh : palette.bgFlat,
                      borderColor: method === 'online' ? accentBorder : palette.border,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}
                  onPress={() => setMethod('online')}
                  disabled={isLoading}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: method === 'online', disabled: isLoading }}
                  accessibilityLabel="Pago en línea"
                >
                  <View
                    style={[
                      styles.methodIconBox,
                      {
                        backgroundColor:
                          method === 'online' ? COLORS.primary : palette.surface,
                        borderColor: method === 'online' ? accentBorder : palette.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name="flash"
                      size={18}
                      color={method === 'online' ? COLORS.onPrimary : palette.textSecondary}
                    />
                  </View>
                  <Text style={[styles.methodText, { color: palette.text }]}>En Línea</Text>
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.methodBtn,
                    {
                      backgroundColor: method === 'cash' ? palette.surfaceHigh : palette.bgFlat,
                      borderColor: method === 'cash' ? accentBorder : palette.border,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}
                  onPress={() => setMethod('cash')}
                  disabled={isLoading}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: method === 'cash', disabled: isLoading }}
                  accessibilityLabel="Pago en efectivo"
                >
                  <View
                    style={[
                      styles.methodIconBox,
                      {
                        backgroundColor:
                          method === 'cash' ? COLORS.primary : palette.surface,
                        borderColor: method === 'cash' ? accentBorder : palette.border,
                      },
                    ]}
                  >
                    <Ionicons
                      name="cash-outline"
                      size={18}
                      color={method === 'cash' ? COLORS.onPrimary : palette.textSecondary}
                    />
                  </View>
                  <Text style={[styles.methodText, { color: palette.text }]}>Efectivo</Text>
                </Pressable>
              </View>

              {/* Channel or Cash Info */}
              {method === 'online' ? (
                <View style={styles.onlineContainer}>
                  <Text style={[styles.subSectionTitle, { color: palette.textSecondary }]}>
                    CANAL DIGITAL
                  </Text>
                  <View
                    style={[
                      styles.onlineTabs,
                      { backgroundColor: palette.bgFlat, borderColor: palette.border },
                    ]}
                    accessibilityRole="tablist"
                    accessibilityLabel="Canal de pago digital"
                  >
                    {ONLINE_TABS.map((tab) => {
                      const active = onlineType === tab.id;
                      return (
                        <Pressable
                          key={tab.id}
                          style={({ pressed }) => [
                            styles.onlineTab,
                            {
                              backgroundColor: active ? COLORS.primary : 'transparent',
                              borderColor: active ? accentBorder : 'transparent',
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}
                          onPress={() => setOnlineType(tab.id)}
                          disabled={isLoading}
                          accessibilityRole="tab"
                          accessibilityState={{ selected: active, disabled: isLoading }}
                          accessibilityLabel={tab.label}
                        >
                          <Text
                            style={[
                              styles.onlineTabText,
                              { color: active ? COLORS.onPrimary : palette.textSecondary },
                            ]}
                          >
                            {tab.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View
                    style={[
                      styles.channelReadout,
                      { backgroundColor: palette.bgFlat, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.channelReadoutText, { color: palette.text }]}>
                      {onlineType === 'pse'
                        ? 'Bancos colombianos vía PSE (Sandbox)'
                        : onlineType === 'card'
                          ? 'Tarjeta Débito / Crédito (Visa, Mastercard)'
                          : onlineType === 'nequi'
                            ? 'Pasarela Nequi Colombia (Sandbox)'
                            : 'Pasarela Daviplata (Sandbox)'}
                    </Text>
                    <Ionicons
                      name={
                        onlineType === 'pse'
                          ? 'checkmark-circle-outline'
                          : onlineType === 'card'
                            ? 'card-outline'
                            : onlineType === 'nequi'
                              ? 'phone-portrait-outline'
                              : 'wallet-outline'
                      }
                      size={18}
                      color={accentFg}
                    />
                  </View>
                </View>
              ) : (
                <View
                  style={[
                    styles.cashWarning,
                    {
                      backgroundColor: palette.bgFlat,
                      borderColor: palette.border,
                      borderLeftColor: COLORS.amber,
                    },
                  ]}
                >
                  <Ionicons
                    name="alert-circle"
                    size={20}
                    color={isDark ? COLORS.amber : palette.text}
                  />
                  <View style={styles.flexOne}>
                    <Text
                      style={[
                        styles.cashWarningTitle,
                        { color: isDark ? COLORS.amber : palette.text },
                      ]}
                    >
                      Pago Directo al Técnico
                    </Text>
                    <Text style={[styles.cashWarningText, { color: palette.textSecondary }]}>
                      Entrega el valor total en efectivo al técnico una vez finalizado el servicio.
                    </Text>
                  </View>
                </View>
              )}

              {errorMessage ? (
                <View
                  style={[
                    styles.errorBox,
                    {
                      backgroundColor: palette.bgFlat,
                      borderColor: palette.border,
                      borderLeftColor: COLORS.red,
                    },
                  ]}
                >
                  <Ionicons name="alert-circle" size={18} color={COLORS.red} />
                  <Text style={[styles.errorText, { color: palette.text }]}>{errorMessage}</Text>
                </View>
              ) : null}

              <Pressable
                style={({ pressed }) => [
                  styles.primaryActionBtn,
                  {
                    backgroundColor: COLORS.primary,
                    borderColor: accentBorder,
                    opacity: isLoading ? 0.72 : pressed ? 0.88 : 1,
                  },
                ]}
                onPress={handleConfirm}
                disabled={isLoading}
                accessibilityRole="button"
                accessibilityLabel={
                  method === 'online' ? 'Pagar ahora' : 'Confirmar pago en efectivo'
                }
                accessibilityState={{ disabled: isLoading, busy: isLoading }}
              >
                {isLoading ? (
                  <View style={styles.loadingRow}>
                    <ActivityIndicator color={COLORS.onPrimary} size="small" />
                    <Text style={[styles.confirmText, { color: COLORS.onPrimary }]}>
                      {statusMessage}
                    </Text>
                  </View>
                ) : (
                  <>
                    <Ionicons
                      name={method === 'online' ? 'card' : 'checkmark'}
                      size={18}
                      color={COLORS.onPrimary}
                    />
                    <Text style={[styles.confirmText, { color: COLORS.onPrimary }]}>
                      {method === 'online' ? 'Pagar ahora' : 'Confirmar Pago en Efectivo'}
                    </Text>
                  </>
                )}
              </Pressable>

              <View style={styles.secureFooter}>
                <Ionicons name="lock-closed" size={12} color={palette.textSecondary} />
                <Text style={[styles.secureText, { color: palette.textSecondary }]}>
                  Pago cifrado y protegido por ORVA Pay · Pasarela Digital
                </Text>
              </View>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flexOne: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  scrollContent: {
    padding: 22,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 20,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  headerSubtitle: {
    fontSize: 13,
    marginTop: 4,
    lineHeight: 18,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  amountCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 16,
    marginBottom: 20,
  },
  amountInfo: {
    gap: 4,
  },
  amountLabel: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    letterSpacing: 0.8,
  },
  amountValue: {
    fontSize: 26,
    fontWeight: '800',
    fontFamily: MONO_FONT,
  },
  amountIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 10,
  },
  subSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  methodsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  methodBtn: {
    flex: 1,
    minHeight: 72,
    borderWidth: 1,
    borderRadius: RADIUS.control,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  methodIconBox: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  methodText: {
    fontSize: 13,
    fontWeight: '700',
  },
  onlineContainer: {
    marginBottom: 18,
  },
  onlineTabs: {
    flexDirection: 'row',
    borderRadius: RADIUS.control,
    borderWidth: 1,
    padding: 4,
    marginBottom: 12,
    gap: 4,
  },
  onlineTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onlineTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  channelReadout: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 8,
  },
  channelReadoutText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  cashWarning: {
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 14,
    borderRadius: RADIUS.sharp,
    marginBottom: 18,
  },
  cashWarningTitle: {
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  cashWarningText: {
    fontSize: 12,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 12,
    borderRadius: RADIUS.sharp,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 18,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    marginBottom: 14,
    width: '100%',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secureFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secureText: {
    fontSize: 11,
    fontWeight: '600',
  },
  successContainer: {
    padding: 26,
    alignItems: 'center',
  },
  successIconTile: {
    width: 72,
    height: 72,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 18,
  },
  successTitle: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 8,
  },
  successText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 20,
  },
  receiptBox: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 12,
    width: '100%',
    marginVertical: 16,
    alignItems: 'center',
    gap: 4,
  },
  receiptText: {
    fontSize: 12,
    fontFamily: MONO_FONT,
  },
});
