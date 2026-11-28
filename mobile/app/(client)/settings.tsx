import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { NeuIcon } from '@/components/neu';
import {
  COLORS,
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
} from '@/constants/theme';
import { API_URL, fetchWithAuth } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { type ThemePreference, useAppTheme } from '@/lib/theme-context';

type IconName = keyof typeof Ionicons.glyphMap;

interface UploadFilePart {
  uri: string;
  name: string;
  type: string;
}

const POLARITY_OPTIONS: readonly {
  id: ThemePreference;
  label: string;
  icon: IconName;
}[] = [
  { id: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
  { id: 'dark', label: 'Oscuro', icon: 'moon-outline' },
  { id: 'light', label: 'Claro', icon: 'sunny-outline' },
];

export default function ClientSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, refreshUser, logout } = useAuth();
  const { palette, polarity, preference, setPreference, isDark } = useAppTheme();
  const [isUploading, setIsUploading] = useState(false);
  const [notifications, setNotifications] = useState(true);
  const staticUrl = API_URL.replace(/\/api\/?$/, '');
  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';

  const handleChangeAvatar = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;

    setIsUploading(true);
    try {
      const compressed = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 400 } }],
        { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
      );

      const formData = new FormData();
      const avatarPart: UploadFilePart = {
        uri: compressed.uri,
        name: 'avatar.jpg',
        type: 'image/jpeg',
      };
      formData.append('file', avatarPart as unknown as Blob);
      const res = await fetchWithAuth('/uploads/avatar', { method: 'POST', body: formData });
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        throw new Error(errData?.detail || 'No se pudo actualizar la foto');
      }
      await refreshUser();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar la foto';
      Alert.alert('Error', msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Deseas salir de tu cuenta?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: logout },
    ]);
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Eliminar cuenta',
      'Esta acción borrará tus datos permanentemente y no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await fetchWithAuth('/auth/me', { method: 'DELETE' });
              if (!res.ok) {
                const errData = await res.json().catch(() => null);
                throw new Error(errData?.detail || 'No se pudo eliminar la cuenta');
              }
              Alert.alert('Cuenta eliminada', 'Tus datos han sido eliminados.');
              logout();
            } catch (e: unknown) {
              const msg = e instanceof Error ? e.message : 'No se pudo eliminar la cuenta';
              Alert.alert('Error', msg);
            }
          },
        },
      ]
    );
  };

  const renderMenuItem = (
    icon: IconName,
    title: string,
    onPress: () => void,
    destructive = false,
    isLast = false
  ) => (
    <Pressable
      style={({ pressed }) => [
        styles.menuItem,
        {
          borderBottomColor: palette.border,
          borderBottomWidth: isLast ? 0 : 1,
          borderLeftWidth: destructive ? 3 : 0,
          borderLeftColor: destructive ? COLORS.red : 'transparent',
          backgroundColor: pressed ? palette.bgFlat : 'transparent',
        },
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <NeuIcon
        name={icon}
        color={destructive ? COLORS.red : palette.text}
        size={38}
        inset
        polarity={polarity}
      />
      <Text style={[styles.menuText, { color: palette.text }]}>{title}</Text>
      <Ionicons name="chevron-forward" size={18} color={palette.textSecondary} />
    </Pressable>
  );

  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 16) + 12, paddingBottom: DOCK_CLEARANCE },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Ajustes</Text>
      </View>

      {/* Profile Card */}
      <View
        style={[
          styles.profileCard,
          raisedCardStyle,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <Pressable
          onPress={handleChangeAvatar}
          disabled={isUploading}
          accessibilityRole="button"
          accessibilityLabel="Cambiar foto de perfil"
          accessibilityState={{ disabled: isUploading, busy: isUploading }}
          style={({ pressed }) => [
            styles.avatarWrap,
            {
              backgroundColor: palette.bgFlat,
              borderColor: palette.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          {user?.avatar_url ? (
            <Image
              source={{
                uri: user.avatar_url.startsWith('http')
                  ? user.avatar_url
                  : `${staticUrl}${user.avatar_url}`,
              }}
              style={styles.avatar}
              accessibilityLabel="Foto de perfil del cliente"
            />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: COLORS.primary }]}>
              <Text style={[styles.avatarText, { color: COLORS.onPrimary }]}>
                {user?.full_name?.[0]?.toUpperCase() || 'U'}
              </Text>
            </View>
          )}
          <View
            style={[
              styles.cameraIcon,
              {
                backgroundColor: COLORS.primary,
                borderColor: accentBorder,
              },
            ]}
          >
            {isUploading ? (
              <ActivityIndicator size="small" color={COLORS.onPrimary} />
            ) : (
              <Ionicons name="camera" size={12} color={COLORS.onPrimary} />
            )}
          </View>
        </Pressable>
        <View style={styles.profileInfo}>
          <Text style={[styles.profileName, { color: palette.text }]} numberOfLines={1}>
            {user?.full_name || 'Mi Perfil'}
          </Text>
          <Text style={[styles.profilePhone, TABULAR_NUMS, { color: palette.textSecondary }]}>
            {user?.phone || 'Sin teléfono'}
          </Text>
          {user?.email ? (
            <Text style={[styles.profileEmail, { color: palette.textSecondary }]} numberOfLines={1}>
              {user.email}
            </Text>
          ) : null}
        </View>
      </View>

      {/* Polarity Switcher */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>APARIENCIA ORVA</Text>
      <View
        style={[
          styles.sectionCard,
          raisedCardStyle,
          styles.polarityCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View
          style={styles.polarityRow}
          accessibilityRole="radiogroup"
          accessibilityLabel="Seleccionar polaridad visual"
        >
          {POLARITY_OPTIONS.map((opt) => {
            const active = preference === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => setPreference(opt.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Tema ${opt.label}`}
                style={({ pressed }) => [
                  styles.polarityBtn,
                  {
                    backgroundColor: active ? COLORS.primary : palette.bgFlat,
                    borderColor: active ? accentBorder : palette.border,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <Ionicons
                  name={opt.icon}
                  size={15}
                  color={active ? COLORS.onPrimary : palette.text}
                />
                <Text
                  style={[
                    styles.polarityLabel,
                    { color: active ? COLORS.onPrimary : palette.text },
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Preferencias */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>PREFERENCIAS</Text>
      <View
        style={[
          styles.sectionCard,
          raisedCardStyle,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        <View style={[styles.menuItem, { borderBottomWidth: 0 }]}>
          <NeuIcon
            name="notifications-outline"
            color={palette.text}
            size={38}
            inset
            polarity={polarity}
          />
          <Text style={[styles.menuText, { color: palette.text }]}>Notificaciones push</Text>
          <Switch
            value={notifications}
            onValueChange={setNotifications}
            trackColor={{ false: palette.sunken, true: COLORS.primary }}
            thumbColor={notifications ? COLORS.onPrimary : palette.textSecondary}
            ios_backgroundColor={palette.sunken}
            accessibilityLabel="Activar notificaciones push"
          />
        </View>
      </View>

      {/* Cuenta */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>CUENTA</Text>
      <View
        style={[
          styles.sectionCard,
          raisedCardStyle,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        {renderMenuItem('person-outline', 'Editar perfil', () =>
          router.push('/(client)/edit-profile' as Href)
        )}
        {renderMenuItem('shield-checkmark-outline', 'Privacidad y datos', () =>
          router.push('/(client)/privacy' as Href)
        )}
        {renderMenuItem('document-text-outline', 'Términos y condiciones', () =>
          router.push('/(client)/terms' as Href)
        )}
        {renderMenuItem('trash-outline', 'Eliminar cuenta', handleDeleteAccount, true, true)}
      </View>

      {/* Soporte */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>SOPORTE</Text>
      <View
        style={[
          styles.sectionCard,
          raisedCardStyle,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}
      >
        {renderMenuItem('help-circle-outline', 'Centro de ayuda', () =>
          router.push('/(client)/help' as Href)
        )}
        {renderMenuItem(
          'chatbubble-outline',
          'Contactar soporte técnico',
          () => router.push('/(client)/support' as Href),
          false,
          true
        )}
      </View>

      {/* Logout */}
      <Pressable
        style={({ pressed }) => [
          styles.logoutButton,
          raisedCardStyle,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
            borderLeftColor: COLORS.red,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
        onPress={handleLogout}
        accessibilityRole="button"
        accessibilityLabel="Cerrar sesión"
      >
        <Ionicons name="log-out-outline" size={18} color={COLORS.red} />
        <Text style={[styles.logoutText, { color: palette.text }]}>Cerrar sesión</Text>
      </Pressable>

      <Text style={[styles.version, TABULAR_NUMS, { color: palette.textSecondary }]}>
        ORVA · v1.0.0
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20 },
  header: { marginBottom: 18 },
  headerTitle: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },

  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: 16,
    marginBottom: 22,
  },
  avatarWrap: {
    width: 66,
    height: 66,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    padding: 2,
    position: 'relative',
  },
  avatar: { width: 60, height: 60, borderRadius: RADIUS.sharp, overflow: 'hidden' },
  avatarFallback: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 22, fontWeight: '800' },
  cameraIcon: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 24,
    height: 24,
    borderRadius: RADIUS.sharp,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  profileInfo: { flex: 1 },
  profileName: { fontSize: 18, fontWeight: '700' },
  profilePhone: { fontSize: 13, fontFamily: MONO_FONT, marginTop: 2 },
  profileEmail: { fontSize: 12, marginTop: 2 },

  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    fontFamily: MONO_FONT,
    letterSpacing: 1.1,
    marginBottom: 8,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  sectionCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 18,
  },
  polarityCard: {
    padding: 8,
  },
  polarityRow: {
    flexDirection: 'row',
    gap: 8,
  },
  polarityBtn: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 8,
  },
  polarityLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  menuText: { flex: 1, fontSize: 15, fontWeight: '600' },

  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    borderLeftWidth: 3,
    marginTop: 4,
  },
  logoutText: { fontSize: 15, fontWeight: '700' },
  version: {
    textAlign: 'center',
    fontSize: 11,
    fontFamily: MONO_FONT,
    fontWeight: '600',
    marginTop: 20,
  },
});
