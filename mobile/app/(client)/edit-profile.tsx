import React, { useState } from 'react';
import {
  ActivityIndicator,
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
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS, DOCK_CLEARANCE, MONO_FONT, RADIUS, TABULAR_NUMS } from '@/constants/theme';
import { fetchWithAuth } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useAppTheme } from '@/lib/theme-context';

export default function EditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const { palette, isDark } = useAppTheme();

  const initialCity = (user as { city?: string } | null)?.city || '';
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [city, setCity] = useState(initialCity);
  const [isSaving, setIsSaving] = useState(false);

  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Error', 'El nombre es obligatorio');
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
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || 'No se pudo actualizar el perfil');
      }
      await refreshUser();
      Alert.alert('Perfil actualizado', 'Tus datos han sido guardados correctamente.', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el perfil';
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
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(insets.top, 16) + 8, paddingBottom: DOCK_CLEARANCE },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Volver a ajustes"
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
          <Text style={[styles.headerTitle, { color: palette.text }]}>Editar Perfil</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Phone (read-only) */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>TELÉFONO</Text>
          <View
            style={[
              styles.input,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Ionicons name="call-outline" size={18} color={palette.textSecondary} />
            <Text style={[styles.disabledText, TABULAR_NUMS, { color: palette.textSecondary }]}>
              {user?.phone || '—'}
            </Text>
            <View
              style={[
                styles.lockedBadge,
                { backgroundColor: palette.surface, borderColor: palette.border },
              ]}
            >
              <Ionicons name="lock-closed" size={12} color={palette.textSecondary} />
            </View>
          </View>
        </View>

        {/* Full Name */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>NOMBRE COMPLETO</Text>
          <View
            style={[
              styles.input,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Ionicons name="person-outline" size={18} color={palette.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: palette.text }]}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Tu nombre"
              placeholderTextColor={palette.textSecondary}
              autoCapitalize="words"
              accessibilityLabel="Nombre completo"
            />
          </View>
        </View>

        {/* Email */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>CORREO ELECTRÓNICO</Text>
          <View
            style={[
              styles.input,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Ionicons name="mail-outline" size={18} color={palette.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: palette.text }]}
              value={email}
              onChangeText={setEmail}
              placeholder="tu@email.com"
              placeholderTextColor={palette.textSecondary}
              keyboardType="email-address"
              autoCapitalize="none"
              accessibilityLabel="Correo electrónico"
            />
          </View>
        </View>

        {/* City */}
        <View style={styles.fieldGroup}>
          <Text style={[styles.label, { color: palette.textSecondary }]}>CIUDAD</Text>
          <View
            style={[
              styles.input,
              { backgroundColor: palette.bgFlat, borderColor: palette.border },
            ]}
          >
            <Ionicons name="location-outline" size={18} color={palette.textSecondary} />
            <TextInput
              style={[styles.textInput, { color: palette.text }]}
              value={city}
              onChangeText={setCity}
              placeholder="Ej: Medellín"
              placeholderTextColor={palette.textSecondary}
              accessibilityLabel="Ciudad"
            />
          </View>
        </View>

        {/* Save */}
        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          accessibilityRole="button"
          accessibilityLabel="Guardar cambios de perfil"
          accessibilityState={{ disabled: isSaving, busy: isSaving }}
          style={({ pressed }) => [
            styles.saveBtn,
            {
              backgroundColor: COLORS.primary,
              borderColor: accentBorder,
              opacity: isSaving ? 0.72 : pressed ? 0.88 : 1,
            },
          ]}
        >
          {isSaving ? (
            <ActivityIndicator color={COLORS.onPrimary} />
          ) : (
            <>
              <Ionicons name="checkmark-circle" size={18} color={COLORS.onPrimary} />
              <Text style={[styles.saveBtnText, { color: COLORS.onPrimary }]}>
                Guardar Cambios
              </Text>
            </>
          )}
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 22,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800' },
  headerSpacer: { width: 44 },
  fieldGroup: { marginBottom: 16 },
  label: {
    fontSize: 11,
    fontWeight: '700',
    fontFamily: MONO_FONT,
    letterSpacing: 0.7,
    marginBottom: 8,
  },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    borderRadius: RADIUS.control,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    padding: 0,
  },
  disabledText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: MONO_FONT,
  },
  lockedBadge: {
    width: 24,
    height: 24,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    marginTop: 18,
  },
  saveBtnText: { fontSize: 15, fontWeight: '700' },
});
