import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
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
import { NeuButton, NeuFlatReadout, NeuWell } from '@/components/neu';
import { useAuth } from '@/lib/auth-context';
import { fetchWithAuth } from '@/lib/api';

export default function TechEditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, isDark } = useAppTheme();
  const raisedSmSurface = isDark ? NEU.raisedSm : NEU.raisedLight;

  const { user, refreshUser } = useAuth();
  const rawCity =
    user && 'city' in user ? (user as { city?: unknown }).city : undefined;
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [city, setCity] = useState(typeof rawCity === 'string' ? rawCity : '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Campo obligatorio', 'El nombre completo es requerido.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetchWithAuth('/auth/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName.trim(),
          email: email.trim() || null,
          city: city.trim() || null,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(errData.detail || 'No se pudo actualizar el perfil');
      }
      await refreshUser();
      Alert.alert('Perfil actualizado', 'Tus datos han sido guardados.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar';
      Alert.alert('Error', msg);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: palette.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView contentContainerStyle={{ paddingBottom: DOCK_CLEARANCE }}>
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
          <Text style={[styles.headerTitle, { color: palette.text }]}>Editar Perfil</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>TELÉFONO</Text>
          <NeuFlatReadout style={styles.readOnlyRow}>
            <Ionicons name="call-outline" size={18} color={palette.textSecondary} />
            <Text style={[styles.disabledText, { color: palette.textSecondary }]}>
              {user?.phone || '—'}
            </Text>
            <View
              style={[
                styles.lockedBadge,
                { backgroundColor: palette.bg, borderColor: palette.borderNeutral },
              ]}
            >
              <Ionicons name="lock-closed" size={11} color={palette.textSecondary} />
            </View>
          </NeuFlatReadout>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>NOMBRE COMPLETO</Text>
          <NeuWell style={styles.inputWell}>
            <Ionicons name="person-outline" size={18} color={palette.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: palette.text }]}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Tu nombre"
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="Nombre completo"
              autoCapitalize="words"
            />
          </NeuWell>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>CORREO ELECTRÓNICO</Text>
          <NeuWell style={styles.inputWell}>
            <Ionicons name="mail-outline" size={18} color={palette.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: palette.text }]}
              value={email}
              onChangeText={setEmail}
              placeholder="tu@email.com"
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="Correo electrónico"
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </NeuWell>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>CIUDAD</Text>
          <NeuWell style={styles.inputWell}>
            <Ionicons name="location-outline" size={18} color={palette.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: palette.text }]}
              value={city}
              onChangeText={setCity}
              placeholder="Ej: Medellín"
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="Ciudad"
            />
          </NeuWell>
        </View>

        <View style={styles.ctaWrap}>
          <NeuButton
            label="GUARDAR CAMBIOS →"
            icon="checkmark-circle-outline"
            ledTone="violet"
            loading={isSaving}
            onPress={handleSave}
          />
        </View>
      </ScrollView>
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
    marginBottom: 20,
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
  fieldGroup: {
    marginHorizontal: 20,
    marginBottom: 18,
  },
  label: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
    marginBottom: 8,
    marginLeft: 2,
  },
  readOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  disabledText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  lockedBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputWell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    fontSize: 15,
    fontWeight: '600',
    paddingVertical: 10,
  },
  ctaWrap: {
    marginHorizontal: 20,
    marginTop: 12,
  },
});
