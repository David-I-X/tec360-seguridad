import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { MONO_FONT, RADIUS } from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';

const LOCKUP_OBSIDIAN = require('../../assets/images/orva-v4-lockup-obsidian.png');
const LOCKUP_PLATINUM = require('../../assets/images/orva-v4-lockup-platinum.png');

const SIZE_METRICS = {
  sm: { width: 102, height: 28 },
  md: { width: 132, height: 36 },
  lg: { width: 168, height: 46 },
} as const;

export interface OrvaLogoProps {
  size?: keyof typeof SIZE_METRICS;
  tone?: 'adaptive' | 'obsidian' | 'platinum';
  badgeLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Lockup oficial ORVA ("Orbital Radar 360") para la app móvil.
 * Utiliza exclusivamente los activos oficiales de marca sin redibujo manual.
 */
export function OrvaLogo({
  size = 'md',
  tone = 'adaptive',
  badgeLabel,
  style,
}: OrvaLogoProps) {
  const { polarity, palette } = useAppTheme();
  const resolvedTone =
    tone === 'adaptive' ? (polarity === 'light' ? 'obsidian' : 'platinum') : tone;
  const source = resolvedTone === 'obsidian' ? LOCKUP_OBSIDIAN : LOCKUP_PLATINUM;
  const dims = SIZE_METRICS[size];

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={badgeLabel ? `ORVA ${badgeLabel}` : 'ORVA Seguridad'}
      style={[styles.row, style]}
    >
      <Image
        source={source}
        style={{ width: dims.width, height: dims.height }}
        contentFit="contain"
        accessibilityIgnoresInvertColors
      />
      {badgeLabel ? (
        <View
          style={[
            styles.badge,
            {
              backgroundColor: palette.bgFlat,
              borderColor: palette.borderNeutral,
            },
          ]}
        >
          <Text style={[styles.badgeText, { color: palette.text }]} numberOfLines={1}>
            {badgeLabel}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** Alias de compatibilidad retroactiva durante la migración modular móvil */
export const Tec360Logo = OrvaLogo;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  badge: {
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: {
    fontFamily: MONO_FONT,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
});
