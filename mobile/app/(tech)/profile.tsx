import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { useAuth } from '@/lib/auth-context';
import { API_URL, fetchWithAuth } from '@/lib/api';
import {
  COLORS,
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  SPACING,
  TABULAR_NUMS,
} from '@/constants/theme';
import { type ThemePreference, useAppTheme } from '@/lib/theme-context';
import { NeuButton, NeuFlatReadout, NeuIcon } from '@/components/neu';

type IconName = keyof typeof Ionicons.glyphMap;

interface TechServiceSummary {
  status?: string;
}

interface TechProfileData {
  rank?: string;
  rank_points?: number;
  average_rating?: number | null;
}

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

const RANK_TIERS: Record<string, { label: string; next: string | null; target: number }> = {
  bronze: { label: 'Bronce', next: 'Plata', target: 50 },
  silver: { label: 'Plata', next: 'Oro', target: 150 },
  gold: { label: 'Oro', next: 'Élite', target: 300 },
  elite: { label: 'Élite', next: null, target: 300 },
};

const ESCUELA_ROUTE = '/(tech)/escuela' as unknown as Href;
const TALLER_ROUTE = '/(tech)/taller' as unknown as Href;
const WALLET_ROUTE: Href = '/(tech)/wallet';
const EDIT_PROFILE_ROUTE: Href = '/(tech)/edit-profile';
const QUOTATIONS_ROUTE: Href = '/(tech)/quotations';
const SUPPORT_ROUTE: Href = '/(tech)/support';
const PRIVACY_ROUTE: Href = '/(client)/privacy';
const TERMS_ROUTE: Href = '/(client)/terms';

export default function TechProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, polarity, preference, setPreference, isDark } = useAppTheme();
  const accentFg = isDark ? palette.text : palette.primary;
  const amberFg = isDark ? palette.amber : accentFg;
  const raisedSurface = isDark ? NEU.raised : NEU.raisedLight;
  const insetSurface = isDark ? NEU.inset : NEU.insetLight;
  const accentBorder = isDark ? '#E2E8F0' : '#0B0B0D';

  const { user, refreshUser, logout } = useAuth();
  const [isUploading, setIsUploading] = useState(false);
  const [stats, setStats] = useState({ completed: 0, total: 0 });
  const [techProfile, setTechProfile] = useState<TechProfileData | null>(null);
  const staticUrl = API_URL.replace(/\/api\/?$/, '');

  useEffect(() => {
    (async () => {
      try {
        const [res, techRes] = await Promise.all([
          fetchWithAuth('/services?page_size=100'),
          fetchWithAuth('/technicians/me').catch(() => null),
        ]);
        if (res.ok) {
          const data = (await res.json()) as {
            services?: TechServiceSummary[];
            items?: TechServiceSummary[];
          };
          const list = data.services || data.items || [];
          setStats({
            total: list.length,
            completed: list.filter(
              (s) => s.status === 'completed' || s.status === 'confirmed'
            ).length,
          });
        }

        if (techRes && techRes.ok) {
          const tData = (await techRes.json()) as TechProfileData;
          setTechProfile(tData);
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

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

      const filePart: UploadFilePart = {
        uri: compressed.uri,
        name: 'avatar.jpg',
        type: 'image/jpeg',
      };
      const formData = new FormData();
      formData.append('file', filePart as unknown as Blob);

      const res = await fetchWithAuth('/uploads/avatar', { method: 'POST', body: formData });
      if (!res.ok) {
        throw new Error('No se pudo actualizar la foto de perfil.');
      }
      await refreshUser();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el avatar.';
      Alert.alert('Error', msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Cerrar sesión', '¿Deseas salir de tu cuenta de técnico?', [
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
                throw new Error('No se pudo eliminar la cuenta');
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
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [
        styles.menuItem,
        {
          borderBottomColor: palette.borderNeutral,
          borderBottomWidth: isLast ? 0 : 1,
          borderLeftWidth: destructive ? 3 : 0,
          borderLeftColor: destructive ? COLORS.red : 'transparent',
          backgroundColor: pressed ? palette.bgFlat : 'transparent',
        },
      ]}
      onPress={onPress}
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

  const avgRatingValue = user?.average_rating ?? techProfile?.average_rating;
  const formattedRating =
    typeof avgRatingValue === 'number' && avgRatingValue > 0
      ? avgRatingValue.toFixed(1)
      : '—';

  const currentRank = techProfile?.rank || 'bronze';
  const rankConfig = RANK_TIERS[currentRank] || RANK_TIERS.bronze;
  const currentPoints = techProfile?.rank_points || 0;
  const rankTone =
    currentRank === 'elite'
      ? accentFg
      : currentRank === 'silver'
        ? palette.textSecondary
        : amberFg;

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: palette.bg }]}
      contentContainerStyle={[
        styles.content,
        { paddingTop: Math.max(insets.top, 16) + SPACING.sm, paddingBottom: DOCK_CLEARANCE },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>Mi Perfil</Text>
      </View>

      {/* Profile Card (Flat reading 0px) */}
      <NeuFlatReadout style={styles.avatarCard}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cambiar foto de perfil"
          accessibilityState={{ disabled: isUploading, busy: isUploading }}
          disabled={isUploading}
          onPress={handleChangeAvatar}
          style={({ pressed }) => [
            styles.avatarWrap,
            {
              backgroundColor: palette.bg,
              borderColor: palette.borderNeutral,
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
              accessibilityLabel="Foto de perfil del técnico"
            />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: COLORS.primary }]}>
              <Text style={[styles.avatarText, { color: COLORS.onPrimary }]}>
                {user?.full_name?.[0]?.toUpperCase() || 'T'}
              </Text>
            </View>
          )}
          <View
            style={[
              styles.cameraIcon,
              { backgroundColor: COLORS.primary, borderColor: accentBorder },
            ]}
          >
            {isUploading ? (
              <ActivityIndicator size="small" color={COLORS.onPrimary} />
            ) : (
              <Ionicons name="camera" size={12} color={COLORS.onPrimary} />
            )}
          </View>
        </Pressable>
        <Text style={[styles.name, { color: palette.text }]} numberOfLines={1}>
          {user?.full_name || 'Técnico'}
        </Text>
        <Text style={[styles.phone, { color: palette.textSecondary }]}>
          {user?.phone || 'Sin teléfono'}
        </Text>
        {user?.email ? (
          <Text style={[styles.email, { color: palette.textSecondary }]} numberOfLines={1}>
            {user.email}
          </Text>
        ) : null}
      </NeuFlatReadout>

      {/* Stats Panel (Flat reading 0px) */}
      <NeuFlatReadout style={styles.statsPanel}>
        <View style={styles.statCell}>
          <Text style={[styles.statNumber, { color: palette.text }]}>{stats.total}</Text>
          <Text style={[styles.statLabel, { color: palette.textSecondary }]}>SERVICIOS</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.borderNeutral }]} />
        <View style={styles.statCell}>
          <Text style={[styles.statNumber, { color: palette.text }]}>{stats.completed}</Text>
          <Text style={[styles.statLabel, { color: palette.textSecondary }]}>COMPLETADOS</Text>
        </View>
        <View style={[styles.statDivider, { backgroundColor: palette.borderNeutral }]} />
        <View style={styles.statCell}>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={14} color={amberFg} />
            <Text style={[styles.statNumber, { color: palette.text }]}>{formattedRating}</Text>
          </View>
          <Text style={[styles.statLabel, { color: palette.textSecondary }]}>CALIFICACIÓN</Text>
        </View>
      </NeuFlatReadout>

      {/* Rank & Escuela ORVA Banner */}
      {user?.role !== 'company_admin' && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Rango ${rankConfig.label}, abrir Escuela ORVA`}
          style={({ pressed }) => [
            raisedSurface,
            pressed && insetSurface,
            pressed && styles.pressedScale,
            styles.rankBanner,
          ]}
          onPress={() => router.push(ESCUELA_ROUTE)}
        >
          <View style={styles.rankBannerHeader}>
            <NeuFlatReadout style={styles.rankBadge}>
              <Ionicons name="trophy-outline" size={14} color={rankTone} />
              <Text style={[styles.rankBadgeText, { color: palette.text }]}>
                Rango {rankConfig.label}
              </Text>
            </NeuFlatReadout>
            <Text style={[styles.rankPointsText, { color: palette.text }]}>
              {currentPoints} pts
            </Text>
          </View>

          {rankConfig.next ? (
            <>
              <View style={[styles.rankTrack, { backgroundColor: palette.sunken }]}>
                <View
                  style={[
                    styles.rankFill,
                    {
                      width: `${Math.min(100, Math.max(8, (currentPoints / rankConfig.target) * 100))}%`,
                      backgroundColor: rankTone,
                    },
                  ]}
                />
              </View>
              <View style={styles.rankNextRow}>
                <Text style={[styles.rankNextText, { color: palette.textSecondary }]}>
                  Faltan {Math.max(0, rankConfig.target - currentPoints)} pts para {rankConfig.next}
                </Text>
                <Text style={[styles.rankActionText, { color: accentFg }]}>Escuela ORVA →</Text>
              </View>
            </>
          ) : (
            <View style={styles.rankMaxRow}>
              <Ionicons name="ribbon-outline" size={14} color={amberFg} />
              <Text style={[styles.rankMaxText, { color: palette.text }]}>
                Máximo rango alcanzado en ORVA
              </Text>
            </View>
          )}
        </Pressable>
      )}

      {/* Polarity Switcher */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>APARIENCIA ORVA</Text>
      <View
        style={[
          styles.polarityCard,
          raisedSurface,
          { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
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
                    borderColor: active ? accentBorder : palette.borderNeutral,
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

      {/* Menu Items */}
      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>
        {user?.role === 'company_admin' ? 'GESTIÓN DE TALLER Y SUBCUENTAS' : 'GESTIÓN'}
      </Text>
      <View
        style={[
          styles.menuSection,
          raisedSurface,
          { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
        ]}
      >
        {user?.role === 'company_admin' &&
          renderMenuItem('business-outline', 'Consola de Mi Taller', () =>
            router.push(TALLER_ROUTE)
          )}
        {user?.role === 'company_admin' &&
          renderMenuItem('people-outline', 'Subcuentas y Cupos', () =>
            router.push({ pathname: '/(tech)/taller', params: { tab: 'team' } } as unknown as Href)
          )}
        {user?.role === 'company_admin' &&
          renderMenuItem('flash-outline', 'Despacho de Servicios', () =>
            router.push({
              pathname: '/(tech)/taller',
              params: { tab: 'dispatch' },
            } as unknown as Href)
          )}
        {user?.role === 'company_admin' &&
          renderMenuItem('wallet-outline', 'Billetera Corporativa ($200.000)', () =>
            router.push({
              pathname: '/(tech)/taller',
              params: { tab: 'wallet' },
            } as unknown as Href)
          )}
        {user?.role !== 'company_admin' &&
          user?.organization?.name &&
          renderMenuItem('business-outline', `Taller: ${user.organization.name} (Cupo)`, () =>
            router.push(WALLET_ROUTE)
          )}
        {renderMenuItem('school-outline', 'Escuela ORVA', () => router.push(ESCUELA_ROUTE))}
        {renderMenuItem('person-outline', 'Editar perfil', () => router.push(EDIT_PROFILE_ROUTE))}
        {renderMenuItem('pricetags-outline', 'Mis cotizaciones', () =>
          router.push(QUOTATIONS_ROUTE)
        )}
        {renderMenuItem(
          'help-circle-outline',
          'Soporte técnico',
          () => router.push(SUPPORT_ROUTE),
          false,
          true
        )}
      </View>

      <Text style={[styles.sectionTitle, { color: palette.textSecondary }]}>LEGAL Y CUENTA</Text>
      <View
        style={[
          styles.menuSection,
          raisedSurface,
          { backgroundColor: palette.surface, borderColor: palette.borderNeutral },
        ]}
      >
        {renderMenuItem('shield-checkmark-outline', 'Privacidad', () =>
          router.push(PRIVACY_ROUTE)
        )}
        {renderMenuItem('document-text-outline', 'Términos y condiciones', () =>
          router.push(TERMS_ROUTE)
        )}
        {renderMenuItem('trash-outline', 'Eliminar cuenta', handleDeleteAccount, true, true)}
      </View>

      {/* Logout */}
      <View style={styles.logoutWrap}>
        <NeuButton
          label="CERRAR SESIÓN"
          icon="log-out-outline"
          tone="danger"
          onPress={handleLogout}
        />
      </View>

      <Text style={[styles.version, { color: palette.textSecondary }]}>ORVA · v1.0.0</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
  },
  header: {
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  avatarCard: {
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  avatarWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    padding: 3,
    borderWidth: 1,
    marginBottom: 12,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    overflow: 'hidden',
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 28,
    fontWeight: '800',
  },
  cameraIcon: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
  },
  phone: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    marginTop: 4,
  },
  email: {
    fontSize: 12,
    marginTop: 2,
  },
  statsPanel: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    marginBottom: 20,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
  },
  statDivider: {
    width: 1,
    alignSelf: 'stretch',
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statNumber: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 21,
    fontWeight: '800',
  },
  statLabel: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  rankBanner: {
    borderRadius: RADIUS.md,
    padding: 16,
    minHeight: 72,
    marginBottom: 22,
    gap: 10,
  },
  pressedScale: {
    transform: [{ scale: 0.985 }],
  },
  rankBannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rankBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  rankBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  rankPointsText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 13,
    fontWeight: '800',
  },
  rankTrack: {
    height: 6,
    borderRadius: RADIUS.none,
    overflow: 'hidden',
  },
  rankFill: {
    height: '100%',
    borderRadius: RADIUS.none,
  },
  rankNextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rankNextText: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
  },
  rankActionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  rankMaxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  rankMaxText: {
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitle: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginBottom: 8,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  polarityCard: {
    borderRadius: RADIUS.md,
    padding: 10,
    marginBottom: 20,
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
  menuSection: {
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    marginBottom: 20,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  menuText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  logoutWrap: {
    marginTop: 4,
  },
  version: {
    fontFamily: MONO_FONT,
    ...TABULAR_NUMS,
    textAlign: 'center',
    fontSize: 11,
    marginTop: 20,
  },
});
