# Tec360 Social Editorial Standard (Audit Rubric for `egm-social-editorial` — v3.0)

Toda pieza de redes sociales de ORVA / Tec360 Seguridad (`4:5`, `3:4`, `9:16` estático, carruseles `4:5` y video vertical `9:16`) debe evaluarse contra estas **7 reglas verificables** sin sesgo de historial previo.

---

## R1 — Integridad de Logo y Marca ORVA v4.5 (Blocker si falla)
- **Lockup oficial obligatorio:** Debe emplear los lockups planos monocromáticos `brand-workspace/deliverables/logo/orva-v4-lockup-platinum.png` (u `orva-v4-lockup-obsidian.png` sobre fondo claro), o bien el respaldo plano v4 de transición `brand-workspace/deliverables/logo/tec360-v4-lockup-platinum.png` (`tec360-v4-lockup-obsidian.png`).
- **Regla 1+1:** Máximo **1 sub-marca** (`ORVA`, `ORVA Live`, `ORVA Campo`, `ORVA 24/7`, `ORVA Flotas`, `ORVA Pro`) y **1 solo acento cromático** (`#5A29E4`, `#E9A100`, `#D91E36`).
- **Blocker inmediato** si aparece el badge squircle con gradiente v3 (`tec360-logo-oficial.png`), colores neón legado (`#00F0FF`, `#8B5CF6`, `#7C3AED`, `#F59E0B`), `"TELEMETRÍA & SEGURIDAD"`, `"TELEMETRIA & SEGURIDAD"`, isotipo Orbital Radar suelto sin nombre o SVG redibujado desde cero.
- **Blocker inmediato** si aparece la palabra `"SENA"` (debe decir `"técnicos certificados"`).
- **Major** si se mezclan múltiples colores de acento de distintas líneas de servicio en una misma pieza comercial.

## R2 — Safe Zones Meta / TikTok / Shorts 2026 (Blocker si falla)
- **`4:5` (`1080×1350`) / `3:4` (`1080×1440`):** Todo texto y lockup dentro de la columna central `1012px` (`x = 34..1046`) y arriba de los `250px` inferiores (`y + height <= 1100` en `4:5`, `<= 1190` en `3:4`).
- **Story / Cover Estático `9:16` (`1080×1920`):** Todo contenido entre `Y = 285` y `Y = 1248`, evitando el rail derecho `x = 853..1080` bajo `Y = 1152`.
- **Video Vertical `9:16` (`1080×1920`):** Todo texto, subtítulo y lockup estrictamente dentro de `x = 96..888` e `y = 288..1248` (`288px` arriba, `672px` abajo, `96px` izq, `192px` der).
- El reporte de `brand-workspace/tools/social-safe-zone-check.mjs` debe registrar `"pass": true`.

## R3 — Cero Estética Landing Page (Blocker si falla)
- **Prohibido:** Botones CTA dibujados (`"Ver más"`, `"Solicitar ahora"`, `"Cotizar ahora"`), grillas `2x2` / `1x3`, tarjetas SaaS con bordes/sombras, barras superiores fijas tipo navbar HTML, timelines falsos o mockups completos de teléfono/navegador.
- **Permitido para UI:** Únicamente Macro Zoom >= 300% (`FIG 0.1`) o vector limpio `Círculo → Línea → Cuadrado` con `U-Frame` perimetral abierto.

## R4 — Presupuesto de Texto y Párrafos (Blocker si falla)
- Máximo **10 palabras renderizadas totales** en el lienzo estático (ideal `3–8`).
- **0 párrafos de cuerpo (`<p>`).**
- En el caption, la primera oración previa al pliegue debe medir `<= 120` caracteres.

## R5 — Legibilidad Móvil Real y Contraste WCAG AA (Blocker / Major)
- Todo texto sobre fotografía debe contar con gradiente/scrim oscuro adaptativo (`40%–80%`, base `#0B0B0D` / `#16181D`) que garantice contraste `>= 4.5:1` (o `>= 3.0:1` display monumental `>= 64px`).
- Al inspeccionar el PNG exportado en miniatura (escala ~30%), titular y lockup se leen sin vibración visual ni estética plástica/CGI.

## R6 — Tensión de Arquetipo Único (Major si falla)
- Cada pieza comunica exactamente **1 idea, lugar o dato verificable** bajo 1 de los 5 arquetipos (`Route Map`, `Split-Screen`, `Macro UI`, `Carrusel 4:5 & POV`, `Video 9:16`).

## R7 — Carruseles `4:5`, Video `9:16` (`<= 59s`) y Copy Anti-Slop (Blocker / Major)
- **Carruseles `4:5`:**
  - `Major` si **Slide 2** carece de titular gancho propio diseñado como segunda portada (`CAROUSEL_SLIDE_2_HOOK`).
  - `Blocker` si algún titular de slide supera **8 palabras** o si el feed no pasó revisión con `social-grid-preview.py` (`3×3` celdas `3:4`).
- **Video Vertical `9:16`:**
  - `Blocker` si supera **59 segundos** (`durationSec > 59`) o si algún subtítulo supera **2 líneas simultáneas**.
  - `Major` si alguna línea de subtítulo supera **5 palabras** (`3–5` recomendado) o si el audio no está normalizado (`-14 LUFS`).
- **Anti-Slop (`unslop`):**
  - `Blocker` si `banned_phrase_scan.py` detecta cualquier violación `hard` en el copy de lienzo o caption.
