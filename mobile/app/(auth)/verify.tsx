import React, { useState, useRef, useEffect } from 'react';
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  verifyOTP,
  verifyFirebaseToken,
  saveTokens,
  saveUser,
  getCurrentUser,
} from '@/lib/api';
import {
  confirmMobileFirebaseOTP,
  getConfirmationResult,
} from '@/lib/firebase-auth';
import { useAuth } from '@/lib/auth-context';
import { useAppTheme } from '@/lib/theme-context';
import { MONO_FONT, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { OrvaLogo } from '@/components/brand/orva-logo';
import { NeuButton, NeuCard, NeuFlatReadout, NeuWell } from '@/components/neu';

function formatDisplayPhone(p?: string): string {
  if (!p) return '';
  if (p.startsWith('+52')) {
    const digits = p.slice(3);
    const masked = digits.length >= 10 ? `${digits.slice(0, 2)} *** ${digits.slice(-4)}` : digits;
    return `MX +52 ${masked}`;
  }
  if (p.startsWith('+57')) {
    const digits = p.slice(3);
    const masked = digits.length >= 10 ? `${digits.slice(0, 3)} *** ${digits.slice(-4)}` : digits;
    return `CO +57 ${masked}`;
  }
  return p;
}

export default function VerifyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { polarity, palette } = useAppTheme();
  const { loginUser } = useAuth();
  const { phone, provider } = useLocalSearchParams<{ phone: string; provider?: string }>();
  const [code, setCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showSpamHint, setShowSpamHint] = useState(false);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 300);
    const spamTimer = setTimeout(() => setShowSpamHint(true), 15000);
    return () => {
      clearTimeout(focusTimer);
      clearTimeout(spamTimer);
    };
  }, []);

  const handleVerify = async () => {
    if (code.length < 6) return;
    setIsLoading(true);
    try {
      let result;
      if (provider === 'legacy' && __DEV__) {
        result = await verifyOTP(phone || '', code);
      } else {
        if (!getConfirmationResult()) {
          throw new Error('La sesión de verificación expiró. Vuelve atrás y solicita un nuevo código.');
        }
        result = await verifyFirebaseToken(await confirmMobileFirebaseOTP(code));
      }

      if (result.access_token) {
        await saveTokens(result.access_token, result.refresh_token);
        const userRes = await getCurrentUser();
        if (userRes.user) {
          await saveUser(userRes.user);
          loginUser(userRes.user);
        }
      }
    } catch (err: unknown) {
      const message = err instanceof Error && err.message ? err.message : 'Intenta de nuevo';
      Alert.alert('Código incorrecto', message);
    } finally {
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
            paddingTop: Math.max(insets.top, 20) + 12,
            paddingBottom: Math.max(insets.bottom, 24) + 16,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver a ingresar teléfono"
            onPress={() => router.back()}
            style={[
              styles.backBtn,
              { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
            ]}
          >
            <Ionicons name="arrow-back" size={20} color={palette.text} />
          </Pressable>
          <OrvaLogo size="sm" tone="adaptive" badgeLabel="VERIFICACIÓN" />
        </View>

        <NeuCard polarity={polarity} style={styles.card}>
          <Text style={[styles.title, { color: palette.text }]}>Verificación SMS</Text>
          <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
            Ingresa el código de 6 dígitos enviado a{' '}
            <Text style={[styles.phoneHighlight, { color: palette.text }]}>
              {formatDisplayPhone(phone)}
            </Text>
          </Text>

          <NeuWell polarity={polarity} style={styles.codeWell}>
            <TextInput
              ref={inputRef}
              style={[styles.codeInput, { color: palette.text }]}
              placeholder="000000"
              placeholderTextColor={palette.textSecondary}
              keyboardType="number-pad"
              autoComplete="sms-otp"
              textContentType="oneTimeCode"
              accessibilityLabel="Código de verificación de 6 dígitos"
              maxLength={6}
              value={code}
              onChangeText={(value) => setCode(value.replace(/[^0-9]/g, '').slice(0, 6))}
              textAlign="center"
            />
          </NeuWell>

          {showSpamHint && code.length < 6 && (
            <NeuFlatReadout
              polarity={polarity}
              style={[
                styles.spamHintBox,
                { borderLeftWidth: 3, borderLeftColor: palette.amber },
              ]}
            >
              <Text style={[styles.spamHintText, { color: palette.text }]}>
                ¿No ves el SMS? Revisa la carpeta Spam y bloqueados en tu app de Mensajes.
              </Text>
            </NeuFlatReadout>
          )}

          <NeuButton
            label="VERIFICAR CÓDIGO →"
            icon="lock-closed-outline"
            tone="primary"
            ledTone="violet"
            polarity={polarity}
            loading={isLoading}
            disabled={code.length < 6 || isLoading}
            onPress={handleVerify}
          />
        </NeuCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    padding: 20,
    borderRadius: RADIUS.md,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 24,
  },
  phoneHighlight: {
    fontFamily: MONO_FONT,
    fontWeight: '700',
    ...TABULAR_NUMS,
  },
  codeWell: {
    borderRadius: RADIUS.sharp,
    marginBottom: 22,
  },
  spamHintBox: {
    padding: 12,
    marginBottom: 18,
  },
  spamHintText: {
    fontSize: 12,
    lineHeight: 18,
    fontWeight: '600',
  },
  codeInput: {
    width: '100%',
    fontFamily: MONO_FONT,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 12,
    paddingVertical: 18,
    paddingHorizontal: 16,
    ...TABULAR_NUMS,
  },
});
