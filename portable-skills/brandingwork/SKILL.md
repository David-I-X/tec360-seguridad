---
name: brandingwork
description: Pipeline universal de diseño de producto y branding FigCraft-first con Copy Anti-Slop (theclaymethod/unslop), estándares GoogleChrome/modern-web-guidance y auditoría adversarial des-saturada Elephanfish (EGM). Diseña en FigCraft ANTES de tocar código, valida copy/código determinísticamente y audita con un único Goldfish especializado. Activar con "ejecútalo con brandingwork", "brandingwork" o "ejecutalo con brandingwork".
---

# 🎨 brandingwork — Pipeline Universal Optimizado (FigCraft + Unslop + Modern Web Guidance + EGM)

Cuando el usuario indique **"ejecútalo con brandingwork"** (o "brandingwork" / "ejecutalo con brandingwork"), asume el rol de **Design Systems Lead & Principal Product Designer** y ejecuta rigurosamente este pipeline de 6 fases bajo la **Tríada Anti-Slop** sin saturar subagentes redundantes:

1. **Pilar Visual (`DESIGN.md` + `FigCraft`):** Prohibido programar pantallas sin tener el board visual aprobado en FigCraft (`1440x900` / `390x844`).
2. **Pilar Copy (`theclaymethod/unslop` — preset `crisp-human`):** Redacción directa, factual y sin cliché IA (bilingüe EN/ES), validada determinísticamente con `banned_phrase_scan.py`, `structure_scan.py` y `validate_preservation.py`.
3. **Pilar Plataforma Web (`GoogleChrome/modern-web-guidance`):** Primitivas nativas web (`search` + `retrieve`) y escaneo `legacy-scan` para evitar patrones obsoletos.
4. **Auditoría Elephanfish Des-saturada (`google/elephant-goldfish-model`):** Un **único subagente Goldfish (`egm-brand-visual`)** evalúa visual y técnicamente sin sesgo las capturas reales, evitando el desperdicio de tokens en subagentes de prosa redundantes.

```
  FASE 0         FASE 1         FASE 2         FASE 3         FASE 4         FASE 5         FASE 6
┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐
│ SOURCES  │──▶│ STRATEGY │──▶│ IDEATION │──▶│ FIGCRAFT │──▶│ CODE UI  │──▶│ EGM FISH │──▶│ SHIP     │
│ Tokens   │   │ Web Guide│   │ Stitch   │   │ + Unslop │   │ +3 Gates │   │ 1 Auditor│   │ +MWG Disc│
└──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘
```

---

## Fase 0 — Fuentes de Verdad de Marca (Obligatorio)

Antes de proponer o generar cualquier activo:
1. **Lectura de Tokens y Guías:**
   - Buscar y leer `DESIGN.md` (raíz) y tokens estructurados (`brand-tokens.json`).
   - Cargar `.agents/skills/modern-web-guidance/SKILL.md` (`GoogleChrome/modern-web-guidance`) y `.agents/skills/unslop/SKILL.md` (`references/core-contract.md` + `presets/crisp-human.md`).
2. **Inspección del Logotipo Oficial (`ORVA` Modular):**
   - Arquitectura de Marca Madre **`ORVA`** (`CONTROL & ASISTENCIA VEHICULAR`, evolución de *Tec360 Seguridad*) con sub-marcas **`ORVA`**, **`ORVA Live`**, **`ORVA Campo`**, **`ORVA 24/7`**, **`ORVA Flotas`** y **`ORVA Pro`** aplicables a web, app móvil, vehículos, uniformes, talleres y presentaciones.
   - Localizar los lockups oficiales en `brand-workspace/deliverables/logo/` (`orva-v4-lockup-platinum.svg/.png`, `orva-v4-lockup-obsidian.svg/.png`) o respaldo en `brand-workspace/assets-in/`.
   - **Regla Inmutable:** Utilizar los archivos oficiales tal cual. Prohibido redibujar el logo con formas arbitrarias, usar neón/3D, desarmar el lockup oficial o añadir el subtítulo heredado `"TELEMETRÍA & SEGURIDAD"`.
3. **Tipografías del Sistema y Copy:**
   - Verificar carga de fuentes (Display/Títulos, Sans/Cuerpo, Mono/Telemetría) con fallbacks estables y disciplina de copy técnica.

---

## Fase 1 — Estrategia y Fundamentos Web Platform (`modern-web-guidance`)

1. **Fuente Única de Tokens:**
   - Usar `DESIGN.md` y `brand-tokens.json` directamente sin re-cargar guías secundarias si los tokens no cambian.
   - Validar contraste **WCAG 2.2 AA (`>= 4.5:1` texto normal / `>= 3.0:1` controles UI)**.
2. **Guías Base Web:**
   - Consultar las guías fundacionales en `modern-web-guidance`:
     ```sh
     npx -y modern-web-guidance@latest retrieve "color,dark-mode,typography,visually-stable-font-fallbacks,browser-ui-theming,accessibility"
     ```
     (o `node .agents/skills/modern-web-guidance/modern-web.mjs retrieve ...` en entorno offline).
   - Declarar `color-scheme`, fallbacks de fuente visualmente estables (`CLS = 0`) y propiedades estándar `scrollbar-color` / `scrollbar-width`.

---

## Fase 2 — Ideación y Exploración de UI (Opcional)

1. Sincronizar `DESIGN.md` con **Google Stitch MCP** para generar variantes conceptuales si la pantalla es nueva, sin bucle de reintentos innecesarios.

---

## Fase 3 — Diseño FigCraft-First + Copy Gate (OBLIGATORIO antes de Código)

> [!CAUTION]
> **Prohibido saltar esta fase:** Ningún archivo `.tsx`, `.jsx`, `.html` o `.css` se modifica sin tener primero el board visual aprobado en FigCraft.

1. **Redacción Anti-Slop (`unslop` `crisp-human`):**
   - Escribir todo el texto del board bajo `presets/crisp-human.md` (datos reales, cero clichés IA ni inflación promocional).
2. **Construcción de Boards:**
   - Construir en **FigCraft** las vistas Desktop (`1440 x 900 px`) y Móvil (`390 x 844 px`), exportar a `brand-workspace/deliverables/audit/` y guardar el archivo `.figcraft` como fuente de verdad.
3. **Mapeo Pre-Código con `modern-web-guidance`:**
   - Inventariar cada patrón interactivo del board aprobado y consultar:
     ```sh
     npx -y modern-web-guidance@latest search "<2-5 word English capability>"
     npx -y modern-web-guidance@latest retrieve "<id1,id2>"
     ```

---

## Fase 4 — Implementación en Código + 3 Gates Deterministas (`< 2s`)

Una vez aprobado el board en FigCraft:
1. **Traslado Fiel al Frontend con Primitivas Nativas Modernas:**
   - Priorizar primitivas nativas (`<dialog>`, `popover`, CSS Anchor Positioning, `@starting-style`, View Transitions, `:has()`, `content-visibility: auto`), optimización CWV (`fetchPriority="high"` en LCP sin `loading="lazy"`, dimensiones intrínsecas explícitas, animaciones en compositor `transform`/`opacity`, `scheduler.yield()`), seguridad IME (`!event.isComposing`), `useId()` y guardas SSR.
   - Emplear componentes centralizados de marca.
2. **Gate 1 — Web Platform (`legacy-scan`):**
   ```sh
   npx -y modern-web-guidance@latest legacy-scan src --json
   ```
3. **Gate 2 — Copy Anti-Slop (`unslop` bilingüe EN/ES):**
   ```sh
   python .agents/skills/unslop/scripts/banned_phrase_scan.py <archivos_modificados>
   python .agents/skills/unslop/scripts/validate_preservation.py <original> <transformado> --strict
   ```
   Exigir `0` violaciones `hard` y preservación intacta de cifras y scope.
4. **Gate 3 — Compilación y Linters:**
   ```sh
   npm run lint && npx tsc --noEmit
   ```

---

## Fase 5 — Auditoría Multimodal Cerrada con Elephanfish (Goldfish Único)

```
   AGENTE CONSTRUCTOR (Elefante)                  GOLDISH ÚNICO (egm-brand-visual)
┌─────────────────────────────────┐            ┌────────────────────────────────┐
│  • Construyó código, copy y UI  │            │  • Cero memoria de la charla   │
│  • Pasó Gates 1, 2 y 3 (< 2s)   │──Captura──▶│  • Solo reglas + img + gates   │
│  • Captura con Playwright       │            │  • Audita estética + Web + Slop│
└─────────────────────────────────┘            └────────────────────────────────┘
                 ▲                                              │
                 │                                      Drift Report (PASS/FAIL)
                 │                                              │
                 └──────────── Corregir si es FAIL ─────────────┘
```

### Protocolo Elephanfish:
1. **Captura Real Multimodal:** Tomar capturas reales desktop (`1440px`) y móvil (`390px`).
2. **Invocación de Goldfish Único (`egm-brand-visual`):** Invocar un único subagente efímero de solo lectura (sin `egm-style` redundante y dejando `egm-design` solo para rediseños sistémicos) pasándole únicamente el código intervenido, capturas, `.figcraft`, `DESIGN.md`, estándar de marca y salidas de `legacy-scan` + `banned_phrase_scan.py` (cero historial previo).
3. **Resolución y `egm-drift-report`:** Resolver todos los `🔴 Blocker` y `🟡 Major` hasta lograr `PASS` limpio y `"No drift detected."`.

---

## Fase 6 — Cierre, Divulgación y Trazabilidad

1. **Generación del Artefacto de Entrega (`brandingwork_entrega.md`):**
   - Comparativa Board FigCraft vs Browser, estado `PASS` de EGM, validación `unslop` (`0` violaciones en `banned_phrase_scan.py`), salida de `legacy-scan` + linters.
   - **Sección obligatoria `### Modern Web Guidance`** (tanto en el artefacto como en la respuesta final).
2. **Commits de Marca:** Commits atómicos con Conventional Commits.
