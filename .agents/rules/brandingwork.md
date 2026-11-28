---
trigger: always_on
---

# Trigger "brandingwork"

- Cuando el usuario diga **"ejecútalo con brandingwork"** (o "ejecutalo con brandingwork" / "brandingwork"), lee y ejecuta completa la skill `.agents/skills/brandingwork/SKILL.md`.
- En ese pipeline, **diseña y audita primero en FigCraft** y solo después escribe código.
- Arquitectura de Marca **`ORVA`** (`orva-v4-lockup-platinum`, `orva-v4-lockup-obsidian`) y módulos **`ORVA` · `ORVA Live` · `ORVA Campo` · `ORVA 24/7` · `ORVA Flotas` · `ORVA Pro`** aplicables a web, app móvil, vehículos, uniformes, talleres y presentaciones.
- Logo oficial y compatibilidad: usar los activos oficiales `orva-v4-lockup-*` / `tec360-v4-*` / `brand-workspace/assets-in/logo/tec360-logo-oficial.png` tal cual. No redibujar ni usar el isotipo suelto sin wordmark; nunca el subtítulo "TELEMETRÍA & SEGURIDAD" pegado a las letras.
- **Copy Anti-Slop Obligatorio (`theclaymethod/unslop`):** Redacta copy en español/inglés bajo `presets/crisp-human.md` y `references/packs/pack-es-tec360-ui.md`, y valida en Fase 4 con `python .agents/skills/unslop/scripts/banned_phrase_scan.py` (`0` violaciones) + `validate_preservation.py --strict` en reescrituras.
- **Modern Web Guidance Obligatorio (`GoogleChrome/modern-web-guidance`):** En las Fases 1, 3, 4, 5 y 6 de `brandingwork`, ejecuta `search` + `retrieve` sobre `.agents/skills/modern-web-guidance/modern-web.mjs` (o `npx.cmd --offline modern-web-guidance@latest`) antes de escribir HTML, CSS o TSX en `frontend/`, valida con `legacy-scan` en Fase 4, incluye su cumplimiento (Regla 5) en la auditoría Goldfish de Fase 5 y cierra entregables con la sección `### Modern Web Guidance`.
- **Auditoría Elephanfish Des-saturada (EGM):** La Fase 5 ejecuta `egm-review-loop` invocando **únicamente a `egm-brand-visual`** con `tec360-brand-standard.md` (reservando `egm-design` solo para rediseños completos de arquitectura y omitiendo `egm-style` al estar cubierto determinísticamente por `unslop`) y certifica fidelidad con `egm-drift-report`.
