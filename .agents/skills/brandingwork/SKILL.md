---
name: brandingwork
description: Pipeline completo de branding de Tec360 Seguridad v4.0 optimizado y sin saturación: FigCraft-first + Copy Anti-Slop (theclaymethod/unslop) + Plataforma Web Moderna (GoogleChrome/modern-web-guidance) + Auditoría Goldfish única (egm-brand-visual). Activar SIEMPRE que el usuario diga "ejecútalo con brandingwork", "ejecutalo con brandingwork", "brandingwork" o pida iterar el branding/UI con este pipeline.
---

# brandingwork — Pipeline Optimizado FigCraft-First, Unslop, Modern Web Guidance & Elephanfish (EGM)

> [!NOTE]
> **Enrutamiento Social Media:** Para publicaciones de redes sociales (`4:5`, `3:4`, `9:16`, portadas de Reel, stories o carruseles), **NO uses `brandingwork`**. Redirige y ejecuta `.agents/skills/socialwork/SKILL.md` para evitar contaminar los artes sociales con gramática de landing page (grillas, tarjetas o botones CTA).

Cuando el usuario diga **"ejecútalo con brandingwork"**, ejecuta TODAS las fases en este orden bajo la **Tríada Anti-Slop** (Visual + Copy + Código Web), sin invocar subagentes redundantes. Si una herramienta MCP no está disponible, documéntalo en el artefacto final y continúa.

## Tríada Anti-Slop de `brandingwork`
1. **Visual (`DESIGN.md` v4.0 + `FigCraft`):** diseño previo aprobado en FigCraft, 6 colores exactos, geometría suiza `0px`/`2px`, cero auroras/glassmorphism ni estética SaaS IA.
2. **Copy (`theclaymethod/unslop` — preset `crisp-human`):** prosa directa, técnica y verificable en español/inglés; validación determinista con `banned_phrase_scan.py`, `structure_scan.py` y `validate_preservation.py`.
3. **Código Web (`GoogleChrome/modern-web-guidance`):** consulta `search` + `retrieve` de primitivas nativas antes de codificar y validación con `legacy-scan`.

## Fase 0 — Fuentes de verdad (obligatorio)
1. Leer `DESIGN.md` (raíz) y `brand-workspace/deliverables/brand-tokens.json`.
2. Logo oficial:
   - Arquitectura de Marca Madre **`ORVA`** (`CONTROL & ASISTENCIA VEHICULAR`, evolución de *Tec360 Seguridad*): lockups monocromáticos planos `orva-v4-lockup-platinum.svg/.png` y `orva-v4-lockup-obsidian.svg/.png` (y respaldo de transición `tec360-v4-*` + `brand-workspace/assets-in/logo/tec360-logo-oficial.png`) combinados con el isotipo Orbital Radar `278°`.
   - Sub-marcas modulares obligatorias según ámbito (Web, App, Vehículos, Uniformes, Talleres, Presentaciones): **`ORVA`** (marca madre), **`ORVA Live`** (GPS Traccar 10s), **`ORVA Campo`** (instalaciones OEM y mecánica en sitio), **`ORVA 24/7`** (reacción y corte `0 km/h`), **`ORVA Flotas`** (B2B y carga pesada), **`ORVA Pro`** (técnicos certificados, talleres y billetera directa).
   - Usarlos **exactamente** como archivo (no redibujar el isotipo en SVG arbitrario ni aislar el radar fuera de norma). **Nunca** el subtítulo "TELEMETRÍA & SEGURIDAD" encima/debajo de las letras.
3. Tipografía: `Archivo` (display/títulos), `Geist` (cuerpo), `Geist Mono` (telemetría), cargadas con `next/font/google` (self-hosted). Prohibido `font-['Archivo']` sin fallback; usar utilidades `font-display`, `font-sans`, `font-mono`.
4. Restricciones de copy: cero menciones a SENA (solo "técnicos certificados"); 3 líneas de servicio: Instalaciones (`#5A29E4`), Mecánica (`#E9A100`), Recuperación 24/7 (`#D91E36`).
5. Cargar `.agents/skills/modern-web-guidance/SKILL.md` (`GoogleChrome/modern-web-guidance`) y `.agents/skills/unslop/SKILL.md` (`references/core-contract.md` + `presets/crisp-human.md`) para cualquier tarea en `frontend/`.

## Fase 1 — Estrategia, tokens y fundamentos Web Platform (`modern-web-guidance`)
- Usar `DESIGN.md` y `brand-workspace/deliverables/brand-tokens.json` como **fuente única** sin recargar `brand-style-agent` ni `brand-guidelines` salvo que se modifiquen tokens de marca.
- Consultar las guías fundacionales de plataforma web en `modern-web-guidance` antes de definir CSS o tokens:
  ```powershell
  node .agents/skills/modern-web-guidance/modern-web.mjs retrieve "color,dark-mode,typography,visually-stable-font-fallbacks,browser-ui-theming,accessibility"
  ```
  (o `npx.cmd --offline modern-web-guidance@latest retrieve ...`).
- Alinear los tokens CSS con primitivas web modernas: `color-scheme: dark` (y alternancia `light` en bloques editoriales Platino), `scrollbar-color` / `scrollbar-width` estándar, fallbacks tipográficos visualmente estables (`CLS = 0`), escalado fluido (`clamp()`) y contraste WCAG 2.2 AA/AAA.

## Fase 2 — Ideación (Stitch, opcional)
- Si se requieren nuevas pantallas, sincronizar `DESIGN.md` con `StitchMCP` y generar variantes. Tolerar latencia, no reintentar.

## Fase 3 — Diseño FigCraft-first + Copy Gate (OBLIGATORIO antes de código)
1. `figcraft` → `list_commands` para descubrir comandos.
2. Copiar activos necesarios a `brand-workspace/assets-in/` (confinamiento de lectura).
3. Redactar el copy y micro-copy del board bajo `presets/crisp-human.md` y `references/packs/pack-es-tec360-ui.md` de `unslop` (verbos concretos, cifras reales, cero aperturas cliché ni paralelismos negativos).
4. Construir en FigCraft un board por pantalla afectada (desktop 1440 y móvil 390) con el logo oficial, tokens v4.0 y tipografías.
5. `screenshot`/`export` a `brand-workspace/deliverables/audit/` y revisar con `read_file` (contraste WCAG AA, alineación, sin colisiones, logo correcto).
6. Guardar `.figcraft` en `brand-workspace/deliverables/ui/` como fuente de verdad.
7. **Mapeo de Primitivas Web Modernas Pre-Código:** Inventariar los componentes interactivos y efectos del board aprobado (diálogos/modales, popovers, tooltips, tabs, drawers, tablas responsivas, formularios, animaciones de entrada/salida o scroll) y ejecutar búsquedas focalizadas de 2 a 5 palabras en inglés en `modern-web-guidance`:
   ```powershell
   node .agents/skills/modern-web-guidance/modern-web.mjs search "<verb + UI/platform object>"
   node .agents/skills/modern-web-guidance/modern-web.mjs retrieve "<id1,id2>"
   ```

## Fase 4 — Implementación de código + 3 Gates Deterministas en `< 2s` (solo tras aprobar el board)
1. **Mandato `modern-web-guidance` First:** Prohibido escribir soluciones ad-hoc o patrones legacy de JS/CSS sin haber ejecutado `search` + `retrieve` en `modern-web-guidance` para cada patrón UI, layout CSS o lógica client-side.
2. **Traslado fiel a Next.js 15 / React 19 + Tailwind CSS (y Expo `mobile/` si aplica):**
   - Priorizar primitivas nativas (`<dialog>`, `popover`, CSS Anchor Positioning, `@starting-style`, View Transitions, `:has()`, `content-visibility: auto`, `fetchPriority="high"` en imagen LCP sin `loading="lazy"`, dimensiones intrínsecas explícitas para `CLS = 0`, animaciones en compositor `transform`/`opacity`, `scheduler.yield()` para `INP <= 200ms`, y validación IME-safe `!event.isComposing` en formularios/chat).
   - Adaptar a React/Next.js siguiendo `modern-web-guidance`: casteo seguro de atributos HTML nuevos en TypeScript (`{...({ popover: 'hint' } as any)}`), guardas SSR para `window`/`HTMLElement`, `useId()` para IDs e `anchor-name`s por instancia, e invocación de `showModal()`/`moveBefore()` mediante `ref`.
   - Componente único de marca: `frontend/src/components/brand/tec360-logo.tsx`.
3. **Gate 1 — Web Platform (`legacy-scan`):**
   ```powershell
   node .agents/skills/modern-web-guidance/modern-web.mjs legacy-scan frontend/src --json
   ```
   Evaluar cada hallazgo contra `keepWhen` / `dropWhen` y modernizar los patrones legacy en los componentes intervenidos.
4. **Gate 2 — Copy Anti-Slop (`theclaymethod/unslop` bilingüe EN/ES):**
   ```powershell
   python .agents/skills/unslop/scripts/banned_phrase_scan.py <archivos_modificados>
   python .agents/skills/unslop/scripts/validate_preservation.py <original> <transformado> --strict
   ```
   (`validate_preservation.py --strict` es obligatorio al reescribir copy existente con precios, coordenadas, porcentajes o límites). Exige `0` violaciones `hard`.
5. **Gate 3 — Tipos y Linter (`frontend/`):**
   - Ejecutar `npx tsc --noEmit` y `npm run lint` dentro de `frontend/`.

## Fase 5 — Auditoría Multimodal Cerrada con Elephant-Goldfish Model (EGM Des-saturada)
Para erradicar el sesgo de confirmación del agente constructor (el Elefante) sin saturar tokens en revisiones redundantes, la auditoría visual se ejecuta mediante **`google/elephant-goldfish-model`**:

1. **Captura Real Multimodal:**
   - Generar capturas Playwright desktop (`1440x900`) y móvil (`390x844`) de cada vista modificada hacia `brand-workspace/deliverables/audit/`.
2. **Orquestación con `egm-review-loop` (Goldfish Único Especializado):**
   - Invocar mediante `invoke_subagent` **únicamente a `egm-brand-visual`** (`agents/brand_visual_critic.md`) como auditor principal de UI y marca (el prose slop ya quedó cubierto de forma determinista en Gate 2 sin necesidad de `egm-style`; reservar `egm-design` solo como opcional ante rediseños completos de arquitectura).
   - **Aislamiento Estricto de Contexto:** El Goldfish recibe **únicamente**:
     * `TargetFile`: Componentes y vistas modificadas.
     * `Standards`: `.agents/plugins/egm/resources/document_standards/tec360-brand-standard.md`.
     * `GoldfishContext`: `[DESIGN.md, brand-workspace/deliverables/brand-tokens.json, capturas Playwright y FigCraft, IDs de guías aplicadas de modern-web-guidance, salida de legacy-scan y resultado de banned_phrase_scan.py]`.
     * **Cero historial de chat previo** (evaluación fría e incorruptible sobre estética, WCAG, copy `unslop` y Regla 5 de plataforma web moderna).
3. **Resolución en Contexto Elefante con `egm-resolve`:**
   - El Elefante recopila los hallazgos en `goldfish_review_report.md` (`PROPOSE FIX | CONTEST | ESCALATE | DECLINE`) y corrige todos los `🔴 Blocker` y `🟡 Major` hasta lograr una **ronda limpia**.
4. **Verificación de Consistencia con `egm-drift-report`:**
   - Ejecutar `egm-drift-report` contrastando `DESIGN.md` y `.figcraft` contra `frontend/` y `mobile/`, certificando `"No drift detected."`.

## Fase 6 — Cierre, Divulgación y Trazabilidad
- `$env:GRAPHIFY_NO_AUTO_REFRESH="1"; graphify update . --no-cluster`
- Generar artefacto `brandingwork_iteracion_N.md` documentando:
  * Board FigCraft vs implementación real.
  * Reportes `goldfish_review_report.md` y `egm-drift-report`.
  * Resultado determinista de `unslop` (`0` violaciones en `banned_phrase_scan.py` y estado de `validate_preservation.py`).
  * Archivos tocados y gates (`legacy-scan`, `npx tsc --noEmit`, `npm run lint`).
  * **Sección obligatoria `### Modern Web Guidance`** (tanto en el artefacto como en la respuesta final de entrega, siguiendo el Step 4 de `.agents/skills/modern-web-guidance/SKILL.md`).
