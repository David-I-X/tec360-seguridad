---
name: socialwork
description: Portable 4-layer editorial dark-mode social media pipeline (Meta/TikTok 2026 safe zones 4:5 / 3:4 / 9:16 / video_9_16, carousels with 3x3 Pillow grid preview, HyperFrames + Remotion dual video engine, programmatic geometry/copy validator, and Goldfish adversarial review). Activate when asked to design feed posts, carousels, stories, or Reels/Shorts with "socialwork".
---

# `socialwork` v3.0 — Portable 4-Layer Editorial Social Media Pipeline

Cuando el usuario diga **"ejecútalo con socialwork"** o **"socialwork"**, ejecuta las **4 Capas (Fases 0–6)** en orden sin mezclar tokens de landing page en las piezas sociales.

## Fase 0 — Capa 0: Tokens & Reglas de Marca
1. Lee `./DESIGN.md` (si existe), `./social-tokens.json` (basado en `templates/social-tokens.template.json`), `resources/social-brand-rules.template.md`, `resources/safe-zones.md`, `resources/negative-constraints.md`, `resources/archetypes.md` y `resources/video-production.md`.
2. Si existe `.agents/product-marketing.md`, cárgalo para mantener tono, segmentos y pruebas verificables sin inventar métricas.

## Fase 1 — Capa 1: Brief Invertido & Repurposing (`templates/brief-invertido.template.md`)
- Define **lugar físico exacto, hora del día y fricción humana real** antes de mencionar atributos técnicos.
- Elige **1 solo formato** (`4:5`, `3:4`, `9:16`, `Carrusel 4:5` o `video_9_16`), **1 solo arquetipo** (`Route Map`, `Split-Screen`, `Macro UI`, `Carrusel & POV`, `Video 9:16`) y **1 solo color de acento**.
- Fija presupuesto estricto: `<= 10` palabras en lienzo estático, `<= 8` palabras en titular por slide de carrusel (con **Slide 2 como segunda portada**), `0` párrafos `<p>`, caption pre-fold `<= 120` caracteres y videos `<= 59s` (subtítulos `<= 2` líneas × `3–5` palabras).
- Si existe un `.mp4` de referencia local, extrae ritmo/keyframes vía `ffprobe`/`ffmpeg` (prohibido usar cookies privadas de redes).

## Fase 2 — Ideación & Gradación Fotográfica
- Usa fotografías reales del proyecto o diseña pósters/escenas nocturnas con `canvas-design` / `Stitch` / generador visual (sin vocabulario web UI ni texto incrustado en fotografía).
- Grada la escena para asegurar fondo oscuro (`#0B0B0D` / `#16181D`) y scrim adaptativo (`40%` a `80%`) detrás de la tipografía.

## Fase 3 — Capa 2 (Estático/Carrusel) o Capa 3 (Video `9:16`)
- **Capa 2 (Estáticos & Carruseles):** Compón geometría (`U-Frame`, `Círculo → Línea → Cuadrado`), tipografía monumental, recorte Macro `>= 300%` (`FIG 0.1`) o carrusel multipágina (`ArtCraft` / `canvas-design`). Inserta el logotipo oficial intacto. Para feed/carruseles genera preview `3×3`:
  ```bash
  python tools/social-grid-preview.py --dir <carpeta-renders> --out <grid-3x3.png>
  ```
- **Capa 3 (Video Vertical `9:16`):** Clips reales/POV o HTML-GSAP (`hyperframes` + `ffmpeg`) o texto cinético/datos React (`remotion-shorts-skill` + `remotion-best-practices`), manteniendo subtítulos dentro de `x=96..888, y=288..1248`, duración `<= 59s` y audio `-14 LUFS`.

## Fase 4 — Poda (`distill`) + Validadores Deterministas
1. Aplica poda visual (`impeccable distill` si está instalada) eliminando contenedores y ruido sobrante.
2. Valida coordenadas, carruseles, video `9:16` y `forbiddenTerms`:
   ```bash
   node tools/social-safe-zone-check.mjs <pieza.manifest.json> --tokens <ruta/social-tokens.json>
   ```
3. Si `unslop` está instalado, ejecuta `banned_phrase_scan.py` exigiendo `0` violaciones `hard`.

## Fase 5 — Inspección Multimodal & Revisión Goldfish
1. Inspecciona visualmente cada `.png` exportado (y el mosaico `3×3`) a escala móvil (~30%).
2. Ejecuta una revisión adversarial independiente (sin historial de chat previo) verificando R1–R7: lockup puro, safe zones Meta/TikTok 2026, cero botones/tarjetas/grillas, Slide 2 portada, límites de video/subtítulos, cero slop y contraste WCAG AA.

## Fase 6 — Entrega (`templates/delivery-pack.template.md`)
Entrega `.png`, `.webp`, `grid-3x3.png`, `.manifest.json`, `.mp4` (si aplica), reporte `PASS` y caption final listo para publicar.
