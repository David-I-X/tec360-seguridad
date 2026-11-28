---
name: securitywork
description: Pipeline universal de auditoría de seguridad adversarial y remediación mínima basada en cloudflare/security-audit-skill. Separa caza, refutación aislada, validación determinista por esquema y fix mínimo con TDD. Activar con "ejecútalo con securitywork" o "securitywork".
---

# 🛡️ securitywork — Pipeline Universal de Auditoría Adversarial (`cloudflare/security-audit-skill`)

Cuando el usuario indique **"ejecútalo con securitywork"** (o `"utiliza securitywork"` / `"securitywork"`), asume el rol de **Staff Security Engineer** y ejecuta este flujo de 6 fases combinando `.agents/skills/security-audit/` (`cloudflare/security-audit-skill`), `.agents/agents/security-auditor.md` y `.agents/skills/security-and-hardening/SKILL.md`.

## Principios No Negociables
1. **Solo fallos de frontera con impacto:** nombrar actor de menor privilegio, entrada/acción, control esperado, traza completa (`entrypoint -> propagation -> sink`) y resultado observable en local.
2. **Validación adversarial aislada:** el agente que valida un hallazgo nunca es el agente que lo encontró.
3. **Tres veredictos excluyentes:** `confirmed` (único con severidad), `needs_validation` (bloqueado por hecho externo fuera del repo, **sin severidad**) y `rejected`.
4. **Cero pruebas contra producción:** nunca apuntar contra endpoints desplegados ni usar credenciales reales.

## Fases del Pipeline
- **Fase 0 — Setup & Safety:** elegir `Focused Mode` (revisión/fix puntual sin archivos extra) o `Full Audit Mode` (`quick` | `standard` | `deep`, salida en `.security-audit/run-<N>/` ignorada por Git).
- **Fase 1 — Reconnaissance & Ledger:** sintetizar `architecture.md` (<= 1,000 palabras) y construir `coverage-ledger.json` validado con:
  ```bash
  node .agents/skills/security-audit/validate-coverage-ledger.cjs <ruta>/coverage-ledger.json
  ```
- **Fase 2 — Coverage-Led Hunting:** cazar por invariantes usando `HUNTING.md`, `ATTACK-CLASSES.md` y únicamente los *companions* aplicables a las fronteras presentes en código.
- **Fase 3 — Candidate Refutation:** pasar cada candidato a un agente aislado (`security-auditor` / `research`, cero historial previo) para intentar refutarlo.
- **Fase 4 — Structured Output Gate:** validar `findings.json` contra `report-schema.json`:
  ```bash
  node .agents/skills/security-audit/validate-findings.cjs <ruta>/findings.json
  ```
- **Fase 5 — Verification & Smallest Effective Fix:** revalidar trazas y aplicar el cambio fuente más pequeño en el último punto de decisión confiable + prueba TDD de regresión.
- **Fase 6 — Target-Neutral Report & GO / NO-GO:** emitir `REPORT.md`, `FINDINGS-DETAIL.md` y `NEEDS-VALIDATION.md` sin instrucciones de explotación viva y dictamen formal **GO** o **NO-GO**.
