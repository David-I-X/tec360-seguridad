import React, { useEffect } from 'react';
import { View, Pressable, StyleSheet, Platform, Text } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withRepeat,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import {
  COLORS,
  LIGHT_COLORS,
  MONO_FONT,
  NEU,
  RADIUS,
  type ThemePolarity,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];
type IconName = keyof typeof Ionicons.glyphMap;

export interface DockTab {
  /** Route name inside the Tabs navigator */
  name: string;
  /** Accessible + short tactile label */
  label: string;
  icon: IconName;
  iconActive: IconName;
}

export interface DockAction {
  label: string;
  icon: IconName;
  onPress: () => void;
  /** Shows a pulsing live dot on the action (e.g. a service in progress) */
  live?: boolean;
  /** Route that should light the action as "current" */
  activeRoute?: string;
}

interface NeuTabBarProps extends TabBarProps {
  /** Exactly the visible tabs, in order. Half go left of the action, half right. */
  tabs: DockTab[];
  action: DockAction;
  polarity?: ThemePolarity;
  showLabels?: boolean;
}

const EASE = Easing.bezier(0.16, 1, 0.3, 1);

function tap() {
  if (Platform.OS !== 'web') {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  }
}

/* ─── One dock slot: carved pill rises behind the focused tab ─── */
function DockItem({
  tab,
  focused,
  polarity,
  showLabel,
  onPress,
  onLongPress,
}: {
  tab: DockTab;
  focused: boolean;
  polarity: ThemePolarity;
  showLabel: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const p = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    p.value = withTiming(focused ? 1 : 0, { duration: 280, easing: EASE });
  }, [focused, p]);

  const chip = useAnimatedStyle(() => ({
    opacity: p.value,
    transform: [{ scale: 0.86 + p.value * 0.14 }],
  }));

  const iconAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: -p.value * 1 }],
  }));

  const activeFg = polarity === 'light' ? LIGHT_COLORS.text : COLORS.text;
  const mutedFg =
    polarity === 'light' ? LIGHT_COLORS.textSecondary : COLORS.textSecondary;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: focused }}
      hitSlop={6}
      style={styles.item}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.chip,
          polarity === 'light' ? styles.chipLight : styles.chipDark,
          chip,
        ]}
      />
      <Animated.View style={[styles.itemContent, iconAnim]}>
        <Ionicons
          name={focused ? tab.iconActive : tab.icon}
          size={20}
          color={focused ? activeFg : mutedFg}
        />
        {showLabel && (
          <Text
            style={[
              styles.itemLabel,
              { color: focused ? activeFg : mutedFg },
            ]}
            numberOfLines={1}
          >
            {tab.label}
          </Text>
        )}
      </Animated.View>
    </Pressable>
  );
}

/* ─── The #5A29E4 action button in the center of the capsule dock ─── */
function DockActionButton({
  action,
  current,
  polarity,
}: {
  action: DockAction;
  current: boolean;
  polarity: ThemePolarity;
}) {
  const press = useSharedValue(1);
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (action.live) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 900, easing: EASE }),
          withTiming(0, { duration: 900, easing: Easing.in(Easing.quad) })
        ),
        -1
      );
    } else {
      pulse.value = withTiming(0, { duration: 200 });
    }
  }, [action.live, pulse]);

  const btn = useAnimatedStyle(() => ({
    transform: [{ scale: press.value }],
  }));
  const ring = useAnimatedStyle(() => ({
    opacity: 0.55 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.9 }],
  }));

  return (
    <Pressable
      onPressIn={() => {
        press.value = withSpring(0.92, { damping: 16, stiffness: 320 });
      }}
      onPressOut={() => {
        press.value = withSpring(1, { damping: 12, stiffness: 260 });
      }}
      onPress={() => {
        tap();
        action.onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={action.label}
      accessibilityState={{ selected: current }}
      hitSlop={8}
      style={styles.actionSlot}
    >
      <Animated.View
        style={[
          styles.actionCircle,
          {
            borderColor: polarity === 'light' ? '#0B0B0D' : '#E2E8F0',
          },
          btn,
        ]}
      >
        <Ionicons name={action.icon} size={24} color={COLORS.onPrimary} />
        {action.live && (
          <View style={styles.liveWrap} pointerEvents="none">
            <Animated.View style={[styles.liveRing, ring]} />
            <View
              style={[
                styles.liveDot,
                {
                  borderColor:
                    polarity === 'light' ? LIGHT_COLORS.text : COLORS.obsidian,
                },
              ]}
            />
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Floating v4.5 Capsule Dock:
 * Dark chassis (#121317 track / #2B2E38 raised pill) or
 * Light chassis (#C8D0DF track / #FFFFFF raised pill) with #5A29E4 central "+" action.
 */
export function NeuTabBar({
  state,
  navigation,
  descriptors,
  insets,
  tabs,
  action,
  polarity,
  showLabels = false,
}: NeuTabBarProps) {
  const { polarity: themePolarity } = useAppTheme();
  const resolvedPolarity = polarity ?? themePolarity;
  const currentRoute = state.routes[state.index];
  const currentName = currentRoute?.name;
  const currentOptions = descriptors?.[currentRoute?.key]?.options;
  if ((currentOptions?.tabBarStyle as { display?: string } | undefined)?.display === 'none') {
    return null;
  }

  const half = Math.ceil(tabs.length / 2);

  const renderTab = (tab: DockTab) => {
    const route = state.routes.find((r) => r.name === tab.name);
    if (!route) return null;
    const focused = currentName === tab.name;

    const onPress = () => {
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });
      if (!focused && !event.defaultPrevented) {
        tap();
        navigation.navigate(route.name, route.params);
      }
    };
    const onLongPress = () =>
      navigation.emit({ type: 'tabLongPress', target: route.key });

    return (
      <DockItem
        key={tab.name}
        tab={tab}
        focused={focused}
        polarity={resolvedPolarity}
        showLabel={showLabels}
        onPress={onPress}
        onLongPress={onLongPress}
      />
    );
  };

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor:
            resolvedPolarity === 'light' ? LIGHT_COLORS.bg : COLORS.bg,
          paddingBottom: Math.max(insets.bottom, 12) + 8,
        },
      ]}
    >
      <View
        style={[
          styles.dock,
          resolvedPolarity === 'light' ? NEU.dockLight : NEU.dock,
        ]}
      >
        {tabs.slice(0, half).map(renderTab)}
        <DockActionButton
          action={action}
          current={!!action.activeRoute && currentName === action.activeRoute}
          polarity={resolvedPolarity}
        />
        {tabs.slice(half).map(renderTab)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingTop: 10,
    paddingHorizontal: 16,
  },
  dock: {
    height: 68,
    borderRadius: RADIUS.capsule,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  item: {
    width: 60,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemContent: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  itemLabel: {
    fontFamily: MONO_FONT,
    fontVariant: ['tabular-nums'],
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  chip: {
    ...StyleSheet.absoluteFill,
    borderRadius: 26,
    borderWidth: 1,
  },
  chipDark: {
    backgroundColor: COLORS.surfaceHigh,
    borderColor: '#E2E8F0',
    boxShadow:
      '-4px -4px 8px rgba(255,255,255,0.07), 4px 4px 10px rgba(0,0,0,0.8)',
  },
  chipLight: {
    backgroundColor: LIGHT_COLORS.surfaceHigh,
    borderColor: LIGHT_COLORS.borderNeutral,
    boxShadow: '-4px -4px 8px #FFFFFF, 4px 4px 10px #8C98AD',
  },
  actionSlot: {
    width: 58,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow:
      '-3px -3px 8px rgba(255,255,255,0.08), 5px 5px 12px rgba(0,0,0,0.75)',
  },
  liveWrap: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveRing: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: COLORS.amber,
  },
  liveDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.amber,
    borderWidth: 2,
  },
});
