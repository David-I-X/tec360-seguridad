# Pack: Español & Guardrails de Copy UI Tec360 (`crisp-human`)

Reglas operativas de micro-copy, landing pages y textos en español para **Tec360 Seguridad** bajo el preset `crisp-human`, sin inflación comercial ni marcas IA (*slop*).

## Reglas de Copy y Telemetría
- **Estilo `crisp-human`:** verbos concretos, frases directas en voz activa o declarativa sobria, cero aperturas cliché (*"En el mundo actual..."*, *"En la era digital..."*).
- **Cero paralelismos negativos ni inflación vacía:** proscrito *"No es solo X, es Y"*, *"Solución integral de vanguardia"*, *"Tranquilidad sin precedentes"* o *"De última generación"*. Nombrar la capacidad medible (ej. `GPS 4G L1/L5`, `corte remoto a 0 KM/H`, `reporte cada 10s`).
- **Guardrails de Marca Tec360:**
  - Técnicos denominados exclusivamente **`técnicos certificados`** (prohibido mencionar `SENA` u otras instituciones externas).
  - Prohibido agregar el subtítulo legacy `"TELEMETRÍA & SEGURIDAD"` o usar `"lorem ipsum"`.
  - Coordenadas en formato canónico (`LAT 6.2088° N · LON 75.5671° W`) y flecha Unicode **`→`** en CTAs (nunca `->`).
- **Preservación Estricta (`validate_preservation.py`):** toda cifra, coordenada, precio COP, porcentaje, placa o límite operativo del texto original debe conservarse íntegro tras editar.

## Emit

Return JSON findings only:

```json
{"span":"En el mundo actual, solución integral de vanguardia","rule":"promotional_es","pack":"pack-es-tec360-ui","severity":"hard","note":"Replace generic AI inflation with measurable Tec360 telemetry or service scope."}
```
