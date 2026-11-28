# Hooks, Copywriting, Subtítulos & Repurposing (`socialwork` v3.0)

> Todo texto pasa obligatoriamente por el filtro `crisp-human` de `.agents/skills/unslop/` (`presets/crisp-human.md` + `references/packs/pack-es-tec360-ui.md`) leyendo contexto desde `.agents/product-marketing.md` y la skill `social`.

## 1. Presupuesto de Texto en Lienzo (Estáticos y Carruseles)
- **Pieza estática (`4:5`, `3:4`, `9:16`):** Máximo absoluto **`10 palabras`** renderizadas totales (ideal `3–8` palabras). **`0` párrafos `<p>`**.
- **Carruseles (`4:5`):**
  - Máximo **`8 palabras`** en el titular de cada slide.
  - **Slide 2 = Segunda Portada:** Debe sostenerse sola en el feed si el algoritmo re-sirve la diapositiva 2.
  - **1 solo punto por slide:** Cero listas largas dentro de una diapositiva.
- **No repetir logo en texto:** El lockup oficial (`orva-v4-lockup-platinum.png` o `tec360-v4-lockup-platinum.png`) ya identifica la marca.

## 2. Jerarquía de 3 Voces (Escala Póster)
1. **Titular Principal (`Archivo` 700/800, tracking `-0.03em`, leading `0.94`):** Verbo o fricción real en lugar/hora concretos.
   - *Mal (Landing):* `"Servicio integral de mecánica automotriz a domicilio con técnicos expertos"`
   - *Bien (Editorial):* `"Varado a las 2 AM sin perder la carga."` (`9` palabras)
2. **Etiqueta Telemetría (`Geist Mono`, 600, tracking `+0.14em`):** Opcional, `<= 3` tokens (`KM 14 · 02:18`, `FIG 0.1 · CORTE 0 KM/H`).
3. **Subtítulo (`Geist`):** Solo si aporta dato operativo que quepa en el límite total de `10` palabras.

## 3. Reglas de Subtítulos para Video `9:16` (`HyperFrames` / `Remotion`)
- **Máximo 2 líneas** visibles a la vez en pantalla.
- **3 a 5 palabras por línea** (ritmo de lectura móvil rápido).
- **Caja segura obligatoria:** `x = 96..888`, `y = 288..1248`.
- **Tope de duración:** `<= 59 segundos`.

## 4. Caption & Hook Pre-Fold (`<= 120` caracteres)
Instagram trunca con `"... más"` alrededor de `125` caracteres.
- **Primera oración (`<= 120 chars`):** Directa al dolor o dato sin saludos ni clichés.
  1. *Contrarian:* `"Un GPS barato solo graba el robo. La reacción certificada recupera la ruta."` (`75 chars`)
  2. *Si–Entonces:* `"Si tu camión se detiene de noche en la variante, cada hora expone la carga."` (`76 chars`)
  3. *Dato operativo:* `"Reporte GPS cada 10 segundos y técnicos certificados directo en el sitio."` (`73 chars`)
- **Cuerpo + CTA conversacional:** En texto plano tras el primer punto (`"Escríbenos tu ruta por DM para revisar cobertura."`). Nunca dibujado como botón en el arte.
- **Terminología obligatoria:** Siempre **`técnicos certificados`** (nunca `"SENA"`).

## 5. Sistema de Repurposing (`social` + `.agents/product-marketing.md`)
Antes de diseñar desde cero una semana completa, convierte **1 idea pilar** en:
- `1` Carrusel `4:5` (`5–7` slides, Slide 2 como segunda portada).
- `3 a 5` Guiones verticales `9:16` (`<= 59s`, alternando `HyperFrames` POV real y `Remotion` texto cinético/ruta).
- `1` Story `9:16` derivable de la portada dentro de `Y = 285..1248`.
