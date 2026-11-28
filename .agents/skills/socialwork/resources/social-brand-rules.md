# Social Brand Rules (`socialwork` v3.0 — Capa 0 Obligatoria)

> [!IMPORTANT]
> Este archivo es la autoridad única de marca para **redes sociales** (`mode: social-editorial`). Cualquier skill externa invocada en el pipeline (`social`, `canvas-design`, `hyperframes`, `remotion-shorts-skill`, `remotion-best-practices`, `impeccable`) **debe subordinar sus colores, tipografías, márgenes y copy a estas reglas**.

---

## 1. Separación Estricta de Modos: Web UI vs Social Editorial

| Dimensión | `mode: web-ui` (`brandingwork` / `DESIGN.md`) | `mode: social-editorial` (`socialwork`) |
| :--- | :--- | :--- |
| **Propósito** | Producto web/app interactivo, lectura densa y conversión en página | Retención en feed/Reels/Stories, póster visual y 1 tensión humana por pieza |
| **Superficie base** | Monolito Platino `#D8DEE9` + Obsidian `#0B0B0D` | Dark-mode editorial `#0B0B0D` / `#16181D` (`#121317` pozo) |
| **Tarjetas / Botones** | Tarjetas operacionales y CTAs (`SOLICITAR SERVICIO →`) | **PROHIBIDO** (cero botones CTA, cero grillas `2x2`/`1x3`, cero cards SaaS) |
| **Presupuesto visual** | Secciones multi-columna y formularios | **90% fotografía/geometría visual + 10% tipografía esencial** (`<= 10` palabras) |
| **Mockups de UI** | Vistas completas desktop/mobile | **PROHIBIDO** celular completo flotando; usar **Macro Zoom >= 300%** (`FIG 0.1`) |

---

## 2. Identidad Cromática & Sub-Marcas ORVA v4.5 (Regla 1+1)

Cada pieza representa **exactamente 1 sub-marca** y **exactamente 1 color de acento**:

| Sub-Marca | Ámbito | Acento Hex v4.5 |
| :--- | :--- | :--- |
| **`ORVA`** | Marca madre institucional / flotas | `#5A29E4` + `#E2E8F0` |
| **`ORVA Live`** | GPS 4G cada 10s, geovallas, Traccar | `#5A29E4` |
| **`ORVA Campo`** | Instalaciones OEM y mecánica en sitio | `#E9A100` |
| **`ORVA 24/7`** | Reacción vial y corte seguro a `0 km/h` | `#D91E36` |
| **`ORVA Flotas`** | Operación B2B de carga pesada y SUVs | `#5A29E4` + `#E2E8F0` |
| **`ORVA Pro`** | Técnicos certificados, talleres y billetera directa | `#E9A100` |

- **Tipografía de señalética:** Display **`Archivo` (700/800, tracking `-0.03em`, leading `0.94`)**, Subtítulo **`Geist`**, Telemetría **`Geist Mono` (`+0.14em`)**.
- **Lenguaje geométrico:** `U-Frame` perimetral abierto (`stroke 3px`, nunca card cerrado con sombra) + vector **`Círculo (Origen) → Línea (Ruta) → Cuadrado (Destino)`**.

---

## 3. Lockups Oficiales y Guardrails de Copy

- **Logo oficial (`110–180px` dentro de safe zone):**
  - Principal ORVA v4.5: `brand-workspace/deliverables/logo/orva-v4-lockup-platinum.png` (o `orva-v4-lockup-obsidian.png` sobre fondo claro).
  - Transición Tec360 v4 monocromo: `brand-workspace/deliverables/logo/tec360-v4-lockup-platinum.png` (o `tec360-v4-lockup-obsidian.png`). Prohibido el badge squircle con gradiente v3 (`tec360-logo-oficial.png`) y colores neón legado (`#00f0ff`, `#8b5cf6`, `#7C3AED`, `#f59e0b`).
- **Prohibiciones inmediatas (Blocker):**
  - Nunca escribir `"TELEMETRÍA & SEGURIDAD"` ni `"TELEMETRIA & SEGURIDAD"`.
  - Nunca mencionar `"SENA"` (usar exclusivamente **`"técnicos certificados"`**).
  - Nunca dibujar isotipo Orbital Radar suelto ni redibujar SVG desde cero.
  - Cero botones CTA dibujados ni texto `"Ver más"`, `"Leer más"`, `"Haz clic aquí"`, `"Solicitar ahora"`, `"Cotizar ahora"` dentro de la imagen.
  - Cero relleno IA (*slop*): frases como `"En el mundo actual"`, `"No es solo X, es Y"`, `"Solución integral"`, `"De vanguardia"`, `"Tranquilidad sin precedentes"`.

---

## 4. Contrato de Safe Zones Meta 2026 (Bloqueo Programático)

| Formato | Resolución | Zona Segura (`xMin..xMax`, `yMin..yMax`) | Exclusiones Duras |
| :--- | :--- | :--- | :--- |
| **Feed `4:5`** | `1080×1350` | `x = 34..1046` (`1012px`), `y = 40..1100` | Bleed lateral `34px`, zona muerta inferior `250px` |
| **Grid `3:4`** | `1080×1440` | `x = 34..1046` (`1012px`), `y = 45..1190` | Bleed lateral `34px`, zona muerta inferior `250px` |
| **Story / Cover `9:16`** | `1080×1920` | `x = 64..1016`, `y = 285..1248` | Top `285px`, bottom `672px`, rail derecho `x > 853` bajo `y = 1152` |
| **Video Reel / Short `9:16`** | `1080×1920` | `x = 96..888`, `y = 288..1248` | Top `288px`, bottom `672px`, izq `96px`, der `192px`, duración `<= 59s`, subtítulos `<= 2` líneas (`3–5` palabras/línea) |
