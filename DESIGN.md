---
name: ORVA (antes Tec360 Seguridad)
version: 4.5.0
description: Sistema de Identidad Visual "Swiss Architectural Security × Monochromatic Gray Neumorphism" — Arquitectura Modular ORVA (ORVA, ORVA Live, ORVA Campo, ORVA 24/7, ORVA Flotas, ORVA Pro), Hero Fleet Trio (SUV + Carga Pesada + Moto), Transición Arquitectónica de Polaridad y Cápsula Dock Flotante Móvil
colors:
  obsidian: "#0B0B0D"
  dark-well: "#121317"
  dark-chassis: "#16181D"
  dark-control: "#232429"
  dark-pill-active: "#2B2E38"
  neutral-stroke: "#64748B"
  dark-text-secondary: "#CBD5E1"
  platinum: "#E2E8F0"
  light-well: "#C8D0DF"
  light-chassis: "#D8DEE9"
  light-flat: "#E8ECF4"
  light-control: "#FFFFFF"
  light-text-secondary: "#334155"
  light-shadow: "#8C98AD"
  digital-violet: "#5A29E4"
  industrial-amber: "#E9A100"
  regenerative-red: "#D91E36"
neumorphism:
  rule: "Plano para leer (0px, 1px), Relieve gris/blanco de alto contraste para actuar (6px, +-6px blur 12px) + Cápsula dock móvil 28px + Puente de Polaridad Landing"
  lightChassis: "#D8DEE9"
  lightFlat: "#E8ECF4"
  lightControl: "#FFFFFF"
  lightWell: "#C8D0DF"
  lightHighlight: "#FFFFFF"
  lightShadow: "#8C98AD"
  darkChassis: "#16181D"
  darkControl: "#232429"
  darkActivePill: "#2B2E38"
  darkWell: "#121317"
  darkHighlight: "#323642"
  darkShadow: "#07080A"
  neutralStroke: "#64748B"
typography:
  monumental:
    fontFamily: "Archivo, Bahnschrift, Inter, system-ui, sans-serif"
    fontSize: "clamp(3.5rem, 11vw, 9.5rem)"
    fontWeight: 800
    lineHeight: 0.88
    letterSpacing: "-0.04em"
  display:
    fontFamily: "Archivo, Inter, system-ui, sans-serif"
    fontSize: "clamp(2.25rem, 4.5vw, 3.75rem)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Geist, Inter, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: "normal"
  telemetry:
    fontFamily: "Geist Mono, Liberation Mono, JetBrains Mono, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0.02em"
rounded:
  flatReading: "0px"
  tactileControl: "6px"
  serviceCard: "8px"
  polarityBridgeBar: "8px"
  lightMonolithDesktop: "16px"
  lightMonolithMobile: "14px"
  mobileDockPill: "21px"
  mobileDockTrack: "28px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
  4xl: "96px"
components:
  hero-fleet-trio:
    asset: "brand-workspace/deliverables/ui/hero-fleet-trio-v4.png"
    subjects: "SUV blindada + camión de carga pesada B2B + motocicleta táctica"
    background: "#0B0B0D"
  polarity-bridge:
    monolithSurface: "#D8DEE9"
    monolithRadiusDesktop: "16px"
    monolithRadiusMobile: "14px"
    monolithInsetDesktop: "24px"
    monolithInsetMobile: "10px"
    topDecompressionGradient: "linear-gradient(180deg, #0B0B0D 0%, #16181D 45%, #323642 78%, #64748B 100%)"
    botDecompressionGradient: "linear-gradient(180deg, #64748B 0%, #323642 30%, #16181D 65%, #0B0B0D 100%)"
    bridgePillBg: "#16181D"
    bridgePillBorder: "1.5px solid #64748B"
    bridgePillRadius: "8px"
    bridgePillOverlap: "-22px"
    scrollAnimation: "animation-timeline: view() + @keyframes polarity-decompress (prefers-reduced-motion gated)"
  mobile-pill-navbar:
    height: "56px"
    roundedTrack: "28px"
    roundedPill: "21px"
    centerActionSize: "42px"
    centerActionFill: "#5A29E4"
    lightTrack: "#C8D0DF"
    lightActivePill: "#FFFFFF"
    darkTrack: "#121317"
    darkActivePill: "#2B2E38"
---

# ORVA (antes Tec360 Seguridad) — Sistema de Identidad Visual v4.5 (*Swiss Architectural Security × Polaridad Progresiva*)

## 1. Estrategia Visual, Hero de Flota y Transición Arquitectónica

- **Hero con Trío de Vehículos (`hero-fleet-trio-v4.png`):** Fotografía de estudio en clave baja (`#0B0B0D`) que reúne simultáneamente una **SUV blindada**, un **camión de carga pesada B2B** y una **motocicleta**, comunicando de inmediato los tres segmentos de cobertura sin texto explicativo adicional.
- **Transición Suave Oscuro ↔ Monolito Claro (`PolarityBridge`):** En lugar de un corte horizontal brusco de extremo a extremo, el bloque claro *Arquitectura de Protección* se presenta como un **monolito gris plata encapsulado (`#D8DEE9`, borde `1.5px solid #64748B`, radio `16px` Desktop / `14px` Mobile, margen lateral continuo `#0B0B0D` de `24px` Desktop / `10px` Mobile)** precedido y cerrado por **bandas cromáticas de descompresión (`#0B0B0D → #16181D → #323642 → #64748B → #D8DEE9`)**. En el umbral superior flota la barra puente de telemetría (`#16181D`, `8px`, sombra `0 8px 16px #07080ACC`), mientras las 3 líneas de servicio viven dentro de tarjetas neumórficas blancas elevadas (`#FFFFFF`, `8px`, sombra `#8C98AD`). En web (`globals.css`), se potencia con `animation-timeline: view()` y `@media (prefers-reduced-motion: no-preference)`.
- **Neumorfismo Monocromático en lo Operacional:** Todos los controles operativos entre Landing (`03`), Consola Web (`03`) y App Móvil (`04`, `05`) emplean contraste blanco/gris (`#FFFFFF` sobre `#D8DEE9` en claro; `#232429` sobre `#16181D` en oscuro) con perímetro neutro `1px solid #64748B` y colores auxiliares confinados a micro-LEDs internos (más el botón `+` `#5A29E4` del dock móvil `MobilePillNavbar`).
- **Estándar Humano Inmutable:** Exclusivamente **técnicos certificados** (cero menciones a instituciones educativas externas).

## 2. Marca Madre ORVA, Sub-Marcas Modulares e Isotipo Monocromático Plano

El isotipo **Orbital Radar (`278°` en `viewBox="0 0 64 64"`)** y el wordmark **`ORVA`** (evolución de *Tec360 Seguridad*, descriptor opcional `CONTROL & ASISTENCIA VEHICULAR`) se usan siempre planos y monocromáticos (`#E2E8F0` sobre oscuro, `#0B0B0D` sobre claro), sin degradados, brillos ni subtítulos heredados. Lockups oficiales: `orva-v4-lockup-platinum.svg/.png` y `orva-v4-lockup-obsidian.svg/.png` (junto con el respaldo de transición `tec360-v4-*`).

### Arquitectura de Marca Modular (ORVA)
El ecosistema se ordena bajo un único nombre madre (**`ORVA`**) escalable a vehículos, flotas, talleres, uniformes, web, app y piezas sociales:

| Sub-Marca | Módulo / Ámbito Operativo | Micro-LED / Acento | Canales Principales |
| :--- | :--- | :--- | :--- |
| **`ORVA`** | Marca madre: Hero, app cliente y respaldo institucional | `#5A29E4` / `#E2E8F0` | Web, App Cliente, Institucional |
| **`ORVA Live`** | `01 / INSTALACIONES` OEM GPS/dashcam y telemetría Traccar cada 10s | `#5A29E4` | Consola `/gps`, App Rastreo |
| **`ORVA Campo`** | `02 / MECÁNICA` preventiva, escáner OBD-II y despacho `< 30 min` en sitio | `#E9A100` | Solicitud 1 Vista, Visitas en Sitio |
| **`ORVA 24/7`** | Recuperación vehicular, corte seguro `0 km/h` y `TOKEN 24H` | `#D91E36` | Despacho Crítico, Enlace Policial |
| **`ORVA Flotas`** | Gestión corporativa B2B (carga pesada, SUVs, motocicletas) | `#5A29E4` | Portal B2B, Flotas Pesadas |
| **`ORVA Pro`** | Red de técnicos certificados, talleres y billetera (`RECAUDO DIRECTO · CERO DISPERSIONES`) | `#E9A100` | App Técnico, Academia, Talleres |

## 3. Paleta Dual en Grises de Alto Contraste + WCAG 2.2 AA/AAA (sRGB Exacto)

### A. Tema Oscuro Operacional (*Gunmetal / Carbón*)
- **Chasis base:** `#16181D` (`#E2E8F0` encima: **`14.41:1` AAA**). Hero editorial: `#0B0B0D` (**`15.95:1` AAA**).
- **Control elevado:** `#232429` (`#E2E8F0` encima: **`12.56:1` AAA**) con luz `-6 -6 12 #323642` + sombra `6 6 12 #07080A`. Píldora activa dock: `#2B2E38` (**`10.99:1` AAA**).
- **Pozo *inset* y carril dock:** `#121317` (`#E2E8F0` encima: **`15.06:1` AAA**).

### B. Tema Claro de Alto Contraste (*Gris Plata vs Blanco Puro*)
- **Monolito y chasis base:** `#D8DEE9` (`#0B0B0D` encima: **`14.56:1` AAA**).
- **Lectura plana (`0px`):** `#E8ECF4` con `1px solid #0B0B0D` (**`16.61:1` AAA**).
- **Control elevado, píldora dock y tarjetas Arquitectura:** `#FFFFFF` (`#0B0B0D` encima: **`19.66:1` AAA**) con luz `-6 -6 12 #FFFFFF` + sombra `#8C98AD`.
- **Pozo *inset* y carril dock:** `#C8D0DF` (`#0B0B0D` encima: **`12.68:1` AAA**).
- **Perímetro neutro SC 1.4.11:** `1px solid #64748B` (**`3.07:1`–`4.76:1`** en todas las superficies claras y oscuras).

### C. Micro-Detalles LED Semánticos (Prohibido Usar como Relleno de Botón Operacional)
- **#5A29E4** (`01 Instalaciones / Solicitar / + Dock`): `7.31:1` en `#FFFFFF` (`+` `#FFFFFF`: `7.31:1` AAA); en `#232429` (`2.12:1`) exige bisel `1px solid #E2E8F0`. En badge editorial `01 / INSTALACIONES` usa tinta `#FFFFFF` (`7.31:1` AAA).
- **#E9A100** (`02 Mecánica / Técnico`): `7.05:1` en `#232429`; en `#FFFFFF` (`2.20:1`) exige bisel `1px solid #0B0B0D`.
- **#D91E36** (`03 Recuperación / Corte / Token`): `3.09:1` en `#232429` y `5.01:1` en `#FFFFFF` (`>= 3.0:1` SC 1.4.11).

## 4. Tipografía, Controles Clonados y CSS Moderno

1. **Display (`Archivo`), Cuerpo (`Geist`), Telemetría (`Geist Mono`):** Coordenadas `LAT 6.2088° N · LON 75.5671° W`, CTAs con flecha Unicode `→` (prohibido `->`).
2. **Controles Clonados (Web ↔ App):** `SOLICITAR SERVICIO →` (`#5A29E4` LED), `CORTE 0 KM/H →` (`#D91E36` LED), `TOKEN 24H →` (`#D91E36` LED).
3. **CSS Web Moderno:** `<meta name="color-scheme" content="light dark">`, `light-dark()`, respaldo `@media (prefers-color-scheme: dark)` / `@media (forced-colors: active)` y transición de polaridad por scroll `@supports ((animation-timeline: view()) and (animation-range: entry))` bajo `@media (prefers-reduced-motion: no-preference)`.
