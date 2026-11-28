# Delivery Pack — `socialwork` v3.0 (Fase 6)

- **Pieza:** `<id-pieza>`
- **Formato:** `<4:5 | 3:4 | 9:16 Estático | Carrusel 4:5 (N slides) | Video 9:16>` (`<ancho>x<alto>`, `<duración si video <= 59s>`)
- **Sub-marca ORVA y acento único:** `<ORVA | ORVA Live | ORVA Campo | ORVA 24/7 | ORVA Flotas | ORVA Pro>` (`<HEX>`)
- **Arquetipo y Motor:** `<A | B | C | D | E>` (`<canvas-design / ArtCraft / HyperFrames / Remotion>`)

## Archivos Exportados
- Master(s) estático(s) / slides (`.png` / `.webp`): `<rutas>`
- Preview Cuadrícula `3×3` (`social-grid-preview.py`): `<ruta .png>`
- Manifiesto de Geometría / Validación (`.json`): `<ruta>`
- *(Si aplica Video `9:16`)* Render `.mp4` (`1080×1920`, `<= 59s`, `-14 LUFS`): `<ruta>`

## Evidencia de Gates Técnicos, Copy y Auditoría Visual
- **Checklist `impeccable distill`:** `<confirmación sin ruido, sin cards ni contenedores SaaS>`
- **Programmatic Safe-Zone Validator (`social-safe-zone-check.mjs`):** `PASS` (`0` violaciones, `<N>` palabras en lienzo, `<M>` chars primera oración)
- **Anti-Slop Copy Gate (`unslop/scripts/banned_phrase_scan.py`):** `PASS` (`0` violaciones `hard`)
- **Inspección Multimodal (`read_file` PNG + grid `3×3`):** `<contraste WCAG, legibilidad 30%, pureza lockup ORVA/Tec360>`
- **Auditoría Goldfish EGM (`egm-social-editorial` R1–R7):** `PASS` (`0 Blockers`, `0 Majors`)

## Caption Final Listo para Publicar
```text
<Primera oración <= 120 chars>

<Cuerpo breve técnico + "técnicos certificados" si aplica>

<CTA conversacional en texto>
```
