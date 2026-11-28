# Brief Invertido — `socialwork` v3.0 (Capa 1)

> Completa esto ANTES de abrir `canvas-design`, `HyperFrames`, `Remotion`, `Stitch` o `ArtCraft`. Lee primero `.agents/product-marketing.md` y `resources/social-brand-rules.md`. No inventes cifras ni menciones `SENA` o `TELEMETRÍA & SEGURIDAD`.

- **Pieza / Campaña:** `<Nombre corto>`
- **Formato único:** `4:5 (1080x1350)` | `3:4 (1080x1440)` | `9:16 Estático (1080x1920)` | `Carrusel 4:5 (N slides)` | `Video 9:16 (1080x1920, <= 59s)`
- **Sub-marca ORVA y acento único:** `ORVA (#5A29E4)` | `ORVA Live (#5A29E4)` | `ORVA Campo (#E9A100)` | `ORVA 24/7 (#D91E36)` | `ORVA Flotas (#5A29E4)` | `ORVA Pro (#E9A100)`
- **Arquetipo elegido:** `A: Route Map` | `B: Split-Screen` | `C: Macro UI (FIG)` | `D: Carrusel 4:5 & POV` | `E: Video 9:16 (HyperFrames / Remotion)`

## 1. Contexto Físico y Humano (Invertido)
1. **Lugar físico exacto:** *(ej. variante norte km 14, bahía nocturna de taller, parqueadero)*
2. **Hora / Iluminación real:** *(ej. 02:15 AM, asfalto húmedo, luz de sodio / baliza)*
3. **Fricción humana real:** *(ej. flota detenida con carga expuesta sin técnico cercano)*
4. **Activo visual real o esquema JSON nocturno:** *(foto en `brand-workspace/assets-in/` o JSON de `prompt-dictionary.md`)*

## 2. Presupuesto de Copy (`unslop` preset `crisp-human`)
- **Titular en lienzo (`Archivo`, máx. `8` palabras):** `<...>` *(conteo: X palabras)*
- **Etiqueta Telemetría (`Geist Mono`, opcional, máx. `3` palabras):** `<...>` *(conteo: Y palabras)*
- **Total palabras en lienzo:** `<X + Y <= 10>`
- **Si es Carrusel `4:5`:**
  - *Slide 1 (Portada):* `<titular <= 8 palabras>`
  - *Slide 2 (Segunda Portada):* `<titular autónomo <= 8 palabras>`
  - *Slides 3..N (1 punto/slide):* `<punto por slide>`
- **Si es Video `9:16` (`<= 59s`):**
  - *Duración planificada:* `<N seg <= 59>`
  - *Motor:* `HyperFrames` *(clips reales / HTML-GSAP)* | `Remotion` *(texto cinético / datos React)* | `ArtCraft`
  - *Subtítulos por escena (`<= 2` líneas × `3–5` palabras):* `<guion>`

## 3. Caption & Hook Pre-Fold (`<= 120 chars` primera oración)
- **Primera oración (`<= 120 chars`):** `<...>` *(longitud: N chars)*
- **Cuerpo + CTA conversacional en texto plano:** `<...>`

## 4. Plan de Repurposing & Herramientas
- **Derivaciones planeadas (`social`):** *(ej. 1 carrusel 4:5 + 3 guiones 9:16 a partir de esta idea pilar)*
- **Ejecución técnica:** `<canvas-design / ArtCraft / HyperFrames / Remotion + FFmpeg -14 LUFS + social-grid-preview.py>`
