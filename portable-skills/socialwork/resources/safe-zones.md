# Safe Zones Meta / TikTok / Shorts 2026 (`4:5`, `3:4`, `9:16`)

## 1. Feed Estándar `4:5` (`1080 × 1350`)
- **Columna central segura:** `1012px` (`xMin = 34`, `xMax = 1046`), dejando `34px` de bleed fotográfico libre en cada lado.
- **Zona muerta inferior (`250px`):** `y = 1100..1350` libre de texto y logo.
- **Margen superior mínimo:** `yMin = 40`.

## 2. Grid de Perfil `3:4` (`1080 × 1440`)
- **Columna central segura:** `xMin = 34`, `xMax = 1046` (`1012px`), con `250px` inferiores libres (`yMax = 1190`).
- **Preview 3×3:** Usa `tools/social-grid-preview.py` antes de aprobar feed/carruseles.

## 3. Stories & Covers Estáticos `9:16` (`1080 × 1920`)
- **Banda de seguridad vertical absoluta:** `Y = 285` hasta `Y = 1248`.
- **Exclusión derecha crítica (`227 × 768`):** `x = 853..1080`, `y = 1152..1920` (evitar rail de botones).
- **Escalado Ads `1440 × 2560`:** Factor `1.3333`.

## 4. Video Vertical `9:16` (`1080 × 1920`)
- **Caja segura estricta (`video_9_16`):** `xMin = 96`, `xMax = 888`, `yMin = 288`, `yMax = 1248`.
- **Duración y Subtítulos:** `<= 59s`, subtítulos `<= 2` líneas (`3–5` palabras/línea), audio `-14 LUFS`.
