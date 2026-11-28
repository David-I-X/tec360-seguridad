import React from 'react';
import {
  View,
  ViewProps,
  StyleSheet,
  Pressable,
  PressableProps,
  Text,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  COLORS,
  LIGHT_COLORS,
  MONO_FONT,
  NEU,
  RADIUS,
  type ThemePolarity,
} from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';

export { NeuTabBar } from './neu-tab-bar';
export type { DockTab, DockAction } from './neu-tab-bar';

type IconName = keyof typeof Ionicons.glyphMap;
export type LedTone = 'violet' | 'amber' | 'red' | 'neutral';

/** Micro-LED vertical bar (5x20px) cloned 1:1 with the web console. */
export function StatusLed({
  tone = 'violet',
  polarity,
}: {
  tone?: LedTone;
  polarity?: ThemePolarity;
}) {
  const { polarity: themePolarity } = useAppTheme();
  const resolvedPolarity = polarity ?? themePolarity;

  const color =
    tone === 'violet'
      ? COLORS.primary
      : tone === 'amber'
        ? COLORS.amber
        : tone === 'red'
          ? COLORS.red
          : COLORS.borderNeutral;

  const borderColor =
    tone === 'violet' && resolvedPolarity === 'dark'
      ? '#E2E8F0'
      : tone === 'amber' || resolvedPolarity === 'light'
        ? '#0B0B0D'
        : COLORS.borderNeutral;

  return (
    <View
      style={[
        styles.led,
        {
          backgroundColor: color,
          borderColor,
          borderWidth: 1,
        },
      ]}
    />
  );
}

/** Raised neumorphic panel. */
export function NeuCard({
  polarity,
  style,
  ...rest
}: ViewProps & { polarity?: ThemePolarity }) {
  const { polarity: themePolarity } = useAppTheme();
  const resolvedPolarity = polarity ?? themePolarity;

  return (
    <View
      {...rest}
      style={[
        styles.card,
        resolvedPolarity === 'light' ? NEU.raisedLight : NEU.raised,
        style,
      ]}
    />
  );
}

/** Flat 0px telemetry readout cell ("Plano para leer"). */
export function NeuFlatReadout({
  polarity,
  style,
  ...rest
}: ViewProps & { polarity?: ThemePolarity }) {
  const { polarity: themePolarity } = useAppTheme();
  const resolvedPolarity = polarity ?? themePolarity;

  return (
    <View
      {...rest}
      style={[
        styles.flatReadout,
        resolvedPolarity === 'light' ? NEU.flatReadoutLight : NEU.flatReadout,
        style,
      ]}
    />
  );
}

/** Carved well. Use for inputs, search, tracks and pressed states. */
export function NeuWell({
  polarity,
  style,
  ...rest
}: ViewProps & { polarity?: ThemePolarity }) {
  const { polarity: themePolarity } = useAppTheme();
  const resolvedPolarity = polarity ?? themePolarity;

  return (
    <View
      {...rest}
      style={[
        styles.well,
        resolvedPolarity === 'light' ? NEU.insetLight : NEU.inset,
        style,
      ]}
    />
  );
}

/** Round icon tile: raised by default, carved when `inset`. */
export function NeuIcon({
  name,
  color,
  size = 44,
  inset = false,
  polarity,
  style,
}: {
  name: IconName;
  color?: string;
  size?: number;
  inset?: boolean;
  polarity?: ThemePolarity;
  style?: StyleProp<ViewStyle>;
}) {
  const { polarity: themePolarity } = useAppTheme();
  const resolvedPolarity = polarity ?? themePolarity;
  const resolvedColor =
    color ?? (resolvedPolarity === 'light' ? LIGHT_COLORS.text : COLORS.text);

  const relief =
    resolvedPolarity === 'light'
      ? inset
        ? NEU.insetLight
        : NEU.raisedLight
      : inset
        ? NEU.inset
        : NEU.raisedSm;

  return (
    <View
      style={[
        relief,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
    >
      <Ionicons name={name} size={Math.round(size * 0.45)} color={resolvedColor} />
    </View>
  );
}

/**
 * Tactile monochromatic button with optional left Micro-LED bar.
 * Preserves compatibility with existing `tone="primary" | "surface" | "danger"`.
 */
export function NeuButton({
  label,
  icon,
  loading,
  tone = 'primary',
  ledTone,
  polarity,
  style,
  disabled,
  accessibilityLabel,
  ...rest
}: PressableProps & {
  label: string;
  icon?: IconName;
  loading?: boolean;
  tone?: 'primary' | 'surface' | 'danger';
  ledTone?: LedTone;
  polarity?: ThemePolarity;
  style?: StyleProp<ViewStyle>;
}) {
  const { polarity: themePolarity } = useAppTheme();
  const resolvedPolarity = polarity ?? themePolarity;
  const resolvedLed: LedTone =
    ledTone ??
    (tone === 'primary'
      ? 'violet'
      : tone === 'danger'
        ? 'red'
        : 'neutral');
  const fg = resolvedPolarity === 'light' ? LIGHT_COLORS.text : COLORS.text;
  const raisedStyle = resolvedPolarity === 'light' ? NEU.raisedLight : NEU.raised;
  const insetStyle = resolvedPolarity === 'light' ? NEU.insetLight : NEU.inset;
  const isDisabled = Boolean(disabled || loading);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: Boolean(loading) }}
      disabled={isDisabled}
      {...rest}
      style={({ pressed }) => [
        styles.btn,
        raisedStyle,
        pressed && insetStyle,
        pressed && { transform: [{ scale: 0.985 }] },
        isDisabled && styles.btnDisabled,
        style,
      ]}
    >
      <View style={styles.btnInner}>
        {loading ? (
          <ActivityIndicator color={fg} />
        ) : (
          <View style={styles.btnLeft}>
            <StatusLed tone={resolvedLed} polarity={resolvedPolarity} />
            {icon && <Ionicons name={icon} size={17} color={fg} />}
            <Text style={[styles.btnLabel, { color: fg }]} numberOfLines={1}>
              {label}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

/** Cloned Web + App Button: SOLICITAR SERVICIO -> */
export function SolicitarServicioButton({
  label = 'SOLICITAR SERVICIO →',
  polarity,
  ...props
}: Omit<PressableProps, 'children'> & {
  label?: string;
  polarity?: ThemePolarity;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <NeuButton
      label={label}
      tone="primary"
      ledTone="violet"
      polarity={polarity}
      {...props}
    />
  );
}

/** Cloned Web + App Button: CORTE 0 KM/H -> */
export function CorteMotorButton({
  label = 'CORTE 0 KM/H →',
  polarity,
  ...props
}: Omit<PressableProps, 'children'> & {
  label?: string;
  polarity?: ThemePolarity;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <NeuButton
      label={label}
      tone="danger"
      ledTone="red"
      polarity={polarity}
      {...props}
    />
  );
}

/** Cloned Web + App Button: TOKEN 24H -> */
export function Token24hButton({
  label = 'TOKEN 24H →',
  polarity,
  ...props
}: Omit<PressableProps, 'children'> & {
  label?: string;
  polarity?: ThemePolarity;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <NeuButton
      label={label}
      tone="danger"
      ledTone="red"
      polarity={polarity}
      {...props}
    />
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
  },
  flatReadout: {
    borderRadius: RADIUS.none,
    padding: 12,
  },
  well: {
    borderRadius: RADIUS.control,
  },
  led: {
    width: 5,
    height: 20,
    borderRadius: RADIUS.sharp,
  },
  btn: {
    minHeight: 44,
    borderRadius: RADIUS.control,
    overflow: 'visible',
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  btnLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  btnLabel: {
    fontFamily: MONO_FONT,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  btnDisabled: {
    opacity: 0.5,
  },
});
