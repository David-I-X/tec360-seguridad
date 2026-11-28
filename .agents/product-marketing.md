# Contexto de Producto & Marketing — ORVA / Tec360 Seguridad

> Archivo maestro leído en Fase 0/1 por `social` (`coreyhaines31/marketingskills`) y `socialwork` para mantener tono, audiencias, pruebas técnicas y arquitectura de marca sin repetir preguntas ni caer en prosa genérica.

---

## 1. Posicionamiento Central

**ORVA** (*Control & Asistencia Vehicular*, evolución de **Tec360 Seguridad**) conecta conductores, gestores de flota y motociclistas con **técnicos certificados** en campo, telemetría GPS 4G en tiempo real y equipo de reacción 24/7.

- **Promesa operativa (hechos verificables, sin adjetivos vacíos):**
  1. **Telemetría GPS cada 10 segundos** sobre servidor dedicado Traccar (`ORVA Live`).
  2. **Instalación OEM oculta y mecánica preventiva/correctiva en el sitio** donde está el vehículo (`ORVA Campo`).
  3. **Corte remoto seguro de motor a `0 km/h` y protocolo con enlace 24/7** ante alerta (`ORVA 24/7`).
  4. **Gestión B2B multi-vehículo** para flotas livianas, SUV blindadas, carga pesada y motos (`ORVA Flotas`).
  5. **Recaudo directo a billetera sin dispersiones** para técnicos certificados y talleres aliados (`ORVA Pro`).

---

## 2. Sub-Marcas Modulares & Paleta Unificada (1 Acento por Pieza)

| Sub-Marca | Producto / Canal | Color Único | Público Principal |
| :--- | :--- | :--- | :--- |
| **`ORVA`** | Institucional / Marca Madre | `#5A29E4` + `#E2E8F0` | Audiencia general y aliados B2B |
| **`ORVA Live`** | GPS 4G, geocercas, alertas cada 10s | `#5A29E4` | Dueños de vehículo particular y flotas |
| **`ORVA Campo`** | Mecánica rápida y diagnóstico OBD-II en bahía o vía | `#E9A100` | Conductores varados o sin tiempo de taller |
| **`ORVA 24/7`** | Reacción ante hurto, inhibición y corte `0 km/h` | `#D91E36` | Flotas de alto valor, SUVs y motos urbanas |
| **`ORVA Flotas`** | Control multi-unidad y trazabilidad de rutas | `#5A29E4` | Jefes de logística y empresas de transporte |
| **`ORVA Pro`** | App de técnicos, órdenes en sitio y talleres | `#E9A100` | Técnicos electrónicos automotrices y talleres |

---

## 3. Segmentos y Fricciones Humanas Reales

Todo contenido en redes parte del **lugar físico, hora y fricción humana** antes de nombrar hardware o software:

| Segmento | Lugar y Hora Típica | Fricción Real | Arquetipo Recomendado |
| :--- | :--- | :--- | :--- |
| **Carga pesada / Flota B2B** | Variante nocturna, peaje o corredor interurbano (`02:00 AM`) | Detención inesperada con mercancía expuesta sin técnico cercano | `A: Route Map` / `D: Carrusel 4:5` |
| **SUV / Vehículo particular** | Parqueadero público o zona residencial nocturna | Duda real sobre si el vehículo sigue donde quedó parqueado | `C: Macro UI (FIG 0.1)` / `E: Video 9:16` |
| **Motocicleta urbana** | Vía arteria, lluvia o bahía de barrio | Batería muerta o falla eléctrica a mitad del recorrido sin grúa | `B: Split-Screen 9:16` / `A: Route Map` |
| **Técnicos y Talleres** | Bahía de trabajo entre órdenes | Esperar días por pagos retenidos o perder horas buscando clientes | `D: POV & Dato` / `E: Video 9:16` |

---

## 4. Sistema de Repurposing (1 Idea Pilar → Pack Multi-Formato)

Por cada fricción o hallazgo operativo validado en campo, producir en secuencia:
1. **1 Carrusel `4:5` (`5–7 slides`):**
   - *Slide 1 (Portada):* Titular de fricción `<= 8` palabras sobre foto nocturna + `U-Frame`.
   - *Slide 2 (Segunda Portada):* Contraste o dato directo que reengancha al usuario que vuelve al feed (`max 8` palabras).
   - *Slides 3–5:* Exactamente 1 idea verificable por slide (protocolo o contraste técnico).
   - *Slide final:* Watermark oficial ORVA / Tec360 y cierre que remite al caption (`"Escríbenos por DM"` en texto limpio, nunca botón dibujado).
2. **3 a 5 Guiones Verticales `9:16` (`<= 59s`):**
   - *Variante POV / Grabación real (`HyperFrames`):* Clip nocturno de bahía o tablero + subtítulos `<= 2` líneas (`3–5` palabras por línea).
   - *Variante Cinética / Telemetría (`Remotion`):* Vector `Círculo → Línea → Cuadrado` animado + cifra exacta o flujo de corte seguro a `0 km/h`.
   - *Variante Split-Screen (`PhotoCraft` / `HyperFrames`):* Mitad superior problema real, mitad inferior respuesta certificada.
3. **1 Story `9:16` de respaldo:** Recorte del titular pilar dentro de `Y = 285..1248` dejando el tercio inferior para sticker de enlace o DM nativo de Meta.

---

## 5. Guardrails de Tono y Prohibiciones Duras (`unslop`)

- **Voz:** Técnica, sobria y verificable (`crisp-human`). Oraciones activas cortas; cero saludos corporativos ni adjetivos inflados.
- **Término obligatorio:** Siempre **`técnicos certificados`** (prohibido escribir `SENA` o variaciones).
- **Lockup oficial:** Usar `orva-v4-lockup-platinum.png` (`orva-v4-lockup-obsidian.png`) o el lockup plano v4 `tec360-v4-lockup-platinum.png` intactos. Prohibido escribir `"TELEMETRÍA & SEGURIDAD"` o usar el badge v3 con gradiente (`tec360-logo-oficial.png`).
- **Regla pre-fold del caption:** La primera oración antes del primer punto debe medir **`<= 120` caracteres** y cerrar la tensión de la imagen sin hashtags al inicio.
- **Prohibido en prosa y lienzo:** Paralelismos negativos (*"No es solo GPS, es..."*), aperturas cliché (*"En el mundo actual..."*, *"En la era digital..."*), superlativos vacíos (*"solución integral"*, *"de vanguardia"*, *"sin precedentes"*) y CTAs dibujados (*"Solicitar ahora"*, *"Ver más"*).
