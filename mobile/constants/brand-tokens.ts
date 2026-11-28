/**
 * ORVA — Tokens Oficiales de Marca v4.5 (Compartidos Web + Mobile Expo)
 * Sincronizado con DESIGN.md (v4.5.0) y brand-workspace/deliverables/brand-tokens.json.
 * Estándar humano exclusivo: técnicos certificados (cero alusiones a entidades terceras).
 */

export const BRAND_COLORS = {
  // Superficies v4.5 Swiss Architectural Security × Monochromatic Gray Neumorphism
  obsidian: "#0B0B0D",
  darkWell: "#121317",
  darkChassis: "#16181D",
  darkControl: "#232429",
  darkActivePill: "#2B2E38",
  neutralStroke: "#64748B",
  darkTextSecondary: "#CBD5E1",
  platinum: "#E2E8F0",
  lightWell: "#C8D0DF",
  lightChassis: "#D8DEE9",
  lightFlat: "#E8ECF4",
  lightControl: "#FFFFFF",
  lightTextSecondary: "#334155",
  lightShadow: "#8C98AD",

  // Detalles Micro-LED semánticos (regla 10%: prohibido usar como relleno de botón operacional)
  digitalViolet: "#5A29E4",
  industrialAmber: "#E9A100",
  regenerativeRed: "#D91E36",

  // Alias retrocompatibles v3 -> v4.5 para pantallas en migración progresiva
  void: "#0B0B0D",
  elevated: "#232429",
  alertSurface: "#16181D",
  violetCore: "#5A29E4",
  electricViolet: "#5A29E4",
  violetDeep: "#5A29E4",
  quantumBlue: "#64748B",
  telemetryCyan: "#E9A100",
  tacticalAmber: "#E9A100",
  armedEmerald: "#5A29E4",
  alertCrimson: "#D91E36",
  textPrimary: "#E2E8F0",
  textBodyTinted: "#CBD5E1",
  textDisplayDual: "#E2E8F0",
  borderVioletGlass: "#64748B",
  borderHairline: "#64748B",
} as const;

export const ORVA_SUBBRANDS = {
  core: "ORVA",
  live: "ORVA Live",
  campo: "ORVA Campo",
  reaccion: "ORVA 24/7",
  flotas: "ORVA Flotas",
  pro: "ORVA Pro",
} as const;

export const SERVICE_PILLARS = {
  instalacion: {
    id: "instalacion",
    title: "Instalaciones GPS 4G",
    scope: "Motos · Automóviles · Carga Pesada",
    accent: BRAND_COLORS.digitalViolet,
    ctaBg: BRAND_COLORS.darkControl,
    ctaText: BRAND_COLORS.platinum,
  },
  recuperacion: {
    id: "recuperacion",
    title: "Recuperación & Reacción 24/7",
    scope: "Corte 0 KM/H · Enlace Satelital 24h",
    accent: BRAND_COLORS.regenerativeRed,
    ctaBg: BRAND_COLORS.darkControl,
    ctaText: BRAND_COLORS.platinum,
  },
  mecanica: {
    id: "mecanica",
    title: "Mecánica en Sitio",
    scope: "Asistencia Express · Técnicos Certificados",
    accent: BRAND_COLORS.industrialAmber,
    ctaBg: BRAND_COLORS.darkControl,
    ctaText: BRAND_COLORS.platinum,
  },
} as const;
