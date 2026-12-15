import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  getCurrentUser,
  requestOTP,
  saveTokens,
  saveUser,
  verifyFirebaseToken,
} from '@/lib/api';
import {
  sendMobileFirebaseOTP,
  subscribeMobileFirebaseAutoVerify,
} from '@/lib/firebase-auth';
import { useAuth } from '@/lib/auth-context';
import { useAppTheme } from '@/lib/theme-context';
import { MONO_FONT, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { OrvaLogo } from '@/components/brand/orva-logo';
import { NeuButton, NeuCard, NeuWell } from '@/components/neu';

type CountryKey = 'CO' | 'MX';

interface CountryConfig {
  key: CountryKey;
  name: string;
  codeBadge: string;
  dialCode: string;
  placeholder: string;
}

const COUNTRIES: Record<CountryKey, CountryConfig> = {
  CO: {
    key: 'CO',
    name: 'Colombia',
    codeBadge: 'CO',
    dialCode: '+57',
    placeholder: '300 123 4567',
  },
  MX: {
    key: 'MX',
    name: 'México',
    codeBadge: 'MX',
    dialCode: '+52',
    placeholder: '55 1234 5678',
  },
};

function getFirebaseErrorCode(err: unknown): string | undefined {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { polarity, palette } = useAppTheme();
  const { loginUser } = useAuth();
  const [selectedCountry, setSelectedCountry] = useState<CountryKey>('CO');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const handledRef = useRef(false);

  const currentCountry = COUNTRIES[selectedCountry];

  const handleRequestOTP = async () => {
    if (phone.length < 10) {
      setError(`Ingresa los 10 dígitos de tu línea de ${currentCountry.name}`);
      return;
    }
    setIsLoading(true);
    setError('');
    handledRef.current = false;
    let unsubscribeAutoVerify: (() => void) | null = null;
    try {
      const fullPhone = phone.startsWith('+') ? phone : `${currentCountry.dialCode}${phone}`;
      unsubscribeAutoVerify = subscribeMobileFirebaseAutoVerify(fullPhone, async (idToken) => {
        if (handledRef.current) return;
        handledRef.current = true;
        try {
          const result = await verifyFirebaseToken(idToken);
          if (result.access_token) {
            await saveTokens(result.access_token, result.refresh_token);
            const userRes = await getCurrentUser();
            if (userRes.user) {
              await saveUser(userRes.user);
              loginUser(userRes.user);
            }
          }
        } catch (autoErr: unknown) {
          handledRef.current = false;
          const autoMsg = getErrorMessage(autoErr, 'No se pudo completar el inicio de sesión.');
          Alert.alert('Error', autoMsg);
          setError(autoMsg);
        } finally {
          setIsLoading(false);
        }
      });

      try {
        await sendMobileFirebaseOTP(fullPhone);
        if (!handledRef.current) {
          handledRef.current = true;
          router.push({ pathname: '/(auth)/verify', params: { phone: fullPhone, provider: 'firebase' } });
        }
      } catch (fbErr: unknown) {
        if (handledRef.current) return;
        console.warn('Firebase Phone Auth error:', fbErr);
        const code = getFirebaseErrorCode(fbErr);
        if (code === 'auth/invalid-phone-number') {
          throw new Error('El número telefónico no es válido para envío de SMS.');
        } else if (code === 'auth/too-many-requests') {
          throw new Error(
            'Firebase bloqueó temporalmente esta línea por demasiados intentos (puede tardar varias horas). Intenta más tarde o usa otra línea.'
          );
        } else if (code === 'auth/quota-exceeded') {
          throw new Error('Cuota de SMS superada temporalmente.');
        } else if (code === 'auth/billing-not-enabled') {
          throw new Error('El servicio SMS de Firebase requiere Plan Blaze activo en la consola de Firebase.');
        } else if (code === 'auth/operation-not-allowed') {
          throw new Error('El proveedor de autenticación por teléfono o la región no están habilitados en Firebase.');
        } else if (code === 'auth/app-not-authorized' || code === 'auth/missing-client-identifier') {
          throw new Error('La app móvil no está autorizada en Firebase (verifica SHA-1/SHA-256 y Play Integrity).');
        } else if (code === 'auth/captcha-check-failed') {
          throw new Error('No se pudo validar el reCAPTCHA en el navegador del dispositivo. Verifica la firma SHA-256 o intenta de nuevo.');
        } else if (code === 'auth/web-context-cancelled') {
          throw new Error('Se cerró la ventana de verificación reCAPTCHA antes de completar el envío.');
        } else if (code === 'auth/network-request-failed') {
          throw new Error('Sin conexión estable para contactar Firebase. Verifica tu internet e intenta de nuevo.');
        } else if (code === 'auth/timeout') {
          throw new Error('La verificación reCAPTCHA tardó demasiado o no devolvió respuesta. Intenta nuevamente.');
        }
        if (__DEV__) {
          await requestOTP(fullPhone);
          router.push({ pathname: '/(auth)/verify', params: { phone: fullPhone, provider: 'legacy' } });
        } else {
          throw new Error(getErrorMessage(fbErr, 'No se pudo enviar el código SMS por Firebase.'));
        }
      }
    } catch (err: unknown) {
      if (!handledRef.current) {
        const message = getErrorMessage(err, 'Error al enviar el código');
        Alert.alert('Error', message);
        setError(message);
      }
    } finally {
      unsubscribeAutoVerify?.();
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 24) + 16,
            paddingBottom: Math.max(insets.bottom, 24) + 16,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.logoContainer}>
          <OrvaLogo size="lg" tone="adaptive" />
          <Text style={[styles.eyebrow, { color: palette.textSecondary }]}>
            CONTROL &amp; ASISTENCIA VEHICULAR
          </Text>
        </View>

        <NeuCard polarity={polarity} style={styles.card}>
          <Text style={[styles.cardTitle, { color: palette.text }]}>Iniciar Sesión</Text>
          <Text style={[styles.cardSubtitle, { color: palette.textSecondary }]}>
            Ingresa tu línea para recibir el código de verificación SMS
          </Text>

          <NeuWell accessibilityRole="tablist" polarity={polarity} style={styles.countrySelector}>
            {(['CO', 'MX'] as const).map((key) => {
              const cfg = COUNTRIES[key];
              const isSelected = selectedCountry === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityLabel={`${cfg.name} (${cfg.dialCode})`}
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.countryTab,
                    {
                      backgroundColor: isSelected ? palette.surfaceHigh : 'transparent',
                      borderColor: isSelected ? palette.borderNeutral : 'transparent',
                      borderLeftColor: isSelected ? palette.primary : 'transparent',
                      borderLeftWidth: isSelected ? 3 : 0,
                      borderWidth: isSelected ? 1 : 0,
                    },
                  ]}
                  onPress={() => {
                    setSelectedCountry(key);
                    setError('');
                  }}
                >
                  <Text
                    style={[
                      styles.countryTabText,
                      { color: isSelected ? palette.text : palette.textSecondary },
                    ]}
                  >
                    {cfg.codeBadge} · {cfg.name} ({cfg.dialCode})
                  </Text>
                </Pressable>
              );
            })}
          </NeuWell>

          <NeuWell polarity={polarity} style={styles.inputContainer}>
            <View style={[styles.prefix, { borderRightColor: palette.borderNeutral }]}>
              <Text style={[styles.prefixText, { color: palette.text }]}>
                {currentCountry.codeBadge} {currentCountry.dialCode}
              </Text>
            </View>
            <TextInput
              style={[styles.input, { color: palette.text }]}
              placeholder={currentCountry.placeholder}
              placeholderTextColor={palette.textSecondary}
              keyboardType="phone-pad"
              accessibilityLabel={`Número celular de ${currentCountry.name}`}
              value={phone}
              onChangeText={(text) => {
                let cleaned = text.trim();
                if (cleaned.startsWith('+52') || (cleaned.startsWith('52') && cleaned.length > 10)) {
                  setSelectedCountry('MX');
                  cleaned = cleaned.startsWith('+52') ? cleaned.slice(3) : cleaned.slice(2);
                } else if (cleaned.startsWith('+57') || (cleaned.startsWith('57') && cleaned.length > 10)) {
                  setSelectedCountry('CO');
                  cleaned = cleaned.startsWith('+57') ? cleaned.slice(3) : cleaned.slice(2);
                }
                cleaned = cleaned.replace(/[^0-9]/g, '').slice(0, 10);
                setPhone(cleaned);
                setError('');
              }}
              maxLength={10}
            />
          </NeuWell>

          {error ? (
            <View
              accessibilityRole="alert"
              style={[
                styles.errorBox,
                {
                  backgroundColor: palette.bgFlat,
                  borderColor: palette.borderNeutral,
                  borderLeftColor: palette.red,
                },
              ]}
            >
              <Ionicons name="alert-circle-outline" size={16} color={palette.text} />
              <Text style={[styles.errorText, { color: palette.text }]}>{error}</Text>
            </View>
          ) : null}

          <NeuButton
            label="SOLICITAR CÓDIGO →"
            icon="shield-checkmark-outline"
            tone="primary"
            ledTone="violet"
            polarity={polarity}
            loading={isLoading}
            disabled={isLoading || phone.length < 10}
            onPress={handleRequestOTP}
            style={styles.submitBtn}
          />
        </NeuCard>

        <Text style={[styles.footer, { color: palette.textSecondary }]}>
          Técnicos certificados · Cobertura 24/7
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 28,
    gap: 10,
  },
  eyebrow: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.8,
    textAlign: 'center',
  },
  card: {
    padding: 20,
    borderRadius: RADIUS.md,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  cardSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  countrySelector: {
    flexDirection: 'row',
    padding: 4,
    marginBottom: 14,
    gap: 6,
    borderRadius: RADIUS.control,
  },
  countryTab: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sharp,
  },
  countryTabText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    marginBottom: 14,
    borderRadius: RADIUS.sharp,
    overflow: 'hidden',
  },
  prefix: {
    paddingHorizontal: 14,
    minHeight: 54,
    justifyContent: 'center',
    borderRightWidth: 1,
  },
  prefixText: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontFamily: MONO_FONT,
    fontSize: 17,
    letterSpacing: 1,
    ...TABULAR_NUMS,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  submitBtn: {
    marginTop: 4,
  },
  footer: {
    textAlign: 'center',
    fontFamily: MONO_FONT,
    fontSize: 12,
    marginTop: 28,
  },
});
