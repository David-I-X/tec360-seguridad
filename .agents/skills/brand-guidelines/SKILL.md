---
name: brand-guidelines
description: Aplicacion consistente de los estandares visuales corporativos de Tec360 Seguridad v4.0 ("Swiss Architectural Security") a cualquier artefacto (web Next.js, app movil Expo, videos cortos 16:9 / 9:16, presentaciones DeckCraft y documentos WordCraft/PdfCraft). Define los 6 colores exactos, geometria recta 0px/2px, jerarquia tipografica de 3 voces, ratios WCAG 2.2 AA/AAA, copy anti-slop y reglas de marca Orbital Radar 360.
---

# Brand Guidelines — Estándares Visuales Normativos de Tec360 Seguridad (v4.0 Oficial)

Activa esta Skill cuando se requiera actualizar tokens o verificar estándares normativos en web Next.js, app móvil Expo o documentos corporativos de **Tec360 Seguridad** (alineada 1:1 con `DESIGN.md` v4.0 y `brand-workspace/deliverables/brand-tokens.json`).

## 1. Paleta Estricta de 6 Colores y Variables CSS (`tec360-tokens.css`)

Ninguna interfaz web o móvil debe introducir colores fuera de estos 6 hexadecimales exactos:

```css
:root {
  color-scheme: dark;

  /* 3 Superficies y Tintas Base */
  --brand-obsidian: #0B0B0D;   /* Lienzo principal oscuro & tinta sobre Platino (15.95:1 AAA) */
  --brand-tech-gray: #232429;  /* Superficies secundarias, mapas y hairlines 1px (12.56:1 AAA) */
  --brand-platinum: #E2E8F0;   /* Tinta primaria sobre oscuro & bloque editorial claro (Reseda) */

  /* 3 Líneas de Servicio (Uso con Reglas Estrictas WCAG 2.2 AA/AAA) */
  --brand-digital-violet: #5A29E4;   /* Pilar 01 Instalaciones & GPS (5.93:1 AA con #E2E8F0; perímetro 1.5px solid #E2E8F0 en oscuro) */
  --brand-industrial-amber: #E9A100; /* Pilar 02 Mecánica Express (8.95:1 AAA vs #0B0B0D; tinta obligatoria #0B0B0D en relleno) */
  --brand-regenerative-red: #D91E36; /* Pilar 03 Recuperación 24/7 & Corte Motor (borde 1.5px solid #D91E36 sobre #0B0B0D) */

  /* Sistema Tipográfico de 3 Voces */
  --font-display: 'Archivo', 'Bahnschrift', 'Inter', system-ui, sans-serif;
  --font-sans: 'Geist', 'Inter', system-ui, sans-serif;
  --font-mono: 'Geist Mono', 'Liberation Mono', 'JetBrains Mono', monospace;

  /* Geometría Arquitectónica */
  --radius-none: 0px;
  --radius-micro: 2px;
}
```

## 2. Reglas de Comunicación, Copy Anti-Slop (`unslop`) y Líneas de Servicio
- **Cero menciones a entidades externas (SENA, etc.):** Todo respaldo técnico se expresa única y exclusivamente como **técnicos certificados**.
- **Copy Anti-Slop (`crisp-human`):** Redacción sobria y directa validada con `.agents/skills/unslop/scripts/banned_phrase_scan.py`. Prohibido usar muletillas IA (*"En el mundo actual..."*, *"No es solo X, es Y"*, *"Solución integral de vanguardia"*) o `lorem ipsum`.
- **Coherencia de las 3 Líneas de Servicio:**
  1. `01` **Instalaciones (`#5A29E4`):** GPS 4G Anti-Jammer, Dashcam HD en Nube, Telemetría CAN-Bus OEM y Alarmas Inteligentes.
  2. `02` **Mecánica (`#E9A100`):** Batería y Corriente, Cambio de Llantas, Aceite y Filtros, Frenos y Kit de Arrastre.
  3. `03` **Recuperación (`#D91E36`):** Corte Remoto Híbrido GPRS/SMS, Link Policial Público 24h, Cerco Satelital Traccar y Equipo de Reacción en Campo.

## 3. Reglas del Logotipo Maestro — Orbital Radar 360° (v4.0)
- **Activos Oficiales v4.0 en `brand-workspace/deliverables/logo/` (y respaldo `tec360-logo-oficial.png`):**
  - `tec360-v4-lockup-platinum.svg/.png` sobre fondos `#0B0B0D`/`#232429`.
  - `tec360-v4-lockup-obsidian.svg/.png` sobre bloques Platino `#E2E8F0`.
  - `tec360-v4-isotype-mono.svg/.png` para íconos cuadrados aislados (`278°` arco orbital en `viewBox="0 0 64 64"`).
- **Prohibiciones:** Cero brillos neón, degradados 3D ni subtítulos heredados como `"TELEMETRÍA & SEGURIDAD"`.

## 4. Tipografía, Geometría Suiza y Layout
- **Geometría Obligatoria (`0px` / `2px`):** Divisores estructurales `1px solid #232429` (oscuro) o `1px solid #0B0B0D` (platino). **Prohibidas** auroras difusas (`blur-3xl`), `backdrop-blur`, sombras neón y píldoras `rounded-full` genéricas.
- **Números Tabulares y CTAs:** Reservar `Geist Mono` (`tabular-nums`) para coordenadas canónicas (`LAT 6.2088° N · LON 75.5671° W`), velocidades, voltajes, índices `01/02/03` y botones en caja alta con flecha Unicode `→` (prohibido `->`).
- **Offsets de Navegación:** Desktop web `64px` navbar con `pt-24` (`96px`); Mobile web `56px` navbar; Mobile app Expo `56px` header con margen nativo `14px–18px`.
