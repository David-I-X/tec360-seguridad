# `socialwork` v3.0 — Portable Editorial Social Media Workflow

Skill portable en 4 capas para diseñar, validar geométricamente y auditar piezas de redes sociales (`4:5`, `3:4`, `9:16` Stories/Covers, Carruseles con preview `3×3` y Video `9:16` `<= 59s` con `HyperFrames` + `Remotion` + `FFmpeg`) eliminando estética genérica de landing page y relleno IA.

## Estructura del Paquete Portable
```text
socialwork/
├── README.md
├── SKILL.md
├── resources/
│   ├── archetypes.md
│   ├── negative-constraints.md
│   ├── safe-zones.md
│   ├── social-brand-rules.template.md
│   └── video-production.md
├── templates/
│   ├── brief-invertido.template.md
│   ├── delivery-pack.template.md
│   └── social-tokens.template.json
└── tools/
    ├── social-grid-preview.py
    ├── social-safe-zone-check.mjs
    └── social-safe-zone-check.test.mjs
```

## Instalación en Otro Proyecto / Área de Trabajo
1. Copia esta carpeta `socialwork/` dentro de `.agents/skills/socialwork/` en tu nuevo proyecto (o en tu directorio global de skills).
2. Copia `templates/social-tokens.template.json` como `social-tokens.json` y `resources/social-brand-rules.template.md` como `social-brand-rules.md` en tu workspace de marca completando colores, tipografías, ruta de logo oficial y `forbiddenTerms`.
3. *(Opcional recomendado)* Crea `.agents/product-marketing.md` para tu producto y verifica dependencias locales (`Node.js >= 20`, Python + `Pillow`, y `ffmpeg`/`ffprobe` para video `9:16`).
4. Ejecuta las pruebas del validador geométrico:
   ```bash
   node --test .agents/skills/socialwork/tools/social-safe-zone-check.test.mjs
   ```
5. Activa el flujo diciendo **`"ejecútalo con socialwork"`** o **`"socialwork"`**.
