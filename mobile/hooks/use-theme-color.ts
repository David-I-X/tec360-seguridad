/**
 * Dual-polarity color hook backed by ThemeProvider (ORVA v4.5).
 */

import { type ThemePalette } from '@/constants/theme';
import { useAppTheme } from '@/lib/theme-context';

export function useThemeColor(
  props: { light?: string; dark?: string },
  colorName: keyof ThemePalette
): string {
  const { polarity, palette } = useAppTheme();
  const colorFromProps = props[polarity];

  if (colorFromProps) {
    return colorFromProps;
  }

  return palette[colorName];
}
