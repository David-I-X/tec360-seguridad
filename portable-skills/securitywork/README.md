# 📦 Paquete Portable: `securitywork`

Este directorio contiene la habilidad **`securitywork`**, diseñada sobre la metodología oficial **`cloudflare/security-audit-skill`** para ejecutar auditorías de seguridad reproducibles, con validación adversarial aislada y fixes mínimos respaldados por TDD.

## 🛡️ Pilares del Flujo
1. **Libro de Cobertura Determinista (`coverage-ledger.json`):** evita saltarse rutas silenciosamente y soporta ejecuciones incrementales.
2. **Validación Adversarial por Refutación:** el agente verificador recibe únicamente el candidato y la fuente (cero historial de caza) para intentar descartarlo antes de confirmarlo.
3. **Contratos Validados por Esquema (`.cjs`):** `validate-coverage-ledger.cjs` y `validate-findings.cjs` garantizan salidas JSON estrictas (compatibles con POSIX y Windows).
4. **Remediación Mínima + TDD:** aplica el cambio más pequeño en el último punto de decisión confiable con prueba de regresión.

## 📂 Instalación en Otro Proyecto
1. Copia `.agents/skills/security-audit/` (desde `https://github.com/cloudflare/security-audit-skill` con el soporte `win32` en los validadores `.cjs` si trabajas en Windows) y `portable-skills/securitywork/SKILL.md` dentro de `.agents/skills/securitywork/`.
2. Copia o adapta la regla de activación en `.agents/rules/securitywork.md` y añade `.security-audit/` a `.gitignore`.
3. Actívalo en cualquier sesión indicando:
   > *"Audita el módulo de pagos y webhooks, ejecútalo con securitywork"*
