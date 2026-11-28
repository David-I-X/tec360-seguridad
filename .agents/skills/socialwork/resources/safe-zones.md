# Safe Zones Meta / TikTok / Shorts 2026 (`4:5`, `3:4`, `9:16` Estático y Video)

Todas las coordenadas están medidas en píxeles absolutos y verificadas automáticamente por `brand-workspace/tools/social-safe-zone-check.mjs`.

## 1. Feed Estándar `4:5` (`1080 × 1350`)
- **Columna central segura:** `1012px` de ancho (`xMin = 34`, `xMax = 1046`).
  - Los `34px` laterales (`0..34` y `1046..1080`) quedan libres de texto y logo para resistir el recorte del perfil cuadrícula `3:4` (`1080 × 1440`).
- **Zona muerta inferior (`250px`):** `y = 1100..1350`.
  - Prohibido colocar titulares, etiquetas mono o logotipo en los últimos `250px` (`y + height <= 1100`).
- **Margen superior mínimo:** `yMin = 40`.
- **Bleed fotográfico:** La fotografía oscura sí llega full-bleed `0..1080 × 0..1350`.

## 2. Grid de Perfil `3:4` (`1080 × 1440`)
- **Columna central segura:** `xMin = 34`, `xMax = 1046` (`1012px`).
- **Zona muerta inferior:** `250px` (`yMax = 1190`).
- **Previsualización obligatoria (`social-grid-preview.py`):** Antes de aprobar piezas de feed o carruseles, generar una cuadrícula `3×3` con celdas `3:4` para verificar coherencia visual y encuadre del perfil.

## 3. Stories & Portadas Estáticas `9:16` (`1080 × 1920`)
- **Banda de seguridad vertical:** `Y = 285` hasta `Y = 1248` (`x = 64..1016`).
  - **Zona muerta superior (`285px`, chrome Meta `269px`):** Cero texto ni logo.
  - **Zona muerta inferior (`672px`, `Y = 1248..1920`):** Cero texto ni logo.
- **Exclusión crítica — Rail derecho de acciones (`227 × 768`):** `x = 853..1080`, `y = 1152..1920`. Si un elemento baja a `Y = 1152..1248`, su borde derecho (`x + width`) no puede superar `x = 853`.
- **Escalado Meta Ads (`1440 × 2560`):** Multiplicar por `1.3333`.

## 4. Video Vertical `9:16` — Reels / TikTok / Shorts (`1080 × 1920`)
- **Caja segura bloqueada por código (`format: "video_9_16"` o `mediaType: "video"`):**
  - `xMin = 96` (`96px` libres a la izquierda).
  - `xMax = 888` (`192px` libres a la derecha para iconos de TikTok/Reels/Shorts).
  - `yMin = 288` (`288px` libres arriba).
  - `yMax = 1248` (`672px` libres abajo para caption y audio).
- **Tope temporal:** `durationSec <= 59`.
- **Subtítulos:** Máximo `2` líneas simultáneas y `3–5` palabras por línea dentro de esa misma caja (`x = 96..888`, `y = 288..1248`).
- **Audio:** `-14 LUFS`.
