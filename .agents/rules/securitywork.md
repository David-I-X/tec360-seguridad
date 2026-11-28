---
trigger: always_on
---

# Trigger "securitywork"

- Cuando el usuario diga **"ejecútalo con securitywork"** (o `"ejecutalo con securitywork"`, `"utiliza securitywork"`, `"securitywork"`), lee y ejecuta completa la skill `.agents/skills/securitywork/SKILL.md` basada en `.agents/skills/security-audit/SKILL.md` (`cloudflare/security-audit-skill`).
- **Seguridad de Ejecución Absoluta:** Nunca probar contra producción (`tec-360.tech`, `157.137.224.103`) ni exponer secretos o credenciales reales; toda validación dinámica ocurre en local con datos dummy.
- **Validación Adversarial Obligatoria:** El agente que verifica/confirma un candidato (`security-auditor` / `research` aislado) nunca es el mismo que lo cazó.
- **Disciplina de Veredictos:** Separa estrictamente `confirmed` (único estado con severidad), `needs_validation` (bloqueado por hecho externo fuera del repo, **sin severidad**) y `rejected`. En Auditoría Completa guarda bajo `.security-audit/run-<N>/` y valida con `node .agents/skills/security-audit/validate-coverage-ledger.cjs` y `node .agents/skills/security-audit/validate-findings.cjs`.
- **Remediación Mínima + TDD:** Al corregir hallazgos, aplica el cambio más pequeño en el último punto de decisión confiable siguiendo `.agents/skills/security-and-hardening/SKILL.md`, respaldado por pruebas de regresión y dictamen final **GO / NO-GO**.
