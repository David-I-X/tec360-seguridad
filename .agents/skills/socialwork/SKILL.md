---
name: socialwork
description: Pipeline editorial dark-mode de 4 capas para redes sociales de ORVA / Tec360 Seguridad (Posts 4:5, Carruseles 4:5 con preview 3x3, Stories 9:16 y Video 9:16 con HyperFrames + Remotion + ArtCraft). Activar SIEMPRE que el usuario diga "ejecútalo con socialwork", "ejecutalo con socialwork", "socialwork" o solicite diseñar posts, carruseles, portadas, stories o Reels/TikToks para Instagram, Meta Ads, TikTok o LinkedIn.
---

# `socialwork` v3.0 — Pipeline Editorial en 4 Capas (Estáticos + Carruseles + Video `9:16`)

Cuando el usuario diga **"ejecútalo con socialwork"** (o pida piezas de redes sociales para ORVA / Tec360 Seguridad), ejecuta **TODAS** las fases en orden.

> [!IMPORTANT]
> **Regla de Aislamiento (`mode: social-editorial`):** `socialwork` **NO** hereda gramática funcional de landing page (`card-tactical`, botones CTA dibujados, grillas `2x2`/`1x3`, navbars superiores ni mockups completos de teléfono). Toda skill externa (`social`, `canvas-design`, `hyperframes`, `remotion-shorts-skill`, `remotion-best-practices`, `impeccable`) queda subordinada a `resources/social-brand-rules.md` y `resources/social-tokens.json`.

```
  CAPA 0             CAPA 1              CAPA 2 (Estático)          CAPA 3 (Video 9:16)        GATES & AUDITORÍA
┌───────────┐     ┌──────────────┐     ┌────────────────────┐     ┌────────────────────┐     ┌───────────────────┐
│ BrandRules│────▶│ Brief +      │─┬──▶│ canvas-design /    │     │ HyperFrames        │─┬──▶│ distill + SafeZone│
│ Tokens v3 │     │ .agents/pm   │ │   │ JSON Noir + ArtCr. │     │ (clips/HTML-GSAP)  │ │   │ + unslop + EGM    │
│ ProductMkt│     │ + FFmpeg Brk │ └──▶│ + Grid 3x3 Pillow  │     │ Remotion (React)   │─┘   │ Goldfish R1–R7    │
└───────────┘     └──────────────┘     └────────────────────┘     └────────────────────┘     └───────────────────┘
```

---

## FASE 0 — Capa 0: Tokens ORVA v4.5, Reglas Maestras & Inventario Visual
1. Lee **en orden obligatorio**:
   - `.agents/product-marketing.md` (posicionamiento, segmentos, pruebas verificables y sistema de repurposing).
   - `.agents/skills/socialwork/resources/social-brand-rules.md` (separación `web-ui` vs `social-editorial`).
   - `.agents/skills/socialwork/resources/social-tokens.json` (`version: 3.0.0`, superficies `#0B0B0D`/`#16181D`, safe zones `4:5`/`3:4`/`9:16`/`video_9_16`, límites de carrusel y subtítulos).
   - `negative-constraints.md`, `safe-zones.md`, `archetypes.md`, `hooks-and-copy.md`, `prompt-dictionary.md` y `video-production.md`.
2. Revisa fotografía real y logotipos en `brand-workspace/` antes de generar fondos nuevos:
   - Fotos: `brand-workspace/assets-in/colaboracion/moto-mecanica-tactica-hero.jpg`, `brand-workspace/assets-in/landing/{basic-mechanics-poster.jpg, hero-suv-studio.jpg, reaction-team-poster.jpg, tactical-installation-bay.jpg, hero-fleet-trio-v4.png}`.
   - Lockups oficiales monocromáticos v4.5 intactos: `brand-workspace/deliverables/logo/orva-v4-lockup-platinum.png` (`ORVA`, preferido) / `orva-v4-lockup-obsidian.png`, o respaldo plano v4 de transición `brand-workspace/deliverables/logo/tec360-v4-lockup-platinum.png` / `tec360-v4-lockup-obsidian.png` (prohibido el isotipo squircle v3 con gradiente `tec360-logo-oficial.png`).
   - **Regla 1+1:** Exactamente **1 sub-marca** (`ORVA`, `ORVA Live`, `ORVA Campo`, `ORVA 24/7`, `ORVA Flotas` u `ORVA Pro`) y **1 solo acento** (`#5A29E4`, `#E9A100` o `#D91E36`).

---

## FASE 1 — Capa 1: Estrategia, Repurposing & Brief Invertido (`social` + `brief-invertido`)
Apóyate en `.agents/skills/social/SKILL.md` (leyendo `.agents/product-marketing.md`) y completa `templates/brief-invertido.template.md` antes de abrir herramientas visuales:
1. **Lugar físico, hora y fricción humana real** (prohibido abrir listando features técnicas).
2. **Sistema de Repurposing (cuando aplique campaña/pilar):** 1 idea pilar → `1` Carrusel `4:5` (`5–7 slides`) + `3–5` guiones de Video `9:16` (`<= 59s`).
3. **Video Breakdown seguro (opcional):** Si el usuario entrega un `.mp4` de referencia local, extrae ritmo/planos con `ffprobe` y `ffmpeg` (`resources/video-production.md`). **Prohibido** leer cookies o sesiones privadas de Instagram.
4. **Formato único & Arquetipo (`archetypes.md`):** `A: Route Map`, `B: Split-Screen`, `C: Macro UI (FIG 0.1)`, `D: Carrusel 4:5 & POV`, o `E: Video Vertical 9:16`.
5. **Presupuesto de Copy (`crisp-human`):**
   - Estático: `<= 10 palabras` en lienzo, `0` párrafos `<p>`.
   - Carrusel: `<= 8 palabras` en titular por slide, `1` solo punto por slide, **Slide 2 diseñada como segunda portada autónoma**.
   - Video `9:16`: duración `<= 59s`, subtítulos `<= 2 líneas` × `3–5 palabras` por línea.
   - Caption Pre-Fold: primera oración `<= 120 caracteres`, cero `"SENA"` (usar `"técnicos certificados"`).

---

## FASE 2 — Ideación, Fotografía Nocturna & Gradación
- **Exploración visual / póster editorial:** Combina `.agents/skills/canvas-design/SKILL.md` (regla 90% diseño visual / 10% texto esencial) con `StitchMCP` o `image-generator` usando estrictamente el **Esquema JSON Fotográfico Nocturno** de `resources/prompt-dictionary.md` (sin texto incrustado ni estética CGI/plástica).
- **Gradación cinematográfica (`LightCraft` / `FFmpeg`):** Ajusta sombras obsidiana (`#0B0B0D` / `#16181D`), exposición y scrim adaptativo (`40%` arriba → `80%` abajo) manteniendo contraste mínimo WCAG (`4.5:1` / `3.0:1` display monumental).

---

## FASE 3 — Ejecución por Capa (`Estático/Carrusel` vs `Video 9:16`)

### Capa 2 — Estáticos y Carruseles (`ArtCraft` + `canvas-design` + `social-grid-preview.py`)
- **`VectorCraft`:** Geometría `U-Frame` abierta y vector `Círculo → Línea → Cuadrado` (`4px`).
- **`FigCraft`:** Obligatorio para **Arquetipo C (`Macro UI >= 300%`)** y auditoría de coordenadas vía `inspect_document` (`absoluteBounds`).
- **`PhotoCraft`:** Canvas maestro (`1080×1350`, `1080×1440` o `1080×1920`), scrim oscuro, montaje de lockup oficial intacto (`110–180px`) y exportación `.png` + `.webp`.
- **`DesignCraft`:** Secuencia multipágina de carruseles `4:5` garantizando Slide 2 como segunda portada y márgenes uniformes (`34px` laterales, `250px` abajo).
- **Previsualización obligatoria del Grid `3×3`:** Antes de pasar a Fase 4 en piezas de feed o carruseles, genera el mosaico `3×3` en celdas `3:4`:
  ```powershell
  .\backend\.venv\Scripts\python.exe brand-workspace/tools/social-grid-preview.py --dir <carpeta-renders> --out <preview-3x3.png>
  ```

### Capa 3 — Video Vertical `9:16` (`HyperFrames` + `Remotion` + `FFmpeg` / `ArtCraft`)
Elige el motor según naturaleza del video (`resources/video-production.md`):
1. **Clips reales / POV nocturno / composición HTML-GSAP (`hyperframes` + `ffmpeg`):** Edita grabaciones reales, recorta `1080×1920` (`<= 59s`), incrusta subtítulos en caja `x=96..888, y=288..1248`, aplica gradación y normaliza audio a `-14 LUFS`.
2. **Texto cinético / datos / trazados de ruta (`remotion-shorts-skill` + `remotion-best-practices`):** Renderiza localmente en `1080×1920` con animaciones determinísticas (`useCurrentFrame()` + `interpolate()`, cero CSS transitions) y safe zones bloqueadas por código (`288px` arriba, `672px` abajo, `96px` izq, `192px` der).
3. **Micro-animación de portada estática (`ArtCraft`):** `EffectCraft` + `SoundCraft` (`-14 LUFS`) + `FilmCraft`.

> **Confinamiento ArtCraft:** Lee insumos desde `./brand-workspace/` y escribe todos los entregables dentro de `./brand-workspace/deliverables/social/`.

---

## FASE 4 — Simplificación & Gates Deterministas (`distill` + `safe-zone-check` + `unslop`)
1. **Poda visual (`impeccable distill` — ya instalada en `.agents/skills/impeccable/reference/distill.md`):** Verifica que ningún elemento decorativo, borde cerrado ni dato secundario compita con el foco único de la pieza.
2. **Gate 1 — Geometría, Carrusel, Video y Terminología:**
   ```powershell
   node brand-workspace/tools/social-safe-zone-check.mjs <ruta-manifest.json>
   ```
   Exige **código de salida `0`** y `"pass": true` (cubre safe zones `4:5`/`3:4`/`9:16`/`video_9_16`, `<= 10` palabras, `Slide 2` portada, `<= 8` palabras/slide, `durationSec <= 59`, subtítulos `<= 2×5`, `FORBIDDEN_CTA_TERM`, `FORBIDDEN_BRAND_TERM` y `FORBIDDEN_SENA_TERM`).
3. **Gate 2 — Copy Anti-Slop (`theclaymethod/unslop`):**
   ```powershell
   .\backend\.venv\Scripts\python.exe .agents\skills\unslop\scripts\banned_phrase_scan.py <ruta-copy-o-caption.txt> --include-quoted
   ```
   (`--include-quoted` evita falsos negativos si el archivo o manifiesto contiene comillas; exige **`0` violaciones `hard`** bajo `presets/crisp-human.md` y `references/packs/pack-es-tec360-ui.md`).

---

## FASE 5 — Inspección Multimodal + Auditoría Goldfish (`egm-social-editorial`)
1. **Inspección visual directa:** Abre cada `.png` exportado (y la grilla `3×3` de `social-grid-preview.py` si aplica) con `read_file` evaluando legibilidad a ~30% de pantalla, contraste WCAG AA sobre foto y fidelidad del lockup oficial.
2. **Auditoría adversarial aislada (`egm-social-editorial`):**
   Lanza un subagente (`invoke_subagent`) con **cero historial previo** entregándole únicamente:
   - `.agents/plugins/egm/agents/social_editorial_critic.md`
   - `.agents/plugins/egm/resources/document_standards/tec360-social-standard.md` (`R1–R7`)
   - Imágenes `.png` / grilla `3×3`, manifiesto `.json`, salida de `social-safe-zone-check.mjs` y salida de `banned_phrase_scan.py`.
   - **Salida obligatoria:** `PASS` con **`0 Blockers` y `0 Majors`**. Si hay fallos, corrige en Capa 2/3, re-ejecuta Fase 4 y audita con un Goldfish nuevo.

---

## FASE 6 — Delivery Pack (`templates/delivery-pack.template.md`)
Entrega al usuario:
- Enlaces clicables (`file:///`) a `.png`, `.webp`, grid `3×3`, `.manifest.json` y `.mp4` (si aplica) en `brand-workspace/deliverables/social/`.
- Evidencia de gates: `social-safe-zone-check.mjs` (`PASS`), `banned_phrase_scan.py` (`0` violaciones `hard`) y veredicto Goldfish (`PASS`).
- Caption final con primera oración `<= 120` caracteres listo para copiar y publicar.
