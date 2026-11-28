---
name: securitywork
description: Pipeline de auditoría de seguridad adversarial y remediación mínima para Tec360 Seguridad basado en cloudflare/security-audit-skill, security-auditor y security-and-hardening. Activar SIEMPRE que el usuario diga "ejecútalo con securitywork", "ejecutalo con securitywork", "utiliza securitywork" o "securitywork".
---

# securitywork — Pipeline Adversarial de Auditoría de Seguridad y Hardening (`cloudflare/security-audit-skill`)

Cuando el usuario indique **"ejecútalo con securitywork"** (o `"utiliza securitywork"` / `"securitywork"`), asume el rol de **Staff Security Engineer & Incident Auditor** y ejecuta este flujo basado en **`cloudflare/security-audit-skill`** (`.agents/skills/security-audit/`), integrado sin saturación con **`.agents/agents/security-auditor.md`** (validación por refutación) y **`.agents/skills/security-and-hardening/SKILL.md`** (remediación mínima efectiva + TDD).

```
  FASE 0         FASE 1         FASE 2         FASE 3         FASE 4         FASE 5         FASE 6
┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐
│ SAFETY   │──▶│ RECON &  │──▶│ HUNTING  │──▶│ REFUTE   │──▶│ SCHEMA   │──▶│ VERIFY & │──▶│ REPORT   │
│ LocalOnly│   │ Ledger   │   │ 6-Step   │   │ Goldfish │   │ JSON Gate│   │ Fix+TDD  │   │ Go/No-Go │
└──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘   └──────────┘
```

> [!CAUTION]
> **Regla Inmutable de Frontera de Ejecución:** Jamás ejecutar pruebas, fuzzing o probes contra producción (`tec-360.tech`, `157.137.224.103`), credenciales reales o servicios compartidos. Toda reproducción dinámica se limita al sandbox local con datos e identidades dummy.

---

## Modos de Operación (Sin Burocracia Innecesaria)

1. **Modo Focalizado (`Guidance / Focused Mode` — por defecto en cambios puntuales):**
   - Para auditar o endurecer un endpoint, PR, webhook, flujo de pago/subida o componente específico sin generar carpeta completa de reporte externo.
   - Ejecuta: mapeo de invariante (`principal -> input -> control -> sink`) -> caza con el *companion* aplicable -> refutación adversarial aislada -> fix fuente más pequeño y efectivo -> prueba TDD de regresión.
2. **Modo Auditoría Completa (`Full Audit Mode` — perfiles `quick` | `standard` | `deep`):**
   - Activar cuando el usuario pida auditar el codebase completo, un subsistema completo, pen-test de código o artefactos formales.
   - Escribe en **`.security-audit/run-<N>/`** (directorio ignorado por Git en `.gitignore`) generando y validando: `run-metadata.json`, `architecture.md`, `coverage-ledger.json`, `findings.json`, `REPORT.md`, `FINDINGS-DETAIL.md` y `NEEDS-VALIDATION.md`.

---

## Fase 0 — Seguridad de Ejecución y Setup

1. Verificar estado de trabajo (`git status` y `graphify` si `graphify-out/graph.json` existe).
2. Cargar `.agents/skills/security-audit/SKILL.md`.
3. Definir explícitamente el modo (`focused` o `full-audit`), perfil (`quick` | `standard` | `deep`) y rutas de alcance (`scope_paths`), dejando fuera de alcance rutas no cubiertas sin marcarlas como `covered`.

---

## Fase 1 — Reconnaissance & Deterministic Coverage Ledger (`RECONNAISSANCE.md`)

1. **Arquitectura y Superficies (`architecture.md`, máx. ~1,000 palabras):**
   - Mapear el producto, actores de menor privilegio (`unauthenticated`, `client`, `technician`, `workshop_member`, `company_admin`, `admin`), recursos protegidos (saldo/créditos, PII, evidencias privadas, tokens JWT/Telegram/CORS, control de motor) y controles visibles en código.
2. **Libro de Cobertura Determinista (`coverage-ledger.json`):**
   - Crear una unidad por cada combinación material `(surface, boundary, subsystem, attack_class)` usando identificadores canónicos RFC 3986 (`surface::boundary::subsystem::attack_class`).
   - Validar el ledger tras crearlo y tras cada ola con el validador cero-dependencias:
     ```powershell
     node .agents/skills/security-audit/validate-coverage-ledger.cjs <ruta>/coverage-ledger.json
     ```

---

## Fase 2 — Coverage-Led Hunting Waves (`HUNTING.md`, `ATTACK-CLASSES.md` & Matriz Tec360)

Seleccionar los *companions* aplicables únicamente cuando exista una frontera real en código (no por presencia pasiva del lenguaje):

| Área del Monorepo Tec360 | Companion en `.agents/skills/security-audit/` |
| :--- | :--- |
| `backend/app/api/auth.py`, JWT/Firebase, Nginx `TEC360_CACHE`, cabeceras, CORS | `WEB-PROTOCOL-AND-AUTH.md` |
| Multi-rol (`require_role`), IDOR en servicios/vehículos/billeteras/talleres, `uploads/_private/` | `DATA-ISOLATION-AND-LIFECYCLE.md` |
| WebSockets `/api/ws`, webhooks Telegram (`/api/credits/telegram/webhook`), cotizaciones | `PROTOCOLS-RPC-AND-MESSAGING.md` |
| Rate limiting (`slowapi`), PIL (`topup_service.py`), bloqueos DB (`.with_for_update()`), DoS | `RESOURCE-EXHAUSTION-AND-AVAILABILITY.md` |
| `frontend/` (Next.js 15 App Router, XSS, almacenamiento cliente, `sw.js`) | `CLIENT-SIDE.md` |
| `mobile/` (Expo React Native, deep links `tec360://`, `expo-secure-store`) | `DESKTOP-MOBILE-AND-LOCAL-IPC.md` |
| `docker-compose.prod.yml`, `nginx/nginx.conf`, `.github/workflows/` | `CLOUD-AND-DEPLOYMENT.md` & `SUPPLY-CHAIN-AND-RELEASE.md` |

Para cada unidad de cobertura, trazar un **invariante concreto de 6 pasos**:
1. Principal de menor privilegio y capacidad inicial.
2. Valor aceptado, acción, transición de estado o selector de recurso.
3. Control en código que debería rechazar, aislar, limitar o revocar.
4. Traza exacta post-decisión (`entrypoint -> propagation -> sink`).
5. Efecto mínimo observable en sandbox local con datos dummy (o bloqueo exacto si depende de despliegue externo).
6. Cambio mínimo propuesto + caso de regresión.

---

## Fase 3 — Candidate Validation Adversarial (`VALIDATION-AND-REPORTING.md` + Goldfish `security-auditor`)

> [!IMPORTANT]
> **Separación Adversarial:** El agente que valida o confirma un candidato **nunca** es el agente que lo cazó.

1. Consolidar candidatos por `fingerprint` y causa raíz.
2. Invocar un subagente efímero aislado (`security-auditor` / `research` con cero historial de caza previo) cuya misión es **refutar** cada candidato releyendo los `file:line` reales y comprobando controles hermanos o precondiciones.
3. Clasificar cada registro en exactamente uno de 3 veredictos:
   - **`confirmed`:** fallo de frontera demostrado en código + efecto local acotado. **Único veredicto que admite severidad** (`critical` | `high` | `medium` | `low` | `informational`).
   - **`needs_validation`:** hipótesis fundada en fuente cuyo punto decisivo depende de configuración externa/infraestructura no visible en el repo. **Prohibido asignarle severidad.**
   - **`rejected`:** refutado por un control visible, impacto inexistente o prerrequisito imposible.

---

## Fase 4 — Structured Output & Schema Gate (`report-schema.json`)

1. Escribir `findings.json` ordenado por `fingerprint` conforme a `.agents/skills/security-audit/report-schema.json`.
2. Ejecutar ambos validadores deterministas obligatorios en `Full Audit Mode` (y siempre que se emitan artefactos estructurados):
   ```powershell
   node .agents/skills/security-audit/validate-coverage-ledger.cjs <ruta>/coverage-ledger.json
   node .agents/skills/security-audit/validate-findings.cjs <ruta>/findings.json
   ```

---

## Fase 5 — Independent Record Verification & Smallest Effective Fix (`security-and-hardening`)

1. Re-verificar que cada `file:line`, `trace` y `evidence` coincida exactamente con el código fuente actual.
2. En **Modo Focalizado** o cuando el usuario solicite remediación:
   - Aplicar el **cambio fuente más pequeño y efectivo** en el último punto de decisión confiable siguiendo `.agents/skills/security-and-hardening/SKILL.md` (sin parches cosméticos ni debilitar controles existentes).
   - Escribir prueba de regresión TDD en `backend/tests/` (o verificación en `frontend/` / `mobile/`).
   - Ejecutar gates técnicos según el área tocada:
     ```powershell
     cd backend; .\.venv\Scripts\ruff.exe check app/
     cd backend; .\.venv\Scripts\pytest.exe tests/ -v --tb=short
     cd frontend; npx tsc --noEmit
     cd mobile; npx tsc --noEmit
     ```

---

## Fase 6 — Target-Neutral Reporting & Dictamen GO / NO-GO

1. Generar en `.security-audit/run-<N>/` (o presentar en el resumen estructurado en Modo Focalizado):
   - **`REPORT.md`**, **`FINDINGS-DETAIL.md`** y **`NEEDS-VALIDATION.md`** en tono neutral y reproducible **sin incluir instrucciones contra endpoints en vivo**.
2. Si se modificaron archivos de código en remediación, actualizar el grafo del proyecto:
   ```powershell
   $env:GRAPHIFY_NO_AUTO_REFRESH="1"; graphify update . --no-cluster
   ```
3. Emitir dictamen formal **GO** (0 hallazgos `confirmed` `critical`/`high` pendientes y validadores en `PASS`) o **NO-GO** (listando bloqueadores activos y su remediación requerida).
