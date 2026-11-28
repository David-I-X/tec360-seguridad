import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NeuIcon, StatusLed, type LedTone } from '@/components/neu';
import {
  COLORS,
  DOCK_CLEARANCE,
  MONO_FONT,
  NEU,
  RADIUS,
  TABULAR_NUMS,
} from '@/constants/theme';
import { fetchWithAuth } from '@/lib/api';
import { useAppTheme } from '@/lib/theme-context';

type IconName = keyof typeof Ionicons.glyphMap;

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  service_id?: string;
  created_at: string;
}

function timeAgo(dateStr: string): string {
  const now = new Date();
  const date = new Date(dateStr);
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Ahora';
  if (diffMin < 60) return `${diffMin}m`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h`;
  const diffDays = Math.floor(diffHrs / 24);
  if (diffDays < 7) return `${diffDays}d`;
  return date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

function getTypeConfig(
  type: string,
  title: string
): { icon: IconName; ledTone: LedTone; label: string } {
  const titleLower = title.toLowerCase();
  if (
    type === 'service' ||
    titleLower.includes('nueva solicitud') ||
    titleLower.includes('disponible')
  ) {
    return { icon: 'construct-outline', ledTone: 'violet', label: 'Servicio' };
  }
  if (titleLower.includes('camino') || titleLower.includes('en_route')) {
    return { icon: 'car-outline', ledTone: 'amber', label: 'En camino' };
  }
  if (
    titleLower.includes('llegó') ||
    titleLower.includes('arrived') ||
    titleLower.includes('llegado')
  ) {
    return { icon: 'location-outline', ledTone: 'violet', label: 'En sitio' };
  }
  if (titleLower.includes('completado') || titleLower.includes('califica')) {
    return { icon: 'star-outline', ledTone: 'amber', label: 'Finalizado' };
  }
  if (titleLower.includes('cancelado') || type === 'alert') {
    return { icon: 'alert-circle-outline', ledTone: 'red', label: 'Alerta' };
  }
  if (type === 'status') {
    return { icon: 'clipboard-outline', ledTone: 'neutral', label: 'Estado' };
  }
  return { icon: 'notifications-outline', ledTone: 'violet', label: 'Aviso' };
}

function NotifCard({
  item,
  onPress,
  index,
}: {
  item: NotificationItem;
  onPress: () => void;
  index: number;
}) {
  const { palette, polarity } = useAppTheme();
  const slideAnim = useRef(new Animated.Value(24)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 240,
        delay: Math.min(index * 35, 210),
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 220,
        delay: Math.min(index * 35, 210),
        useNativeDriver: true,
      }),
    ]).start();
  }, [slideAnim, opacityAnim, index]);

  const cfg = getTypeConfig(item.notification_type, item.title);
  const raisedCardStyle = polarity === 'light' ? NEU.raisedLight : NEU.raised;
  const unreadRailColor =
    cfg.ledTone === 'red'
      ? COLORS.red
      : cfg.ledTone === 'amber'
        ? COLORS.amber
        : COLORS.primary;

  return (
    <Animated.View style={{ transform: [{ translateY: slideAnim }], opacity: opacityAnim }}>
      <Pressable
        style={({ pressed }) => [
          styles.card,
          raisedCardStyle,
          {
            backgroundColor: item.is_read ? palette.surface : palette.surfaceHigh,
            borderColor: palette.border,
            borderLeftWidth: !item.is_read ? 3 : 1,
            borderLeftColor: !item.is_read ? unreadRailColor : palette.border,
            opacity: pressed ? 0.88 : 1,
          },
        ]}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${item.title}: ${item.message}${item.is_read ? '' : ', sin leer'}`}
      >
        <NeuIcon
          name={cfg.icon}
          color={cfg.ledTone === 'red' ? COLORS.red : palette.text}
          size={42}
          inset={item.is_read}
          polarity={polarity}
        />
        <View style={styles.cardContent}>
          <View style={styles.cardRow}>
            <Text
              style={[
                styles.cardTitle,
                {
                  color: item.is_read ? palette.textSecondary : palette.text,
                  fontWeight: item.is_read ? '600' : '800',
                },
              ]}
              numberOfLines={1}
            >
              {item.title}
            </Text>
            {!item.is_read ? <StatusLed tone={cfg.ledTone} polarity={polarity} /> : null}
          </View>
          <Text style={[styles.cardMessage, { color: palette.textSecondary }]} numberOfLines={2}>
            {item.message}
          </Text>
          <View style={styles.cardMeta}>
            <View
              style={[
                styles.typePill,
                { backgroundColor: palette.bgFlat, borderColor: palette.border },
              ]}
            >
              <Text style={[styles.typePillText, { color: palette.text }]}>{cfg.label}</Text>
            </View>
            <Text style={[styles.cardTime, TABULAR_NUMS, { color: palette.textSecondary }]}>
              {timeAgo(item.created_at)}
            </Text>
          </View>
        </View>
        {item.service_id ? (
          <Ionicons name="chevron-forward" size={16} color={palette.textSecondary} />
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

export default function NotificationsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { palette, polarity, isDark } = useAppTheme();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const accentFg = isDark ? palette.text : palette.primary;

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetchWithAuth('/notifications/?limit=50');
      if (res.ok) {
        const data = (await res.json()) as NotificationItem[];
        setNotifications(Array.isArray(data) ? data : []);
      }
    } catch (e: unknown) {
      console.error('[Notifications] fetch error:', e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    const interval = setInterval(fetchNotifications, 20000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const handlePress = async (notification: NotificationItem) => {
    if (!notification.is_read) {
      try {
        await fetchWithAuth(`/notifications/${notification.id}/read`, { method: 'PUT' });
        setNotifications((prev) =>
          prev.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n))
        );
      } catch {
        // Ignore silent read error
      }
    }
    if (notification.service_id) {
      router.push(`/(client)/service/${notification.service_id}` as Href);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await fetchWithAuth('/notifications/mark-all-read', { method: 'PUT' });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Ignore silent mark-all error
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  if (isLoading) {
    return (
      <View style={[styles.centered, { backgroundColor: palette.bg }]}>
        <ActivityIndicator size="large" color={accentFg} />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.bg, paddingTop: Math.max(insets.top, 16) + 12 },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        {router.canGoBack() ? (
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Volver a pantalla anterior"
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
        ) : null}

        <View style={styles.flexOne}>
          <Text style={[styles.headerTitle, { color: palette.text }]}>Alertas</Text>
          <Text style={[styles.headerSub, TABULAR_NUMS, { color: palette.textSecondary }]}>
            {unreadCount > 0 ? `${unreadCount} sin leer` : 'Al día con tus servicios'}
          </Text>
        </View>

        {unreadCount > 0 ? (
          <Pressable
            onPress={handleMarkAllRead}
            accessibilityRole="button"
            accessibilityLabel="Marcar todas las alertas como leídas"
            style={({ pressed }) => [
              styles.markAllBtn,
              {
                backgroundColor: palette.surface,
                borderColor: palette.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <Ionicons name="checkmark-done" size={15} color={accentFg} />
            <Text style={[styles.markAllText, { color: accentFg }]}>Marcar leídas</Text>
          </Pressable>
        ) : null}
      </View>

      {/* List */}
      <FlatList
        data={notifications}
        renderItem={({ item, index }) => (
          <NotifCard item={item} onPress={() => handlePress(item)} index={index} />
        )}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{
          paddingBottom: DOCK_CLEARANCE,
          paddingHorizontal: 20,
          paddingTop: 4,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              fetchNotifications();
            }}
            tintColor={accentFg}
            colors={[accentFg]}
            progressBackgroundColor={palette.surface}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <NeuIcon
              name="notifications-off-outline"
              color={palette.textSecondary}
              size={64}
              inset
              polarity={polarity}
            />
            <Text style={[styles.emptyTitle, { color: palette.text }]}>Sin notificaciones</Text>
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              Aquí verás las actualizaciones de tus servicios en tiempo real.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flexOne: { flex: 1 },
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  headerSub: { fontSize: 13, fontFamily: MONO_FONT, marginTop: 2 },
  markAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: RADIUS.control,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  markAllText: { fontSize: 12, fontWeight: '700' },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: 12,
    padding: 14,
  },
  cardContent: { flex: 1 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  cardTitle: { fontSize: 14, flex: 1 },
  cardMessage: { fontSize: 13, lineHeight: 18, marginBottom: 8 },
  cardMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  typePill: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  typePillText: { fontSize: 10, fontWeight: '700', fontFamily: MONO_FONT },
  cardTime: { fontSize: 11, fontFamily: MONO_FONT },

  emptyState: { alignItems: 'center', paddingTop: 64, gap: 8 },
  emptyTitle: { fontSize: 18, fontWeight: '700', marginTop: 12 },
  emptyText: { fontSize: 13, textAlign: 'center', maxWidth: 260, lineHeight: 19 },
});
