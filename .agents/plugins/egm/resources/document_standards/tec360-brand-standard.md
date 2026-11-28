# ORVA / Tec360 Seguridad Brand & Accessibility Standard (v4.5)

This document standard defines the immutable quality bar for all ORVA visual assets, UI screens, FigCraft boards, Web views, and Mobile screens under **v4.5 ("Swiss Architectural Security × Progressive Polarity & High-Contrast Monochromatic Gray Neumorphism")**. Reviewers evaluate cold without conversational concessions.

---

## Rule 1: Logo Integrity & Hero Fleet Trio (R1 — Blocker if violated)

* **Official Mother Brand & Lockups:** **`ORVA`** (`CONTROL & ASISTENCIA VEHICULAR`, evolving from *Tec360 Seguridad*). Use flat monochrome Orbital Radar v4 lockups (`orva-v4-lockup-platinum.svg/.png` on dark `#0B0B0D`/`#16181D`, `orva-v4-lockup-obsidian.svg/.png` on `#D8DEE9`/`#E8ECF4`/`#FFFFFF`, or transition `tec360-v4-lockup-*` / `tec360-v4-isotype-mono`).
* **Modular Sub-Brand Architecture:** `ORVA` (core brand, `#5A29E4` LED with `#E2E8F0` bezel on dark), `ORVA Live` (`01 / INSTALACIONES` OEM GPS/dashcam & Traccar 10s telemetry, `#5A29E4`), `ORVA Campo` (`02 / MECÁNICA` preventive diagnostics & `< 30 min` on-site dispatch, `#E9A100` with `#0B0B0D` bezel on light), `ORVA 24/7` (`03 / RECUPERACIÓN` reaction & `0 km/h` cut, `#D91E36`), `ORVA Flotas` (B2B heavy cargo, `#5A29E4` LED with `#E2E8F0` bezel on dark), `ORVA Pro` (certified technicians, workshops & direct wallet, `#E9A100`).
* **Landing Hero Visual:** MUST display the monochrome studio **Fleet Trio photograph** (`hero-fleet-trio-v4.png` / `hero-fleet-trio-desktop-v4.png`: armored SUV + heavy-duty commercial cargo truck + tactical motorcycle on `#0B0B0D`) in both Desktop and Mobile Heroes without overlaid text boxes or neon artifacts.
* **Forbidden Patterns:** Glows, neon shadows, neon cyan/purple lighting in photography, gradients on the logo itself, legacy v3 squircle chrome, or the legacy subtitle "TELEMETRÍA & SEGURIDAD".

---

## Rule 2: WCAG 2.2 AA Contrast & Monochromatic Gray Neumorphism (R2 — Blocker if violated)

* **High-Contrast Gray Surfaces (Operational Views, Monolith Cards & App):**
  * **Dark Mode (*Gunmetal*):** Chassis `#16181D`, raised control `#232429` (`-6,-6,12 #323642` highlight / `6,6,12 #07080A` shadow), active capsule dock pill `#2B2E38` (`10.99:1` AAA), inset well/dock track `#121317` (`4,4,8 #07080A` / `-4,-4,8 #2C303A`), `1px solid #64748B` neutral boundary (`3.25:1–3.73:1` SC 1.4.11 PASS), primary ink `#E2E8F0` (`12.56:1–15.06:1` AAA), secondary ink `#94A3B8` / `#CBD5E1` (`>= 5.8:1` AA/AAA).
  * **Light Mode (*High-Contrast Silver-Gray vs Pure White*):** Chassis / Inset Monolith `#D8DEE9` (`#0B0B0D` `14.56:1` AAA), flat `0px` readout card `#E8ECF4` (`1px solid #0B0B0D`, `16.61:1` AAA), raised control / service card / active dock pill `#FFFFFF` (`-6,-6,12 #FFFFFF` highlight / `6,6,12 #8C98AD` shadow, `#0B0B0D` `19.66:1` AAA), inset well / dock track `#C8D0DF` (real `innerShadow` `4,4,8 #8C98AD` / `-4,-4,8 #FFFFFF`, `#0B0B0D` `12.68:1` AAA), `1px solid #64748B` neutral boundary (`3.07:1–4.76:1` SC 1.4.11 PASS), secondary ink `#334155` (`>= 7.6:1` AAA on `#D8DEE9`/`#E8ECF4`/`#FFFFFF`).
  * **Strict Border-Only Rule for `#64748B`:** `#64748B` MUST ONLY be used for `1px–1.5px` strokes/borders and decompression gradient stops — **NEVER as a text fill** (`3.52:1–3.90:1` fails WCAG AA normal text on dark `#121317`/`#16181D` and light `#D8DEE9`/`#E8ECF4`).
* **Strict Limit on Auxiliary Colors (`#5A29E4`, `#E9A100`, `#D91E36`):**
  * In **operational views**, auxiliary colors MUST appear **strictly as small LED micro-details** (`<= 6×22px` or `8×8px`) inside neutral gray/white controls (`#232429` Dark, `#E8ECF4`/`#FFFFFF` Light) — NEVER as solid full-width pill backgrounds in operational cards, with ONE explicit navigation exception: the **single central circular `+` quick-action button (`42×42px`, `#5A29E4`, `#FFFFFF` `+` `7.31:1` AAA, `1.5px` high-contrast ring)** inside the Mobile App Floating Capsule Dock.
  * The editorial reading section `02 Arquitectura de Protección` retains its 3 flat editorial badges (`#5A29E4`/`#FFFFFF` `7.31:1` AAA, `#E9A100`/`#0B0B0D` with `1.5px solid #0B0B0D`, `#D91E36`/`#FFFFFF` with `1.5px solid #0B0B0D`).
  * **LED Contrast Housing:** `#5A29E4` LED on `#232429`/`#121317` (`2.12:1`) MUST include a `1px solid #E2E8F0` bezel; `#E9A100` LED on `#FFFFFF`/`#C8D0DF`/`#E8ECF4` (`2.20:1`) MUST include a `1px solid #0B0B0D` bezel. `#D91E36` achieves `3.09:1` vs `#232429` and `5.01:1` vs `#FFFFFF` (`>= 3.0:1` PASS). Never place `< 14px` `#D91E36` text directly on dark surfaces.

---

## Rule 3: Three-Voice Typography & Copy Discipline (R3 — Major if violated)

* **Voices:** `Archivo (800/900)` (monumental display uppercase headlines), `Geist` (UI body and descriptions), `Geist Mono` (`0.08em–0.14em` uppercase badges, coordinates, tabular telemetry, and cloned buttons).
* **Monospace & Copy Precision:** Canonical coordinates (`LAT 6.2088° N · LON 75.5671° W`), uppercase CTAs with Unicode arrow `→` (never `->`), `"técnicos certificados"` only (never "SENA"), and zero dispersions rule in Tech Wallet (`RECAUDO DIRECTO · CERO DISPERSIONES`).
* **Responsive Cadence:** Desktop Web `64px` navbar; Mobile Web (`380px`) Landing `56px` header (`56px` floating capsule bottom dock on operational routes `/gps` and `/solicitar`); Expo App (`350px`) `56px` header + `56px` floating capsule bottom dock (`cornerRadius: 28px`).

---

## Rule 4: Spatial Grid & Three Service Lines ("Plano para leer, Relieve gris para actuar") (R4 — Blocker if violated)

* **Progressive Architectural Polarity Transition (Section `02`):**
  * Section `02` (`ARQUITECTURA DE PROTECCIÓN` — `01 / INSTALACIONES`, `02 / MECÁNICA`, `03 / RECUPERACIÓN 24/7`) MUST NOT create a harsh full-bleed `0px` horizontal slice. It MUST render as an **inset `#D8DEE9` Light Monolith** (`cornerRadius: 16px`, `x: 24, w: 1392` Desktop; `cornerRadius: 14px`, `x: 10, w: 360` Mobile, `1.5px solid #64748B`) preserving continuous `#0B0B0D` lateral rails, anchored by **linear atmospheric decompression gradient bands (`#0B0B0D → #16181D → #323642 → #64748B`)** above and below, an overlapping `#16181D` Telemetry Bridge Bar (`cornerRadius: 8px`, `1.5px solid #64748B`) straddling the top Desktop seam, and **3 raised `#FFFFFF` neumorphic service cards (`cornerRadius: 8px`, `1px solid #64748B`, shadow `#8C98AD`)** instead of raw black grid lines.
* **Functional Split & Floating Capsule Dock:**
  * **Reading / Telemetry (`Plano`):** Metrics, logs, checklists, and Landing console module wrappers remain flat (`0px`, `1px`).
  * **Interactive Controls (`Relieve`):** Gray/white neumorphic relief (`±6px, blur 12px`, `6px–8px` radius) + `1px solid #64748B`.
  * **Mobile App Floating Capsule Dock:** Floating `310×56px` capsule (`cornerRadius: 28px`, `1px solid #64748B`) with raised active pill (`58×42px`, `cornerRadius: 21px`, `#FFFFFF` Light / `#2B2E38` Dark) and central `42×42px` `#5A29E4` `+` circle.
* **Cross-Platform Cloned Controls:** `SOLICITAR SERVICIO →`, `CORTE 0 KM/H →`, and `TOKEN 24H →` match visually across Landing operational panels, Web Console, and Mobile App.

---

## Rule 5: Modern Web Platform & Anti-Slop Gate (R5 — Major if violated)

* **Modern Web Capabilities (`modern-web-guidance`):** Use `color-scheme: light dark`, `<meta name="color-scheme" content="light dark" />`, `light-dark()` with `@media (prefers-color-scheme: dark)` fallback, `@supports ((animation-timeline: view()) and (animation-range: entry))` for scroll transitions inside `@media (prefers-reduced-motion: no-preference)`, and `@media (forced-colors: active)` border preservation. Validate with `modern-web.mjs legacy-scan frontend/src --json`.
* **Anti-Slop Gate (`unslop`):** All copy in English and Spanish MUST follow `presets/crisp-human.md` + `references/packs/pack-es-tec360-ui.md` and pass `python .agents/skills/unslop/scripts/banned_phrase_scan.py` with `0` violations.
