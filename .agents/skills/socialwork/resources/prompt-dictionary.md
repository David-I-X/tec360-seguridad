# Diccionario de Prompts & Esquema JSON Fotográfico (`Stitch`, `image-generator`, `canvas-design`)

Usa esta referencia al redactar prompts visuales o generar fondos nocturnos urbanos/POV sin estética plástica ni vocabulario de landing page.

---

## 1. Vocabulario Web Prohibido vs Editorial Permitido

| Elemento | NUNCA pedir (Vocabulario Web / Landing) | SIEMPRE pedir (Vocabulario Social Editorial) |
| :--- | :--- | :--- |
| **Contenedor** | `"4-card feature grid with glowing borders"`, `"hero banner"` | `"Full-bleed dark editorial photo framed by thin Uber U-Frame inside 1012px central column"` |
| **Llamado a la acción** | `"Primary CTA pill button 'Solicitar ahora'"` | `"Zero drawn buttons; reserve open dark space above bottom 250px dead-zone"` |
| **Encabezado** | `"Top fixed navbar with logo left and badge right"` | `"No navbar; discreet official monochrome lockup inside safe margin"` |
| **Software / App** | `"iPhone 15 mockup floating with dashboard screenshot"` | `"300% macro UI crop focusing on a single telemetry vector node labeled FIG 0.1"` |
| **Gráficos / Ruta** | `"Stats widget card showing 3 metrics"` | `"Minimalist Circle-Line-Square geometric telemetry route vector in single service accent"` |
| **Fondo / Foto** | `"Dark gradient card container"` | `"Nighttime automotive documentary photo, obsidian shadows #0B0B0D, adaptive 40%-80% dark scrim, natural sodium/LED street rim light"` |
| **Texto** | `"Headline + 3-line explanatory paragraph + bullet list"` | `"Max 8 rendered words in condensed geometric display type Archivo ExtraBold, 0 body paragraphs"` |

---

## 2. Esquema JSON de Fotografía Nocturna / POV Anti-Plástico (`image-generator`)

Cuando no exista fotografía real adecuada en `brand-workspace/assets-in/`, arma el prompt de escena siguiendo este esquema estricto en proporción nativa (**nunca incrustes texto dentro de la foto generada**; la tipografía y el logo se montan determinísticamente en `ArtCraft` / `canvas-design`):

```json
{
  "aspect_ratio": "4:5 | 3:4 | 9:16",
  "scene_location": "Colombian highway shoulder / urban service bay / underground parking lot at 02:15 AM",
  "subject": "Commercial cargo truck cab / armored SUV / dual-sport motorcycle in real roadside diagnostic moment",
  "camera_optics": "Documentary 35mm f/1.8 lens, handheld eye-level or POV over technician shoulder, natural motion micro-grain, realistic ISO 1600 sensor texture",
  "lighting": "Authentic warm sodium streetlamp + subtle single-accent spill light ([#5A29E4|#E9A100|#D91E36]), wet asphalt specular reflections, deep #0B0B0D obsidian shadow falloff",
  "composition_safe_space": "Clean low-detail dark negative space in the lower 35% (above bottom 250px) for deterministic Archivo headline and lockup overlay",
  "negative_prompt": [
    "plastic AI skin",
    "glossy 3D render look",
    "neon cyberpunk overload",
    "rendered text or watermarks",
    "floating UI cards or buttons",
    "phone mockups"
  ]
}
```

## 3. Plantilla Base para `StitchMCP` (`generate_screen_from_text`)
> *"Editorial dark-mode social graphic in strict [4:5 1080x1350 | 9:16 1080x1920] vertical aspect. Obsidian canvas (#0B0B0D) with full-bleed nighttime automotive documentary scene and adaptive top-40% to bottom-80% dark luminance scrim. Single accent color ([HEX]) for a minimalist Circle-Line-Square telemetry vector and open U-Frame border inside safe margins (34px sides, 250px clear bottom for 4:5; Y=285..1248 clear for 9:16). Maximum 8 condensed display words on canvas, zero body paragraphs, zero UI cards, zero buttons, zero phone frames."*
