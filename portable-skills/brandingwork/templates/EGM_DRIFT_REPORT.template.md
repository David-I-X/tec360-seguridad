# 🐟 Elephanfish Visual Audit & Drift Report

- **Fecha:** YYYY-MM-DD
- **Vista / Componente Auditado:** [e.g. Landing Page Hero / Dashboard de Usuario]
- **Auditor:** Subagente Goldfish (Stateless / Cero sesgo de contexto)
- **Veredicto Final:** [PASS | FAIL]

---

## 1. Matriz de Auditoría Adversarial

| Dimensión | Criterio de Aceptación | Estado | Observación / Ubicación |
| :--- | :--- | :--- | :--- |
| **Logo Oficial** | Archivo intacto, proporciones originales, sin distorsión | [OK / FALLA] | |
| **Contraste WCAG AA** | Mínimo 4.5:1 en textos sobre el fondo | [OK / FALLA] | |
| **Fidelidad FigCraft** | Elementos y layout corresponden al board aprobado | [OK / FALLA] | |
| **Tipografía** | Familias declaradas y jerarquía de tamaños respetada | [OK / FALLA] | |
| **Responsive (390px)** | Sin desbordamientos horizontales ni colisiones de texto | [OK / FALLA] | |
| **Copy Anti-Slop (`unslop`)** | Preset `crisp-human`, `0` violaciones en `banned_phrase_scan.py` y datos preservados | [OK / FALLA] | |
| **Modern Web Platform (`modern-web-guidance`)** | Primitivas nativas, cero patrones legacy en `legacy-scan`, CWV `CLS/LCP/INP` | [OK / FALLA] | |

---

## 2. Hallazgos Críticos y Correcciones Requeridas (si es FAIL)

1. **[🔴 Blocker]:** [Descripción exacta del error visual y elemento afectado]
2. **[🟡 Major]:** [Descripción de la discrepancia de diseño frente al board o incumplimiento de `modern-web-guidance`]

---

## 3. Dictamen de Cierre
- [ ] **Aprobado para Entrega:** Cero Blockers y cero Majors pendientes.
- [ ] **Requiere Ciclo de Corrección por el Elefante:** Volver a auditar tras corregir CSS/HTML/TSX.

---

## 4. Modern Web Guidance & Unslop Disclosure
- **Guías consultadas (`<id>`):** [listar IDs y resumen breve con cita textual de cada ajuste aplicado]
- **Resultado de `legacy-scan`:** [0 hallazgos / hallazgos descartados con justificación `dropWhen`]
- **Resultado de `unslop` (`banned_phrase_scan.py`):** [0 violaciones `hard` / datos preservados con `validate_preservation.py`]
