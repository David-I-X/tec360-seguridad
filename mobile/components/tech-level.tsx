import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, LIGHT_COLORS, MONO_FONT, RADIUS, TABULAR_NUMS, type ThemePolarity } from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';

type IconName = keyof typeof Ionicons.glyphMap;

interface RankConfigItem {
  label: string;
  icon: IconName;
  variant: 'primary' | 'amber' | 'neutral';
}

const RANK_CONFIG: Record<string, RankConfigItem> = {
  bronze: { label: 'BRONCE', icon: 'shield-outline', variant: 'neutral' },
  silver: { label: 'PLATA', icon: 'ribbon-outline', variant: 'neutral' },
  gold: { label: 'ORO', icon: 'medal-outline', variant: 'amber' },
  elite: { label: 'ÉLITE', icon: 'diamond-outline', variant: 'primary' },
};

interface TechLevelProps {
  rank?: string;
  points?: number;
  rating?: number;
  totalServices?: number;
  size?: 'sm' | 'md';
  showPoints?: boolean;
  showStars?: boolean;
}

export default function TechLevel({
  rank = 'bronze',
  points = 0,
  rating = 0,
  totalServices = 0,
  size = 'md',
  showPoints = false,
  showStars = true,
}: TechLevelProps) {
  const { palette, isDark } = useAppTheme();
  const config = RANK_CONFIG[rank] || RANK_CONFIG.bronze;
  const fontSize = size === 'sm' ? 10 : 11;
  const iconSize = size === 'sm' ? 11 : 13;

  const badgeBg =
    config.variant === 'primary'
      ? COLORS.primary
      : config.variant === 'amber'
        ? COLORS.amber
        : palette.bgFlat;
  const badgeFg =
    config.variant === 'primary'
      ? COLORS.onPrimary
      : config.variant === 'amber'
        ? COLORS.onAmber
        : palette.text;
  const badgeBorder =
    config.variant === 'primary'
      ? isDark
        ? '#E2E8F0'
        : '#0B0B0D'
      : config.variant === 'amber'
        ? '#0B0B0D'
        : palette.border;

  const starActiveColor = isDark ? COLORS.amber : COLORS.primary;
  const filledStars = Math.round(rating);

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`Nivel ${config.label}${rating > 0 ? `, calificación ${rating.toFixed(1)} de 5` : ''}${showPoints ? `, ${points} puntos` : ''}`}
    >
      <View
        style={[
          styles.badge,
          {
            backgroundColor: badgeBg,
            borderColor: badgeBorder,
          },
        ]}
      >
        <Ionicons name={config.icon} size={iconSize} color={badgeFg} />
        <Text style={[styles.badgeLabel, { color: badgeFg, fontSize }]}>{config.label}</Text>
      </View>

      {showStars && rating > 0 && (
        <View style={styles.starsRow}>
          {[1, 2, 3, 4, 5].map((s) => (
            <Ionicons
              key={s}
              name={s <= filledStars ? 'star' : 'star-outline'}
              size={size === 'sm' ? 10 : 12}
              color={s <= filledStars ? starActiveColor : palette.border}
            />
          ))}
          <Text
            style={[
              styles.ratingNum,
              TABULAR_NUMS,
              { color: palette.textSecondary, fontSize: size === 'sm' ? 10 : 11 },
            ]}
          >
            {rating.toFixed(1)}
          </Text>
        </View>
      )}

      {showPoints && (
        <Text
          style={[
            styles.points,
            TABULAR_NUMS,
            { color: isDark ? palette.text : palette.primary, fontSize: size === 'sm' ? 10 : 11 },
          ]}
        >
          {points} PTS
        </Text>
      )}

      {totalServices > 0 && (
        <Text
          style={[
            styles.services,
            TABULAR_NUMS,
            { color: palette.textSecondary, fontSize: size === 'sm' ? 10 : 11 },
          ]}
        >
          · {totalServices} serv.
        </Text>
      )}
    </View>
  );
}

/** Returns the ORVA v4.5 architectural border color for avatar ring based on rank and polarity. */
export function getRankBorderColor(rank?: string, polarity: ThemePolarity = 'dark'): string {
  switch (rank) {
    case 'elite':
      return polarity === 'light' ? LIGHT_COLORS.primary : COLORS.text;
    case 'gold':
      return polarity === 'light' ? '#0B0B0D' : COLORS.amber;
    case 'silver':
      return polarity === 'light' ? '#334155' : '#CBD5E1';
    default:
      return COLORS.borderNeutral;
  }
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.sharp,
    borderWidth: 1,
  },
  badgeLabel: {
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingNum: {
    fontWeight: '700',
    fontFamily: MONO_FONT,
    marginLeft: 3,
  },
  points: {
    fontWeight: '700',
    fontFamily: MONO_FONT,
  },
  services: {
    fontWeight: '600',
  },
});
