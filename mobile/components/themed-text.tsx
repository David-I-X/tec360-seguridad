import { StyleSheet, Text, type TextProps } from 'react-native';

import { MONO_FONT, TABULAR_NUMS } from '@/constants/theme';
import { useThemeColor } from '@/hooks/use-theme-color';
import { useAppTheme } from '@/lib/theme-context';

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: 'default' | 'title' | 'defaultSemiBold' | 'subtitle' | 'link' | 'telemetry';
};

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = 'default',
  ...rest
}: ThemedTextProps) {
  const baseColor = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  const { isDark } = useAppTheme();
  const linkColor = isDark ? '#E2E8F0' : '#5A29E4';
  const resolvedColor =
    type === 'link' && !lightColor && !darkColor ? linkColor : baseColor;

  return (
    <Text
      style={[
        { color: resolvedColor },
        type === 'default' ? styles.default : undefined,
        type === 'title' ? styles.title : undefined,
        type === 'defaultSemiBold' ? styles.defaultSemiBold : undefined,
        type === 'subtitle' ? styles.subtitle : undefined,
        type === 'link' ? styles.link : undefined,
        type === 'telemetry' ? styles.telemetry : undefined,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontSize: 16,
    lineHeight: 24,
  },
  defaultSemiBold: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 34,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '700',
    lineHeight: 26,
  },
  link: {
    lineHeight: 24,
    fontSize: 16,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  telemetry: {
    fontFamily: MONO_FONT,
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    ...TABULAR_NUMS,
  },
});
