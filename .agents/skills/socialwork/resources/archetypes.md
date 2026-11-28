# Arquetipos Editoriales & Routing (`socialwork` v3.0)

Cada pieza social selecciona **exactamente 1 arquetipo**, **1 sub-marca ORVA** y **1 color de acento**:
- `ORVA Live` / `ORVA Flotas` (`instalaciones`): `#5A29E4`
- `ORVA 24/7` (`reaccion`): `#D91E36`
- `ORVA Campo` / `ORVA Pro` (`mecanica`): `#E9A100`

---

## Arquetipo A — Route Map Minimalista (Uber Geometry)
- **Uso:** Tiempos reales de despacho, cobertura vial, auxilio mecánico o reacción en ruta (`4:5` o `9:16`).
- **Composición:**
  1. Fotografía nocturna full-bleed sobre `#0B0B0D` con gradiente oscuro (`40%` arriba → `80%` abajo).
  2. Marco abierto **U-Frame** perimetral dentro de la zona segura.
  3. Vector de telemetría limpio: **Círculo (Origen) → Línea Continua (Ruta) → Cuadrado (Destino)**.
  4. Headline monumental (`<= 8` palabras) + etiqueta `Geist Mono` opcional (`<= 3` palabras).
  5. Lockup oficial plano (`orva-v4-lockup-platinum.png` o `tec360-v4-lockup-platinum.png`) sobre la zona muerta.
- **Motores:** `canvas-design` / `image-generator` (JSON nocturno) + `LightCraft` + `VectorCraft` + `PhotoCraft`.

## Arquetipo B — Split-Screen Cinematográfico (Fricción / Solución `9:16`)
- **Uso:** Stories y portadas `9:16` (`1080 × 1920`) que contraponen riesgo nocturno vs control técnico certificado.
- **Composición:**
  - Mitad superior (`y = 0..960`): Fricción real en vía/bahía (texto siempre bajo `Y = 285`).
  - Mitad inferior (`y = 960..1920`): Solución ORVA / Tec360 encapsulada entre `Y = 960..1248`, evitando `x > 853` debajo de `Y = 1152`.
- **Motores:** `LightCraft` + `PhotoCraft` (y opcional `HyperFrames` si lleva metraje en movimiento).

## Arquetipo C — Macro UI & Hardware Zoom (`FIG 0.1` Estilo Linear)
- **Uso:** Mostrar tecnología real (alertas Traccar cada 10s, corte `0 km/h`, telemetría GPS) **sin mockups completos de celular**.
- **Composición:** Recorte **Macro Zoom >= 300%** de un único nodo o módulo hardware ocupando >55% del área + etiqueta `Geist Mono` (`FIG 0.1 — TELEMETRÍA EN VIVO`).
- **Motores:** `FigCraft` (`inspect_document` -> `absoluteBounds`) + `PhotoCraft`.

## Arquetipo D — Carrusel Editorial `4:5` & POV de Alto Contraste (Psicología de Swipe)
- **Uso:** Carruseles educativos `4:5` (`5–7 slides` ideales, máx. `10`), cifras verificables y POV en bahía/vía.
- **Reglas obligatorias de Swipe (Fase 1/3):**
  1. **Un solo punto por slide:** Prohibido amontonar listas de 4 bullets; cada slide responde a 1 idea.
  2. **Slide 1 (Portada principal):** Fricción humana + titular `<= 8` palabras + indicador discreto de deslizamiento en zona segura.
  3. **Slide 2 diseñada como segunda portada:** En el feed, si el usuario pasa de largo, Instagram vuelve a mostrar la **Slide 2**. Debe llevar titular propio de alto impacto (`<= 8` palabras) que funcione autónomamente como gancho.
  4. **Slides 3..N-1:** Desarrollo secuencial (protocolo, prueba física, contraste) respetando `34px` laterales y `250px` inferiores limpios en **todas** las páginas.
  5. **Slide final:** Lockup oficial + cierre limpio remitiendo al caption (`"Escríbenos por DM"` sin dibujar botón).
  6. **Grid Preview 3×3:** Ejecutar `social-grid-preview.py` antes de aprobar para validar cómo encajan las portadas `3:4` en el perfil.
- **Motores:** `DesignCraft` (secuencia multipágina) + `canvas-design` / `PhotoCraft` + `social-grid-preview.py`.

## Arquetipo E — Video Vertical `9:16` (Reels / TikTok / Shorts `<= 59s`)
- **Modalidad E1 — Grabación Real / Mixta (`HyperFrames` + `FFmpeg`):**
  - Para clips grabados con teléfono (técnico certificado en campo, POV nocturno en bahía o patrulla) con subtítulos animados, transición/grano cinematográfico (`media-treatment`) o capas HTML/GSAP compiladas a MP4.
- **Modalidad E2 — Texto Cinético, Datos y Rutas (`Remotion`):**
  - Usando `remotion-shorts-skill` + `remotion-best-practices` para piezas `1080×1920` en React (`useCurrentFrame`, `interpolate`): cifras operativas, desgloses paso a paso o animación del trazado `Círculo → Línea → Cuadrado`.
- **Restricciones compartidas (Validador):** `durationSec <= 59`, caja segura `x = 96..888, y = 288..1248`, subtítulos máximo **2 líneas** × **3–5 palabras**, audio **`-14 LUFS`**.
