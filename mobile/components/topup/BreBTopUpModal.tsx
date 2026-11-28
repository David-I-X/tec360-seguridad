import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { COLORS, MONO_FONT, NEU, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import {
  getTopUpConfig,
  resolveTopUpQrUrl,
  submitTopUpRequest,
  type TopUpConfig,
  type TopUpRequestItem,
} from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';

interface BreBTopUpModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmitted: () => void;
  title?: string;
  subtitle?: string;
  presetAmounts?: number[];
}

const DEFAULT_PRESETS = [20000, 50000, 100000, 200000];

function formatCOP(amount: number): string {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
  }).format(amount);
}

export function BreBTopUpModal({
  visible,
  onClose,
  onSubmitted,
  title = 'Recargar con Bre-B',
  subtitle = 'Transfiere a nuestra llave y sube tu comprobante',
  presetAmounts = DEFAULT_PRESETS,
}: BreBTopUpModalProps) {
  const { palette, polarity, isDark } = useAppTheme();
  const [config, setConfig] = useState<TopUpConfig | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [customAmount, setCustomAmount] = useState(String(presetAmounts[1] || 50000));
  const [referenceHint, setReferenceHint] = useState('');
  const [receipt, setReceipt] = useState<{ uri: string; name: string; mimeType: string } | null>(
    null
  );
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedReq, setSubmittedReq] = useState<TopUpRequestItem | null>(null);

  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    setError(null);
    setLoadingConfig(true);
    getTopUpConfig()
      .then((cfg) => {
        if (mounted) setConfig(cfg);
      })
      .catch((err: unknown) => {
        if (mounted) {
          const message =
            err instanceof Error && err.message
              ? err.message
              : 'No se pudo cargar la información de pago.';
          setError(message);
        }
      })
      .finally(() => {
        if (mounted) setLoadingConfig(false);
      });
    return () => {
      mounted = false;
    };
  }, [visible]);

  const resetAndClose = () => {
    if (submitting) return;
    setError(null);
    setSubmittedReq(null);
    setReceipt(null);
    setReferenceHint('');
    onClose();
  };

  const handleShareKey = async () => {
    if (!config?.payee_key) return;
    try {
      await Share.share({
        message: config.payee_key,
      });
    } catch {
      // Cancelado por usuario
    }
  };

  const handlePickReceipt = async () => {
    setError(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Necesitamos permiso para seleccionar la captura de tu galería.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.9,
      allowsEditing: false,
    });
    if (res.canceled || !res.assets?.length) return;

    const asset = res.assets[0];
    setError(null);
    setCompressing(true);
    try {
      const actions: ImageManipulator.Action[] = [];
      if (asset.width && asset.height && Math.max(asset.width, asset.height) > 1280) {
        actions.push(
          asset.width >= asset.height ? { resize: { width: 1280 } } : { resize: { height: 1280 } }
        );
      } else if (asset.width && asset.width > 1280) {
        actions.push({ resize: { width: 1280 } });
      }
      const compressed = await ImageManipulator.manipulateAsync(asset.uri, actions, {
        compress: 0.65,
        format: ImageManipulator.SaveFormat.JPEG,
      });
      setReceipt({
        uri: compressed.uri,
        name: `comprobante_${Date.now()}.jpg`,
        mimeType: 'image/jpeg',
      });
    } catch {
      const rawName = (asset.fileName || asset.uri.split('/').pop() || '').toLowerCase();
      const ext = rawName.includes('.') ? `.${rawName.split('.').pop()}` : '';
      const mimeByExt: Record<string, string> = {
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp',
      };
      const mimeType =
        asset.mimeType && mimeByExt[`.${asset.mimeType.split('/')[1]}`]
          ? asset.mimeType
          : mimeByExt[ext];
      if (!mimeType) {
        setError('Formato de imagen no compatible. Usa una captura JPG, PNG o WEBP.');
        setReceipt(null);
      } else {
        setReceipt({
          uri: asset.uri,
          name: asset.fileName || `comprobante_${Date.now()}${ext || '.jpg'}`,
          mimeType,
        });
      }
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async () => {
    const amount = Number(customAmount);
    const minAmount = config?.min_amount ?? 10000;
    const maxAmount = config?.max_amount ?? 2000000;

    if (!Number.isFinite(amount) || amount < minAmount || amount > maxAmount) {
      setError(`El monto debe estar entre ${formatCOP(minAmount)} y ${formatCOP(maxAmount)} COP.`);
      return;
    }
    if (!receipt) {
      setError('Adjunta la captura del comprobante de pago.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await submitTopUpRequest({
        amount,
        referenceHint: referenceHint.trim() || undefined,
        receiptUri: receipt.uri,
        receiptName: receipt.name,
        receiptMimeType: receipt.mimeType,
      });
      setSubmittedReq(created);
      onSubmitted();
    } catch (err: unknown) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'No se pudo enviar el comprobante. Intenta de nuevo.';
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const qrResolvedUrl = resolveTopUpQrUrl(config?.qr_url);
  const accentFg = isDark ? palette.text : palette.primary;
  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';
  const submitDisabled = submitting || compressing || config?.enabled === false;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={resetAndClose}>
      <View style={[styles.overlay, { backgroundColor: palette.bgOverlay }]}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[
            styles.sheet,
            polarity === 'light' ? NEU.raisedLight : NEU.raised,
            { backgroundColor: palette.surface, borderColor: palette.border },
          ]}
        >
          {submittedReq ? (
            <View style={styles.doneBox}>
              <View
                style={[
                  styles.doneIconTile,
                  { backgroundColor: COLORS.primary, borderColor: accentBorder },
                ]}
              >
                <Ionicons name="time-outline" size={32} color={COLORS.onPrimary} />
              </View>
              <Text style={[styles.doneTitle, { color: palette.text }]}>
                Comprobante en revisión
              </Text>
              <Text style={[styles.doneSubtitle, { color: palette.textSecondary }]}>
                Recibimos tu solicitud por {formatCOP(submittedReq.amount)} COP. Tu saldo se
                acreditará en cuanto se valide la transferencia.
              </Text>
              <View
                style={[
                  styles.doneMeta,
                  { backgroundColor: palette.bgFlat, borderColor: palette.border },
                ]}
              >
                <Text style={[styles.doneMetaText, TABULAR_NUMS, { color: palette.textSecondary }]}>
                  ID SOLICITUD: {submittedReq.id.slice(0, 12)}
                </Text>
                {submittedReq.reference_hint ? (
                  <Text style={[styles.doneMetaText, TABULAR_NUMS, { color: palette.text }]}>
                    REF. INDICADA: {submittedReq.reference_hint}
                  </Text>
                ) : null}
              </View>
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: COLORS.primary,
                    borderColor: accentBorder,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
                onPress={resetAndClose}
                accessibilityRole="button"
                accessibilityLabel="Entendido y cerrar recarga"
              >
                <Text style={[styles.primaryBtnText, { color: COLORS.onPrimary }]}>Entendido</Text>
              </Pressable>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <View style={styles.header}>
                <View style={styles.flexOne}>
                  <Text style={[styles.title, { color: palette.text }]}>{title}</Text>
                  <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
                    {subtitle}
                  </Text>
                </View>
                <Pressable
                  onPress={resetAndClose}
                  disabled={submitting}
                  style={({ pressed }) => [
                    styles.closeBtn,
                    {
                      backgroundColor: palette.bgFlat,
                      borderColor: palette.border,
                      opacity: submitting ? 0.5 : pressed ? 0.85 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: submitting }}
                  accessibilityLabel="Cerrar recarga Bre-B"
                >
                  <Ionicons name="close" size={20} color={palette.text} />
                </Pressable>
              </View>

              {loadingConfig ? (
                <View style={styles.loaderBox}>
                  <ActivityIndicator color={accentFg} />
                  <Text style={[styles.loaderText, { color: palette.textSecondary }]}>
                    Cargando datos Bre-B...
                  </Text>
                </View>
              ) : config && !config.can_request ? (
                <View
                  style={[
                    styles.blockedBox,
                    {
                      backgroundColor: palette.bgFlat,
                      borderColor: palette.border,
                      borderLeftColor: COLORS.amber,
                    },
                  ]}
                >
                  <Ionicons
                    name="shield-outline"
                    size={28}
                    color={isDark ? COLORS.amber : palette.text}
                  />
                  <Text style={[styles.blockedTitle, { color: palette.text }]}>
                    Recarga gestionada por tu Taller
                  </Text>
                  <Text style={[styles.blockedText, { color: palette.textSecondary }]}>
                    {config.blocked_reason ||
                      'Solo el dueño o gerente del taller puede solicitar recargas para la billetera compartida.'}
                  </Text>
                </View>
              ) : (
                <>
                  {/* Datos Bre-B */}
                  <View
                    style={[
                      styles.brebCard,
                      { backgroundColor: palette.bgFlat, borderColor: palette.border },
                    ]}
                  >
                    <View style={styles.brebTopRow}>
                      <View style={styles.flexOne}>
                        <Text style={[styles.brebBadge, { color: accentFg }]}>
                          LLAVE BRE-B / NEQUI / BANCOLOMBIA
                        </Text>
                        <Text style={[styles.payeeName, { color: palette.textSecondary }]}>
                          {config?.payee_name || 'ORVA Seguridad'}
                        </Text>
                        <Text selectable style={[styles.payeeKey, TABULAR_NUMS, { color: palette.text }]}>
                          {config?.payee_key || 'Llave aún no configurada'}
                        </Text>
                        {config?.payee_key ? (
                          <Pressable
                            style={({ pressed }) => [
                              styles.copyBtn,
                              {
                                backgroundColor: palette.surface,
                                borderColor: palette.border,
                                opacity: pressed ? 0.85 : 1,
                              },
                            ]}
                            onPress={handleShareKey}
                            accessibilityRole="button"
                            accessibilityLabel="Copiar o compartir llave Bre-B"
                          >
                            <Ionicons name="copy-outline" size={14} color={accentFg} />
                            <Text style={[styles.copyBtnText, { color: accentFg }]}>
                              Copiar / Compartir llave
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>

                      {qrResolvedUrl ? (
                        <View style={[styles.qrFrame, { borderColor: palette.border }]}>
                          <Image
                            source={{ uri: qrResolvedUrl }}
                            style={styles.qrImage}
                            resizeMode="contain"
                            accessibilityLabel="Código QR de pago Bre-B"
                          />
                        </View>
                      ) : (
                        <View
                          style={[
                            styles.qrPlaceholder,
                            { backgroundColor: palette.surface, borderColor: palette.border },
                          ]}
                        >
                          <Ionicons
                            name="qr-code-outline"
                            size={36}
                            color={palette.textSecondary}
                          />
                        </View>
                      )}
                    </View>
                    <Text style={[styles.brebHint, { color: palette.textSecondary }]}>
                      1. Transfiere desde Nequi, Bancolombia o cualquier banco usando la llave o QR.
                    </Text>
                  </View>

                  {/* Montos */}
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    2. Monto transferido (COP)
                  </Text>
                  <View
                    style={styles.presetsRow}
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Montos sugeridos de recarga"
                  >
                    {presetAmounts.map((amt) => {
                      const active = Number(customAmount) === amt;
                      return (
                        <Pressable
                          key={amt}
                          style={({ pressed }) => [
                            styles.presetBtn,
                            {
                              backgroundColor: active ? COLORS.primary : palette.bgFlat,
                              borderColor: active ? accentBorder : palette.border,
                              opacity: pressed ? 0.85 : 1,
                            },
                          ]}
                          onPress={() => setCustomAmount(String(amt))}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          accessibilityLabel={`Seleccionar ${formatCOP(amt)}`}
                        >
                          <Text
                            style={[
                              styles.presetText,
                              TABULAR_NUMS,
                              { color: active ? COLORS.onPrimary : palette.text },
                            ]}
                          >
                            {formatCOP(amt)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View
                    style={[
                      styles.inputWrap,
                      { backgroundColor: palette.bgFlat, borderColor: palette.border },
                    ]}
                  >
                    <Text style={[styles.currencyPrefix, { color: palette.textSecondary }]}>$</Text>
                    <TextInput
                      style={[styles.amountInput, TABULAR_NUMS, { color: palette.text }]}
                      keyboardType="numeric"
                      value={customAmount}
                      onChangeText={setCustomAmount}
                      placeholder="50000"
                      placeholderTextColor={palette.textSecondary}
                      accessibilityLabel="Monto transferido en pesos colombianos"
                    />
                  </View>

                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    Referencia o últimos 4 dígitos (opcional)
                  </Text>
                  <TextInput
                    style={[
                      styles.textInput,
                      {
                        backgroundColor: palette.bgFlat,
                        borderColor: palette.border,
                        color: palette.text,
                      },
                    ]}
                    value={referenceHint}
                    onChangeText={setReferenceHint}
                    maxLength={12}
                    placeholder="Ej: M1234 o 4821"
                    placeholderTextColor={palette.textSecondary}
                    accessibilityLabel="Referencia o últimos 4 dígitos del comprobante"
                  />

                  {/* Comprobante */}
                  <Text style={[styles.label, { color: palette.textSecondary }]}>
                    3. Captura del comprobante
                  </Text>
                  <Pressable
                    style={({ pressed }) => [
                      styles.uploadBox,
                      {
                        backgroundColor: palette.bgFlat,
                        borderColor: palette.border,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}
                    onPress={handlePickReceipt}
                    disabled={compressing || submitting}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: compressing || submitting, busy: compressing }}
                    accessibilityLabel={
                      receipt ? 'Cambiar captura de comprobante' : 'Subir captura de pago'
                    }
                  >
                    {compressing ? (
                      <View style={styles.uploadInner}>
                        <ActivityIndicator color={accentFg} />
                        <Text style={[styles.uploadHint, { color: palette.textSecondary }]}>
                          Optimizando captura...
                        </Text>
                      </View>
                    ) : receipt ? (
                      <View style={styles.receiptPreviewRow}>
                        <Image
                          source={{ uri: receipt.uri }}
                          style={[styles.receiptThumb, { borderColor: palette.border }]}
                        />
                        <View style={styles.flexOne}>
                          <Text style={[styles.receiptTitle, { color: palette.text }]}>
                            Captura adjunta
                          </Text>
                          <Text style={[styles.uploadHint, { color: palette.textSecondary }]}>
                            Toca para cambiar imagen
                          </Text>
                        </View>
                        <Ionicons name="checkmark-circle" size={22} color={accentFg} />
                      </View>
                    ) : (
                      <View style={styles.uploadInner}>
                        <Ionicons name="cloud-upload-outline" size={24} color={accentFg} />
                        <Text style={[styles.receiptTitle, { color: palette.text }]}>
                          Subir captura de pago
                        </Text>
                        <Text style={[styles.uploadHint, { color: palette.textSecondary }]}>
                          JPG, PNG o WEBP · compresión automática
                        </Text>
                      </View>
                    )}
                  </Pressable>

                  {error ? (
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
                      <Ionicons name="alert-circle" size={16} color={COLORS.red} />
                      <Text style={[styles.errorText, { color: palette.text }]}>{error}</Text>
                    </View>
                  ) : null}

                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      {
                        backgroundColor: COLORS.primary,
                        borderColor: accentBorder,
                        opacity: submitDisabled ? 0.65 : pressed ? 0.88 : 1,
                      },
                    ]}
                    onPress={handleSubmit}
                    disabled={submitDisabled}
                    accessibilityRole="button"
                    accessibilityLabel="Enviar comprobante de recarga"
                    accessibilityState={{ disabled: submitDisabled, busy: submitting }}
                  >
                    {submitting ? (
                      <View style={styles.loadingRow}>
                        <ActivityIndicator color={COLORS.onPrimary} size="small" />
                        <Text style={[styles.primaryBtnText, { color: COLORS.onPrimary }]}>
                          Enviando comprobante...
                        </Text>
                      </View>
                    ) : (
                      <Text
                        style={[
                          styles.primaryBtnText,
                          TABULAR_NUMS,
                          { color: COLORS.onPrimary },
                        ]}
                      >
                        Enviar comprobante ({formatCOP(Number(customAmount) || 0)})
                      </Text>
                    )}
                  </Pressable>
                </>
              )}
            </ScrollView>
          )}
        </KeyboardAvoidingView>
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
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: RADIUS.md,
    borderTopRightRadius: RADIUS.md,
    borderWidth: 1,
    borderBottomWidth: 0,
    padding: 20,
    maxHeight: '92%',
    paddingBottom: Platform.OS === 'ios' ? 36 : 22,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 14,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  loaderBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  loaderText: {
    fontSize: 13,
    fontWeight: '600',
  },
  blockedBox: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
    padding: 18,
    alignItems: 'center',
    gap: 8,
    marginVertical: 12,
  },
  blockedTitle: {
    fontWeight: '700',
    fontSize: 15,
    textAlign: 'center',
  },
  blockedText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  brebCard: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 14,
    marginBottom: 16,
    gap: 10,
  },
  brebTopRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  brebBadge: {
    fontSize: 10,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    letterSpacing: 0.6,
  },
  payeeName: {
    fontSize: 13,
    marginTop: 4,
    fontWeight: '600',
  },
  payeeKey: {
    fontSize: 17,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    marginTop: 2,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 8,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.control,
    borderWidth: 1,
  },
  copyBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  qrFrame: {
    padding: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  qrImage: {
    width: 84,
    height: 84,
  },
  qrPlaceholder: {
    width: 92,
    height: 92,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brebHint: {
    fontSize: 11,
    lineHeight: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  presetBtn: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 4,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontWeight: '700',
    fontSize: 11,
    fontFamily: MONO_FONT,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    marginBottom: 12,
    minHeight: 48,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '700',
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 17,
    paddingVertical: 10,
    fontWeight: '700',
    fontFamily: MONO_FONT,
  },
  textInput: {
    borderWidth: 1,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    paddingVertical: 11,
    minHeight: 48,
    fontSize: 14,
    marginBottom: 14,
  },
  uploadBox: {
    borderWidth: 1,
    borderRadius: RADIUS.control,
    padding: 14,
    minHeight: 72,
    justifyContent: 'center',
    marginBottom: 14,
  },
  uploadInner: {
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  receiptPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  receiptThumb: {
    width: 52,
    height: 52,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  receiptTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  uploadHint: {
    fontSize: 11,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderLeftWidth: 3,
    padding: 11,
    borderRadius: RADIUS.sharp,
    marginBottom: 12,
  },
  errorText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    width: '100%',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: MONO_FONT,
  },
  doneBox: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 12,
  },
  doneIconTile: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  doneSubtitle: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  doneMeta: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    padding: 12,
    width: '100%',
    gap: 4,
    marginVertical: 4,
  },
  doneMetaText: {
    fontSize: 12,
    fontFamily: MONO_FONT,
  },
});
