import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter, useSegments, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useAuth } from '@/lib/auth-context';
import { useAppTheme } from '@/lib/theme-context';
import { getAuthToken } from '@/lib/api';
import { getMobileWsBase } from '@/lib/websocket';
import { addNotificationReceivedListener } from '@/lib/notifications';
import { DOCK_CLEARANCE, MONO_FONT, SHADOWS } from '@/constants/theme';

interface AcceptedBannerState {
  serviceId: string;
  message: string;
}

function isServiceAcceptedPayload(data: Record<string, unknown> | null | undefined): boolean {
  if (!data) return false;
  if (data.status === 'assigned') return true;
  const msg = typeof data.message === 'string' ? data.message.toLowerCase() : '';
  return data.notification_type === 'status' && msg.includes('aceptó tu servicio');
}

function cleanAcceptanceText(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    return 'Un técnico certificado aceptó tu solicitud y ya está en preparación.';
  }
  return raw.replace(/^[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9¡¿]+/, '').trim();
}

export function ServiceAcceptedBanner() {
  const { user, isAuthenticated } = useAuth();
  const { palette } = useAppTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const segments = useSegments() as unknown as string[];
  const reducedMotion = useReducedMotion();

  const [alert, setAlert] = useState<AcceptedBannerState | null>(null);
  const [expanded, setExpanded] = useState(false);

  const seenServicesRef = useRef<Set<string>>(new Set());
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const translateY = useSharedValue(-36);
  const opacity = useSharedValue(0);
  const ledPulse = useSharedValue(0);

  const isClient =
    isAuthenticated &&
    !!user &&
    user.role !== 'technician' &&
    user.role !== 'reaction_team' &&
    user.role !== 'company_admin';

  const onServiceScreen =
    segments.includes('(client)') && segments.includes('service') && segments.includes('[id]');

  const animateEntrance = useCallback(() => {
    if (reducedMotion) {
      translateY.value = 0;
      opacity.value = 1;
      ledPulse.value = 0;
      return;
    }
    translateY.value = -36;
    opacity.value = 0;
    translateY.value = withSpring(0, { damping: 16, stiffness: 180 });
    opacity.value = withTiming(1, { duration: 220 });
    ledPulse.value = withRepeat(
      withSequence(withTiming(1, { duration: 550 }), withTiming(0, { duration: 550 })),
      2,
      false
    );
  }, [ledPulse, opacity, reducedMotion, translateY]);

  const showAcceptedAlert = useCallback(
    (serviceId: string, rawMessage: unknown) => {
      if (!serviceId || onServiceScreen || seenServicesRef.current.has(serviceId)) {
        return;
      }
      seenServicesRef.current.add(serviceId);
      setAlert({ serviceId, message: cleanAcceptanceText(rawMessage) });
      setExpanded(true);
      animateEntrance();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = setTimeout(() => {
        setExpanded(false);
      }, 10000);
    },
    [animateEntrance, onServiceScreen]
  );

  // Clear active alert once the user opens the service detail screen
  useEffect(() => {
    if (onServiceScreen && alert) {
      setExpanded(false);
      setAlert(null);
    }
  }, [alert, onServiceScreen]);

  // Connect global /api/ws/user WebSocket + foreground Expo notifications
  useEffect(() => {
    if (!isClient) return;

    let disposed = false;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let attempts = 0;

    const connect = async () => {
      if (disposed) return;
      const token = await getAuthToken();
      if (!token || disposed) return;

      const url = `${getMobileWsBase()}/api/ws/user?token=${encodeURIComponent(token)}`;
      try {
        ws = new WebSocket(url);
        ws.onopen = () => {
          attempts = 0;
          if (pingTimer) clearInterval(pingTimer);
          pingTimer = setInterval(() => {
            if (ws?.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: 'ping' }));
            }
          }, 30000);
        };

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(String(event.data)) as {
              type?: string;
              data?: Record<string, unknown>;
            };
            if (parsed.type === 'notification' && isServiceAcceptedPayload(parsed.data)) {
              const serviceId = String(parsed.data?.service_id || '');
              if (serviceId) {
                showAcceptedAlert(serviceId, parsed.data?.message);
              }
            }
          } catch {
            // Ignore non-JSON messages
          }
        };

        ws.onclose = (ev) => {
          if (pingTimer) {
            clearInterval(pingTimer);
            pingTimer = null;
          }
          if (!disposed && ev.code !== 1000 && ev.code !== 4001 && attempts < 5) {
            attempts += 1;
            const delay = Math.min(1000 * 2 ** attempts, 30000);
            reconnectTimer = setTimeout(() => {
              void connect();
            }, delay);
          }
        };
      } catch {
        // Reconnect when app foregrounds
      }
    };

    void connect();

    const foregroundSub = addNotificationReceivedListener((notif) => {
      const content = notif.request.content;
      const data = (content.data || {}) as Record<string, unknown>;
      const combined = {
        ...data,
        message: data.message || content.body || '',
      };
      if (isServiceAcceptedPayload(combined) && data.service_id) {
        showAcceptedAlert(String(data.service_id), combined.message);
      }
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && ws?.readyState !== WebSocket.OPEN) {
        void connect();
      }
    });

    return () => {
      disposed = true;
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pingTimer) clearInterval(pingTimer);
      ws?.close(1000);
      foregroundSub.remove();
      appStateSub.remove();
    };
  }, [isClient, showAcceptedAlert]);

  const cardAnimStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: 0.65 * ledPulse.value,
    transform: [{ scale: 1 + ledPulse.value * 0.9 }],
  }));

  if (!isClient || !alert || onServiceScreen) return null;

  const openService = () => {
    const targetId = alert.serviceId;
    setExpanded(false);
    setAlert(null);
    router.push({
      pathname: '/(client)/service/[id]',
      params: { id: targetId },
    } as Href);
  };

  if (!expanded) {
    return (
      <View
        pointerEvents="box-none"
        style={[styles.pillAnchor, { bottom: Math.max(insets.bottom, 12) + DOCK_CLEARANCE - 20 }]}
      >
        <Pressable
          accessibilityRole="button"
          onPress={openService}
          style={[
            styles.compactPill,
            {
              backgroundColor: palette.sunken,
              borderColor: palette.borderNeutral,
            },
          ]}
        >
          <View
            style={[
              styles.ledSquare,
              { backgroundColor: palette.primary, borderColor: palette.text },
            ]}
          />
          <Text style={[styles.compactPillText, { color: palette.text }]}>
            SERVICIO ACEPTADO · VER TÉCNICO →
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      pointerEvents="box-none"
      style={[styles.topAnchor, { top: Math.max(insets.top, 12) + 8 }]}
    >
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          styles.bannerCard,
          cardAnimStyle,
          {
            backgroundColor: palette.surface,
            borderColor: palette.borderNeutral,
            borderLeftColor: palette.primary,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.ledWrap}>
            <Animated.View
              style={[
                styles.ledHalo,
                pulseStyle,
                { backgroundColor: palette.primary },
              ]}
            />
            <View
              style={[
                styles.ledSquare,
                { backgroundColor: palette.primary, borderColor: palette.text },
              ]}
            />
          </View>
          <View style={styles.textCol}>
            <Text style={[styles.title, { color: palette.text }]}>
              ¡Técnico asignado a tu servicio!
            </Text>
            <Text style={[styles.subtitle, { color: palette.textSecondary }]}>
              {alert.message}
            </Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={openService}
            style={[
              styles.primaryCta,
              {
                backgroundColor: palette.surfaceHigh,
                borderColor: palette.borderNeutral,
              },
            ]}
          >
            <Text style={[styles.primaryCtaText, { color: palette.text }]}>
              VER TÉCNICO EN VIVO →
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar aviso"
            onPress={() => setExpanded(false)}
            style={[
              styles.closeButton,
              { borderColor: palette.borderNeutral },
            ]}
          >
            <Text style={[styles.closeText, { color: palette.textSecondary }]}>
              CERRAR
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  topAnchor: {
    position: 'absolute',
    left: 12,
    right: 12,
    zIndex: 90,
  },
  bannerCard: {
    borderWidth: 1,
    borderLeftWidth: 4,
    borderRadius: 6,
    padding: 14,
    gap: 12,
    ...SHADOWS.primary,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  ledWrap: {
    width: 14,
    height: 14,
    marginTop: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledHalo: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 2,
  },
  ledSquare: {
    width: 10,
    height: 10,
    borderRadius: 2,
    borderWidth: 1,
  },
  textCol: {
    flex: 1,
    gap: 3,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  primaryCta: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  closeButton: {
    minHeight: 44,
    minWidth: 72,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  pillAnchor: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 80,
  },
  compactPill: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 21,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    elevation: 8,
  },
  compactPillText: {
    fontFamily: MONO_FONT,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
});
