# Producción de Video Vertical `9:16` & Breakdown Local (`socialwork` v3.0)

Esta guía gobierna la **Capa 3 (Salida en Video `9:16` `1080×1920`)** combinando **HyperFrames** + **Remotion** + **FFmpeg / ArtCraft**, subordinados siempre a `resources/social-brand-rules.md` y `.agents/product-marketing.md`.

---

## 1. Árbol de Decisión: ¿Qué Motor Usar?

| Escenario | Motor Principal | Skills Involucradas | Por qué |
| :--- | :--- | :--- | :--- |
| **Clips reales / POV nocturno / UGC de taller o vía + subtítulos + gradación + GSAP** | **HyperFrames** | `hyperframes` + `ffmpeg` (+ `LightCraft`/`SoundCraft` opcional) | Edita metraje grabado con teléfono, aplica gradación/grano cinematográfico y compila bloques HTML/GSAP determinísticos a MP4. |
| **Texto cinético, datos operativos, changelogs o trazos `Círculo → Línea → Cuadrado`** | **Remotion** | `remotion-shorts-skill` + `remotion-best-practices` | Render local `1080×1920` cuadro a cuadro en React (`useCurrentFrame` / `interpolate`), con bloqueo duro de zonas seguras (`288/672/96/192`) y tope `<= 59s`. |
| **Upgrade rápido de portada estática `9:16` a loop animado ligero** | **ArtCraft Suite** | `EffectCraft` + `SoundCraft` + `FilmCraft` | Anima un pulso único de ruta o ticker mono sobre un máster `PhotoCraft` y normaliza audio a `-14 LUFS`. |

> **Regla crítica Remotion:** En composiciones Remotion, **prohibido** usar `transition:` de CSS o utilidades `animate-*` de Tailwind; toda animación debe calcularse determinísticamente desde `useCurrentFrame()` e `interpolate()`.

---

## 2. Contrato Obligatorio de Video `9:16` (`1080 × 1920`)

- **Duración máxima:** `<= 59 segundos` (ideal `18–38s` para retención).
- **Safe Zone estricta bloqueada por código:**
  - Superior libre: `288px` (`yMin = 288`).
  - Inferior libre: `672px` (`yMax = 1248`).
  - Lateral izquierdo libre: `96px` (`xMin = 96`).
  - Lateral derecho libre: `192px` (`xMax = 888`) — evita colisión total con rail de Like / Comentarios / Compartir.
- **Subtítulos nativos en pantalla:**
  - Máximo **2 líneas** simultáneas en pantalla.
  - **3 a 5 palabras por línea** (alto contraste blanco `#FFFFFF` sobre scrim oscuro o chasis `#0B0B0D`).
  - Ubicación siempre dentro de `x = 96..888` e `y = 288..1248`.
- **Audio:** Normalización integrada a **`-14 LUFS`** (estándar móvil sin saturación).
- **Pre-validación obligatoria:** Ejecutar `node brand-workspace/tools/social-safe-zone-check.mjs <manifest.json>` con `"format": "video_9_16"`, `"durationSec"` y `"subtitles"`.

---

## 3. Video Breakdown Seguro (Sin Cookies ni Scraping)

Para analizar estructura, cortes, ritmo y ganchos de un Reel o video de referencia:
- **Permitido:** Trabajar **exclusivamente** sobre archivos `.mp4` / `.mov` locales proporcionados por el usuario o descargados explícitamente por el usuario usando `ffprobe` + `ffmpeg`.
- **PROHIBIDO:** Extraer o reutilizar cookies/sesiones privadas de navegador hacia Instagram/TikTok o automatizar scraping autenticado.

---

## 4. Recetas Canónicas de `FFmpeg` (Local)

> **Nota en Windows:** `FFmpeg 9.1` quedó instalado vía `winget` (`Gyan.FFmpeg`). Si una terminal abierta aún no refresca `PATH`, invoca `ffmpeg` desde su ruta en `%LOCALAPPDATA%\Microsoft\WinGet\Packages\Gyan.FFmpeg*\ffmpeg-*-full_build\bin\ffmpeg.exe` o abre una nueva sesión.

### Receta A — Inspección de duración, FPS y resolución (`ffprobe`)
```powershell
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,duration -of json <referencia.mp4>
```

### Receta B — Extracción de keyframes cada 1s para Breakdown visual
```powershell
ffmpeg -i <referencia.mp4> -vf "fps=1,scale=540:-1" brand-workspace/deliverables/social/breakdown/frame_%03d.png
```

### Receta C — Conversión de metraje vertical/móvil crudo a `1080×1920` (`9:16`) con corte <= 59s
```powershell
ffmpeg -i <clip_crudo.mp4> -t 58 -vf "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1" -c:v libx264 -pix_fmt yuv420p -r 30 -c:a aac -b:a 192k <clip_9x16.mp4>
```

### Receta D — Normalización de audio a `-14 LUFS`
```powershell
ffmpeg -i <clip_9x16.mp4> -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:v copy <clip_final_14lufs.mp4>
```
