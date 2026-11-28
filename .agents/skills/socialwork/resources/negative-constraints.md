# Negative Constraints — `socialwork` v3.0 (Prohibiciones Duras)

Estas reglas bloquean automáticamente cualquier pieza estática, carrusel o video `9:16` antes de exportarlo. Si una pieza viola cualquiera de estos puntos, **es Blocker (Rechazo inmediato)**.

---

## 1. Prohibiciones de Arquitectura Visual (Anti-Landing-Page)
- **CERO botones CTA dibujados:** Prohibido dibujar cápsulas, rectángulos o pills con texto tipo `"Ver más"`, `"Leer más"`, `"Haz clic aquí"`, `"Solicitar ahora"`, `"Cotizar ahora"`. La acción vive en el caption, sticker nativo o botón real de Meta.
- **CERO grillas de características (`2x2`, `1x3`, `3+` tarjetas):** Un post comunica **1 sola idea / fricción / dato** (incluyendo cada slide individual de un carrusel).
- **CERO tarjetas SaaS apiladas:** Prohibido usar `card-tactical` con bordes iluminados, glassmorphism multi-capa o drop-shadows pesados sobre el lienzo social.
- **CERO mockups completos de teléfono o navegador:** Prohibido encuadrar un iPhone o ventana web completa flotando en un fondo oscuro. Para mostrar software ORVA / Tec360, usa **Macro Zoom >= 300%** (`Arquetipo C: Macro UI`) recortado limpio a un solo estado o mapa.
- **CERO barras superiores fijas (Top Navbar):** Prohibido colocar una franja superior ocupando el ancho del canvas con logo a la izquierda y tag a la derecha imitando un header HTML.
- **CERO barras de progreso falsas:** No dibujar timelines fake de reproductor ni controles falsos de YouTube/Reels sobre covers o posts estáticos.

## 2. Prohibiciones Tipográficas, Copy y Video
- **CERO párrafos (`<p>`) en el lienzo:** Máximo **10 palabras renderizadas totales** en piezas estáticas (`3–8` ideal). En **carruseles `4:5`**, máximo **8 palabras en el titular de cada slide** y máximo **1 punto por slide**.
- **CERO vocabulario web en prompts:** Al instruir `Stitch`, `canvas-design` o `ArtCraft`, nunca pidas `"UI section"`, `"hero card"`, `"landing banner"`, `"dashboard widget grid"`, `"badge pill row"`. Usa `resources/prompt-dictionary.md`.
- **CERO relleno IA (*slop*):** Todo copy en español o inglés debe pasar `.agents/skills/unslop/scripts/banned_phrase_scan.py` con `0` violaciones `hard` (prohibido `"En el mundo actual..."`, `"No es solo X, es Y"`, `"solución integral"`, `"de vanguardia"`, `"sin precedentes"`).
- **Hook obligatorio antes del corte Meta:** En el caption, la **primera oración debe medir <= 120 caracteres** (el truncado ocurre ~125 chars).
- **Límites estrictos de Video `9:16` (Reels / TikTok / Shorts):**
  - **CERO videos > 59 segundos** (`durationSec <= 59`).
  - **Subtítulos:** Prohibido mostrar `> 2` líneas simultáneas o `> 5` palabras por línea.
  - **Video Breakdown:** Prohibido usar cookies o credenciales privadas de Instagram/TikTok; analizar únicamente archivos `.mp4` locales vía `ffprobe`/`ffmpeg`.

## 3. Prohibiciones de Identidad & Marca ORVA / Tec360
- **Logo intacto (Capa 0):** Usa los lockups monocromáticos planos `brand-workspace/deliverables/logo/orva-v4-lockup-platinum.png` (o `orva-v4-lockup-obsidian.png` sobre fondo claro), o en campañas de transición `brand-workspace/deliverables/logo/tec360-v4-lockup-platinum.png` / `tec360-v4-lockup-obsidian.png` dentro de la zona segura.
  - **PROHIBIDO** usar el badge squircle con gradiente v3 (`tec360-logo-oficial.png`) o colores neón legado (`#00f0ff`, `#8b5cf6`, `#7C3AED`, `#f59e0b`).
  - **PROHIBIDO** incluir el subtítulo legado `"TELEMETRÍA & SEGURIDAD"` / `"TELEMETRIA & SEGURIDAD"`.
  - **PROHIBIDO** redibujar el isotipo Orbital Radar en SVG desde cero o usar el isotipo suelto sin nombre.
- **CERO menciones al SENA:** Nunca escribir `"SENA"`, `"certificados SENA"` ni derivados. Usar exclusivamente **`"técnicos certificados"`**.
- **Un solo acento y una sola sub-marca por pieza:** No mezcles Violeta `ORVA Live / Flotas` (`#5A29E4`) + Rojo `ORVA 24/7` (`#D91E36`) + Ámbar `ORVA Campo / Pro` (`#E9A100`) en una misma pieza comercial.

## 4. Prohibiciones de Zonas Muertas Meta 2026
- **Feed `4:5` (`1080×1350`):** Ningún texto ni logo en los `34px` laterales (`x < 34` o `x + width > 1046`) ni en los `250px` inferiores (`y + height > 1100`).
- **Grid `3:4` (`1080×1440`):** Ningún texto ni logo en los `34px` laterales ni en los `250px` inferiores (`y + height > 1190`).
- **Stories & Covers `9:16` (`1080×1920`):**
  - Ningún texto ni logo arriba de `Y = 285`, debajo de `Y = 1248`, ni dentro del rail derecho `x = 853..1080, y = 1152..1920`.
- **Video Vertical `9:16` (`1080×1920`):**
  - Zona segura bloqueada aún más estricta (compatibilidad TikTok + Reels + Shorts): `top = 288px` (`y >= 288`), `bottom = 672px` (`y + height <= 1248`), `left = 96px` (`x >= 96`), `right = 192px` (`x + width <= 888`).
