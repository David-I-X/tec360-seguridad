/**
 * ORVA — Design System v4.5 ("Swiss Architectural Security — Polaridad Dual")
 *
 * Regla: "Plano para leer (0px, 1px), Relieve para actuar (6px, +-6px)"
 * - Polaridad Oscura: chassis #16181D, control #232429, dock pill #2B2E38, well #121317, texto #E2E8F0 / #CBD5E1
 * - Polaridad Clara: chassis #D8DEE9, control #FFFFFF, plano #E8ECF4, well #C8D0DF, sombra #8C98AD, texto #0B0B0D / #334155
 * - Perímetro neutro universal: 1px solid #64748B (#64748B reservado exclusivamente a bordes y divisores)
 * - Colores semánticos únicamente como micro-LED 5×20px, rieles 3px o distintivos sólidos de alto contraste (#5A29E4, #E9A100, #D91E36)
 */

import { Platform } from 'react-native';

export type ThemePolarity = 'dark' | 'light';

export const MONO_FONT = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export const TABULAR_NUMS = {
  fontVariant: ['tabular-nums'] as 'tabular-nums'[],
};

export interface ThemePalette {
  obsidian: string;
  bg: string;
  surface: string;
  surfaceHigh: string;
  sunken: string;
  bgCard: string;
  bgCardLight: string;
  bgFlat: string;
  bgOverlay: string;
  shadowDark: string;
  primary: string;
  primaryLight: string;
  primaryDark: string;
  primaryMuted: string;
  primaryBorder: string;
  amber: string;
  yellow: string;
  orange: string;
  red: string;
  redMuted: string;
  green: string;
  greenMuted: string;
  greenBorder: string;
  blue: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  onPrimary: string;
  onAmber: string;
  borderNeutral: string;
  border: string;
  borderLight: string;
}

export const COLORS: ThemePalette = {
  // ─── Surfaces (v4.5 Gunmetal + Obsidian + Neutral Perimeter) ────
  obsidian:      '#0B0B0D',
  bg:            '#16181D',
  surface:       '#232429',
  surfaceHigh:   '#2B2E38',
  sunken:        '#121317',
  bgCard:        '#232429',
  bgCardLight:   '#2B2E38',
  bgFlat:        '#121317',
  bgOverlay:     'rgba(11,11,13,0.92)',
  shadowDark:    '#07080A',

  // ─── Brand Accent Micro-LEDs (10% Rule) ────────────────────────
  primary:       '#5A29E4',
  primaryLight:  '#E2E8F0',
  primaryDark:   '#5A29E4',
  primaryMuted:  'rgba(90,41,228,0.16)',
  primaryBorder: '#E2E8F0',

  // ─── Semantic Status ───────────────────────────────────────────
  amber:         '#E9A100',
  yellow:        '#E9A100',
  orange:        '#E9A100',
  red:           '#D91E36',
  redMuted:      'rgba(217,30,54,0.14)',
  green:         '#5A29E4',
  greenMuted:    'rgba(90,41,228,0.16)',
  greenBorder:   '#64748B',
  blue:          '#64748B',

  // ─── Typography & Neutral Perimeter (WCAG AA/AAA) ─────────────
  text:          '#E2E8F0',
  textSecondary: '#CBD5E1',
  textMuted:     '#CBD5E1',
  onPrimary:     '#FFFFFF',
  onAmber:       '#0B0B0D',

  // ─── Borders ───────────────────────────────────────────────────
  borderNeutral: '#64748B',
  border:        '#64748B',
  borderLight:   '#64748B',
};

export const LIGHT_COLORS: ThemePalette = {
  // ─── Surfaces (v4.5 Cool Polar Steel + Alabaster + Slate Ink) ──
  obsidian:      '#0B0B0D',
  bg:            '#D8DEE9',
  surface:       '#FFFFFF',
  surfaceHigh:   '#FFFFFF',
  sunken:        '#C8D0DF',
  bgCard:        '#FFFFFF',
  bgCardLight:   '#FFFFFF',
  bgFlat:        '#E8ECF4',
  bgOverlay:     'rgba(11,11,13,0.72)',
  shadowDark:    '#8C98AD',

  // ─── Brand Accent Micro-LEDs (10% Rule) ────────────────────────
  primary:       '#5A29E4',
  primaryLight:  '#0B0B0D',
  primaryDark:   '#5A29E4',
  primaryMuted:  'rgba(90,41,228,0.12)',
  primaryBorder: '#0B0B0D',

  // ─── Semantic Status ───────────────────────────────────────────
  amber:         '#E9A100',
  yellow:        '#E9A100',
  orange:        '#E9A100',
  red:           '#D91E36',
  redMuted:      'rgba(217,30,54,0.12)',
  green:         '#5A29E4',
  greenMuted:    'rgba(90,41,228,0.12)',
  greenBorder:   '#64748B',
  blue:          '#64748B',

  // ─── Typography & Neutral Perimeter (WCAG AA/AAA) ─────────────
  text:          '#0B0B0D',
  textSecondary: '#334155',
  textMuted:     '#334155',
  onPrimary:     '#FFFFFF',
  onAmber:       '#0B0B0D',

  // ─── Borders ───────────────────────────────────────────────────
  borderNeutral: '#64748B',
  border:        '#64748B',
  borderLight:   '#64748B',
};

export function getPalette(polarity: ThemePolarity = 'dark'): ThemePalette {
  return polarity === 'light' ? LIGHT_COLORS : COLORS;
}

/**
 * Tactile relief recipes (paired +/-6px light/dark shadow + 1px neutral #64748B perimeter).
 */
export const NEU = {
  raised: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderNeutral,
    boxShadow: '-6px -6px 12px rgba(255,255,255,0.07), 6px 6px 12px rgba(0,0,0,0.85)',
  },
  raisedSm: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderNeutral,
    boxShadow: '-3px -3px 7px rgba(255,255,255,0.06), 4px 4px 9px rgba(0,0,0,0.75)',
  },
  raisedLight: {
    backgroundColor: LIGHT_COLORS.surface,
    borderWidth: 1,
    borderColor: LIGHT_COLORS.borderNeutral,
    boxShadow: '-6px -6px 12px #FFFFFF, 6px 6px 12px #8C98AD',
  },
  inset: {
    backgroundColor: COLORS.sunken,
    borderWidth: 1,
    borderColor: COLORS.borderNeutral,
    boxShadow: 'inset 4px 4px 8px rgba(0,0,0,0.85), inset -4px -4px 8px rgba(255,255,255,0.06)',
  },
  insetLight: {
    backgroundColor: LIGHT_COLORS.sunken,
    borderWidth: 1,
    borderColor: LIGHT_COLORS.borderNeutral,
    boxShadow: 'inset 4px 4px 8px #8C98AD, inset -4px -4px 8px #FFFFFF',
  },
  flatReadout: {
    backgroundColor: COLORS.bgFlat,
    borderRadius: 0,
    borderWidth: 1,
    borderColor: COLORS.borderNeutral,
  },
  flatReadoutLight: {
    backgroundColor: LIGHT_COLORS.bgFlat,
    borderRadius: 0,
    borderWidth: 1,
    borderColor: LIGHT_COLORS.borderNeutral,
  },
  accent: {
    backgroundColor: COLORS.primary,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    boxShadow: '-4px -4px 10px rgba(255,255,255,0.08), 6px 6px 14px rgba(0,0,0,0.8)',
  },
  dock: {
    backgroundColor: COLORS.sunken,
    borderWidth: 1,
    borderColor: COLORS.borderNeutral,
    boxShadow: '-6px -6px 14px rgba(255,255,255,0.06), 8px 8px 18px rgba(0,0,0,0.85)',
  },
  dockLight: {
    backgroundColor: LIGHT_COLORS.sunken,
    borderWidth: 1,
    borderColor: LIGHT_COLORS.borderNeutral,
    boxShadow: '-6px -6px 14px #FFFFFF, 8px 8px 18px #8C98AD',
  },
} as const;

export const GRADIENTS = {
  primary: ['#5A29E4', '#5A29E4'] as [string, string],
  accent:  ['#2B2E38', '#232429'] as [string, string],
  success: ['#5A29E4', '#5A29E4'] as [string, string],
  surface: ['#232429', '#16181D'] as [string, string],
} as const;

export const SHADOWS = {
  primary: {
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 6 },
    shadowOpacity: 0.7,
    shadowRadius: 12,
    elevation: 10,
  },
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 6, height: 6 },
    shadowOpacity: 0.6,
    shadowRadius: 12,
    elevation: 6,
  },
} as const;

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const RADIUS = {
  none: 0,
  sharp: 2,
  control: 6,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  capsule: 28,
  round: 9999,
} as const;

export const FONTS = {
  sizes: {
    xs: 12,
    sm: 14,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    title: 30,
  },
  weights: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
} as const;

/** Bottom space screens must reserve so content clears the floating dock. */
export const DOCK_CLEARANCE = 112;
