import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dirname, "..", "src")
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8")

test("brand lockup uses KROVAL wordmark and preserves compatibility exports", () => {
  const logoSrc = read("components/brand/tec360-logo.tsx")
  const markSrc = read("components/brand/tec360-mark.tsx")

  assert.match(logoSrc, />\s*KROVAL\s*</, "Logo wordmark must render KROVAL")
  assert.doesNotMatch(logoSrc, />\s*TEC 360\s*</, "Legacy TEC 360 wordmark must be removed")
  assert.match(logoSrc, /export function OrvaLogo\b/, "Must export OrvaLogo")
  assert.match(logoSrc, /export function Tec360Logo\b/, "Must preserve Tec360Logo alias")
  assert.match(markSrc, /export function OrvaIsotipo\b/, "Must export OrvaIsotipo")
  assert.match(markSrc, /export function Tec360Isotipo\b/, "Must preserve Tec360Isotipo alias")
})

test("globals.css restricts #64748B to borders/gradients and uses accessible secondary text tokens", () => {
  const css = read("app/globals.css")

  assert.doesNotMatch(
    css,
    /--t360-text-secondary:\s*(?:var\(--t360-neutral-stroke\)|#64748B|light-dark\([^)]*#64748B)/,
    "--t360-text-secondary must never resolve to #64748B"
  )
  assert.match(css, /\.light\s*\{/, "Must define explicit .light override for next-themes")
  assert.doesNotMatch(css, /rgba\(100,\s*116,\s*139/, "Must not use semi-transparent #64748B borders")
  assert.match(css, /::selection\s*\{[^}]*background:\s*#5A29E4/s)
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*no-preference\)[\s\S]*?scroll-behavior:\s*smooth/)
  assert.match(css, /@layer base[\s\S]*?:focus-visible\s*\{[^}]*outline:\s*2px solid currentColor/s)
  assert.match(css, /color-scheme:\s*light dark/)
  assert.match(css, /light-dark\(#334155,\s*#CBD5E1\)/)
  assert.match(css, /@supports\s*\(\(animation-timeline:\s*view\(\)\)\s+and\s+\(animation-range:\s*entry\)\)/)
  assert.match(css, /animation-range:\s*entry 0% entry 55%/)
  assert.match(css, /@media\s*\(forced-colors:\s*active\)[\s\S]*polarity-monolith/)
})

test("navbar removes backdrop-blur, numbered landing links, transparent #64748B borders, and enforces light/dark contrast", () => {
  const nav = read("components/navbar.tsx")

  assert.doesNotMatch(nav, /backdrop-blur/, "Navbar must avoid backdrop-blur")
  assert.doesNotMatch(nav, /01 \/ SERVICIOS/, "Navbar links must not collide with numbered badges")
  assert.doesNotMatch(nav, /text-\[#64748B\]/, "Navbar must not use #64748B as text color")
  assert.doesNotMatch(nav, /border-\[#64748B\]\//, "Navbar must not use translucent #64748B borders")
  assert.doesNotMatch(nav, /text-\[#D91E36\]/, "Navbar must not render red normal text on dark popovers")
  assert.match(nav, /bg-\[#C8D0DF\] dark:bg-\[#121317\]/)
  assert.match(nav, /hover:bg-\[#C8D0DF\] dark:hover:bg-\[#232429\]/)
  assert.match(nav, /h-14 lg:h-16/)
  assert.match(nav, /useReducedMotion/)
  assert.match(nav, /"SERVICIOS"/)
  assert.match(nav, /"KROVAL LIVE"/)
  assert.match(nav, /"KROVAL FLOTAS"/)
  assert.match(nav, /aria-label="KROVAL — Inicio"/)
  assert.match(nav, /dark bg-\[#16181D\] border-\[#64748B\] text-\[#E2E8F0\] focus-visible:outline-\[#E2E8F0\]/)
})

test("hero renders KROVAL monumental identity and pure Fleet Trio plate without overlaid HUD boxes", () => {
  const hero = read("components/hero.tsx")

  assert.match(hero, /hero-fleet-trio-desktop-v4\.png/)
  assert.match(hero, /hero-fleet-trio-v4\.png/)
  assert.match(hero, /width=\{1376\}/)
  assert.match(hero, /KROVAL/)
  assert.match(hero, /CONTROL &(?:amp;)? ASISTENCIA VEHICULAR/)
  assert.doesNotMatch(hero, /TEC 360/, "Legacy TEC 360 must not appear in Hero")
  assert.doesNotMatch(hero, /TELEMETRÍA MULTI-FLOTA/, "Hero photo must not have overlaid HUD badge")
  assert.doesNotMatch(hero, /0 KM\/H ARMADO/, "Hero photo must not have overlaid status strip")
  assert.doesNotMatch(hero, /text-\[#64748B\]/, "Hero must not use #64748B as text color")
})

test("features and shared buttons implement KROVAL PolarityBridge, clean studio assets, Cloned Controls, and AAA contrast", () => {
  const features = read("components/features.tsx")
  const button = read("components/ui/button.tsx")

  assert.doesNotMatch(features, /text-\[#64748B\]/, "Features must never use #64748B as text fill")
  assert.doesNotMatch(features, /tactical-installation-bay\.jpg/, "Must use authentic motorcycle studio photo")
  assert.match(features, /orva-moto-studio\.jpg/)
  assert.match(features, /orva-suv-studio\.jpg/)
  assert.match(features, /KROVAL LIVE/, "Card 1 must pair with KROVAL LIVE")
  assert.match(features, /KROVAL CAMPO/, "Card 2 must pair with KROVAL CAMPO")
  assert.match(features, /KROVAL 24\/7/, "Card 3 must pair with KROVAL 24/7")
  assert.match(features, /KROVAL FLOTAS/, "Section 05 must reflect KROVAL Flotas")
  assert.match(features, /Instalación de GPS y Cámaras/, "Card 1 must present clear GPS/cameras title")
  assert.match(features, /Mecánico a Domicilio/, "Card 2 must present clear mobile mechanic title")
  assert.match(features, /Apagado Seguro y Recuperación/, "Card 3 must present clear recovery title")
  assert.doesNotMatch(features, /TELEMETRÍA TRACCAR ACTIVA · LAT 6\.2088° N · LON 75\.5671° W/)
  assert.match(features, /SolicitarServicioButton/)
  assert.match(features, /CorteMotorButton/)
  assert.match(features, /Token24hButton/)
  assert.match(button, /focus-visible:outline-offset-\[-3px\]/)
  assert.doesNotMatch(button, /border-white\/25/)
  assert.doesNotMatch(features, /border-\[#0B0B0D\]\/20/)
  assert.doesNotMatch(features, /PLANO PARA LEER · RELIEVE #FFFFFF/)
  assert.doesNotMatch(features, /MODO CLARO #D8DEE9|MODO OSCURO #16181D/)
  assert.match(features, /focus-visible:outline-\[#E2E8F0\]/)
  assert.match(button, /SOLICITAR SERVICIO →/)
  assert.match(button, /CORTE 0 KM\/H →/)
  assert.match(button, /TOKEN 24H →/)
})

test("ServiceChat uses KROVAL dual-polarity flat/inset styling, semantic form, and IME-safe Enter guard", () => {
  const chat = read("components/chat/ServiceChat.tsx")
  const css = read("app/globals.css")
  const bell = read("components/notifications/notification-bell.tsx")
  const scrollArea = read("components/ui/scroll-area.tsx")
  const dropdown = read("components/ui/dropdown-menu.tsx")
  const templateSrc = read("app/template.tsx")
  const manifest = fs.readFileSync(path.join(root, "..", "public", "manifest.json"), "utf8")
  const iconSvg = fs.readFileSync(path.join(root, "..", "public", "icons", "icon.svg"), "utf8")

  assert.doesNotMatch(chat, /bg-brand|border-brand-light|focus-visible:ring-brand/)
  assert.doesNotMatch(chat, /rounded-full|rounded-2xl|bg-slate-|bg-\[#4B20C4\]|bg-\[#5A29E4\]/)
  assert.match(chat, /dark:border-l-\[3px\] dark:border-l-\[#5A29E4\]/)
  assert.match(chat, /border-b-\[#0B0B0D\] dark:border-b-\[#E2E8F0\]/)
  assert.match(chat, /neu-inset-light dark:neu-inset-dark/)
  assert.match(chat, /<form/)
  assert.match(chat, /type="submit"/)
  assert.match(chat, /htmlFor=\{inputId\}/)
  assert.match(chat, /isComposing/)
  assert.match(chat, /229/)

  assert.match(css, /@utility neu-raised-dark\b/, "neu-raised-dark must use @utility for dark: variants")
  assert.match(css, /@utility flat-readout-dark\b/, "flat-readout-dark must use @utility for dark: variants")
  assert.doesNotMatch(css, /color-scheme:\s*inherit/)
  assert.doesNotMatch(css, /outline-ring\/50/)
  assert.match(css, /outline-current/)
  assert.match(css, /--accent:\s*#C8D0DF/)

  assert.doesNotMatch(bell, /bg-red-500|rounded-xl|shadow-xl|text-muted-foreground|text-\[#5A29E4\]/)
  assert.match(bell, /aria-expanded=\{isOpen\}/)
  assert.match(bell, /aria-modal="true"/)
  assert.match(bell, /overscroll-contain/)
  assert.match(bell, /useReducedMotion/)
  assert.match(bell, /bg-\[#D91E36\]/)
  assert.match(bell, /aria-label="Cerrar notificaciones"/)

  assert.match(scrollArea, /min-h-0 overflow-hidden/)
  assert.doesNotMatch(scrollArea, /ring-ring\/50|rounded-full/)
  assert.doesNotMatch(dropdown, /outline-hidden|\boutline-none\b/)
  assert.match(dropdown, /focus-visible:outline-solid/)
  assert.match(dropdown, /focus:bg-\[#0B0B0D\] focus:text-\[#FFFFFF\]/)
  assert.match(dropdown, /dark:data-\[variant=destructive\]:focus:bg-\[#D91E36\]/)
  assert.match(dropdown, /group-focus:text-current/)
  assert.match(dropdown, /motion-safe:data-\[state=open\]:animate-in/)
  assert.match(dropdown, /motion-safe:data-\[state=closed\]:animate-out/)

  for (const rel of [
    "components/ui/button.tsx",
    "components/ui/scroll-area.tsx",
    "components/navbar.tsx",
    "components/notifications/notification-bell.tsx",
    "components/features.tsx",
    "components/chat/ServiceChat.tsx",
  ]) {
    const src = read(rel)
    assert.doesNotMatch(src, /\boutline-none\b/, `${rel} must not use Tailwind v4 outline-none`)
  }
  assert.match(read("components/features.tsx"), /neu-surface-light/, "Static pillar cards must use non-depressing neu-surface-light")
  assert.match(css, /@utility neu-surface-light\b/)
  assert.match(scrollArea, /motion-reduce:transition-none/)
  assert.match(read("components/navbar.tsx"), /hidden md:inline-flex xl:hidden/)
  assert.match(read("components/navbar.tsx"), /isLanding && "dark"/)

  assert.doesNotMatch(templateSrc, /opacity:\s*0/, "template.tsx must not ship SSR opacity: 0")
  assert.match(manifest, /"short_name":\s*"KROVAL"/)
  assert.doesNotMatch(manifest, /#050810|Tec360/)
  assert.doesNotMatch(iconSvg, /#00F0FF|linearGradient/i)
})

test("Wave 1 UI primitives and auth/public views comply with KROVAL v4.5 tokens and accessibility", () => {
  const uiFiles = [
    "components/ui/card.tsx",
    "components/ui/glass-card.tsx",
    "components/ui/input.tsx",
    "components/ui/textarea.tsx",
    "components/ui/badge.tsx",
    "components/ui/dialog.tsx",
    "components/ui/tabs.tsx",
  ]
  for (const rel of uiFiles) {
    const src = read(rel)
    assert.doesNotMatch(src, /backdrop-blur/, `${rel} must not use backdrop-blur`)
    assert.doesNotMatch(src, /\boutline-none\b|outline-hidden/, `${rel} must use focus-visible:outline-solid instead of outline-none/hidden`)
    assert.doesNotMatch(src, /border-\[#64748B\]\//, `${rel} must not use translucent #64748B borders`)
  }
  assert.match(read("components/ui/input.tsx"), /dark:aria-invalid:border-\[#D91E36\]/)
  assert.match(read("components/ui/textarea.tsx"), /dark:aria-invalid:border-\[#D91E36\]/)
  const dialogSrc = read("components/ui/dialog.tsx")
  assert.match(dialogSrc, /motion-safe:data-\[state=open\]:animate-in/)
  assert.match(dialogSrc, /motion-safe:data-\[state=closed\]:animate-out/)

  const wave1Pages = [
    "app/login/page.tsx",
    "app/register/page.tsx",
    "app/auth/phone/page.tsx",
    "app/auth/verify/page.tsx",
    "app/descargar-app/page.tsx",
    "app/offline/page.tsx",
  ]
  for (const rel of wave1Pages) {
    const src = read(rel)
    assert.match(src, /\bpt-24\b/, `${rel} must reserve pt-24 navbar offset`)
    assert.doesNotMatch(src, /#050810|#00f0ff|#00f2ff|backdrop-blur|Tec360Logo|\bbg-brand\b/i, `${rel} must not contain legacy v3 cyber-neon tokens or Tec360Logo`)
    assert.doesNotMatch(src, /border-\[#64748B\]\//, `${rel} must not use translucent #64748B borders`)
    assert.match(src, /OrvaLogo/, `${rel} must render OrvaLogo`)
  }
  for (const rel of [
    "app/login/page.tsx",
    "app/register/page.tsx",
    "app/auth/phone/page.tsx",
    "app/auth/verify/page.tsx",
    "app/descargar-app/page.tsx",
  ]) {
    assert.match(
      read(rel),
      /dark:border-l-\[3px\] dark:border-l-\[#/,
      `${rel} must pair dark:border-l-[3px] alongside dark:neu-* / dark:flat-readout-dark utilities`
    )
  }
  assert.doesNotMatch(read("app/register/page.tsx"), /role="button"/, "register/page.tsx must use native <button> instead of clickable <div role='button'>")
})

test("Wave 2A remaining UI primitives and settings/legal/service base views comply with KROVAL v4.5", () => {
  const uiFiles = [
    "components/ui/badge.tsx",
    "components/ui/alert-dialog.tsx",
    "components/ui/select.tsx",
    "components/ui/sheet.tsx",
    "components/ui/popover.tsx",
    "components/ui/checkbox.tsx",
    "components/ui/radio-group.tsx",
  ]
  for (const rel of uiFiles) {
    const src = read(rel)
    assert.doesNotMatch(src, /backdrop-blur/, `${rel} must not use backdrop-blur`)
    assert.doesNotMatch(src, /\boutline-none\b|outline-hidden/, `${rel} must use focus-visible:outline-solid instead of outline-none/hidden`)
    assert.doesNotMatch(src, /border-\[#64748B\]\//, `${rel} must not use translucent #64748B borders`)
  }
  assert.doesNotMatch(read("components/ui/badge.tsx"), /bg-\[#D91E36\]\/90/, "Destructive badge hover must maintain solid contrast")
  for (const rel of [
    "components/ui/alert-dialog.tsx",
    "components/ui/select.tsx",
    "components/ui/sheet.tsx",
    "components/ui/popover.tsx",
  ]) {
    assert.match(read(rel), /motion-safe:data-\[state=open\]:animate-in/, `${rel} must guard Radix enter animations with motion-safe`)
    assert.match(read(rel), /motion-safe:data-\[state=closed\]:animate-out/, `${rel} must guard Radix exit animations with motion-safe`)
  }

  const wave2aPages = [
    "app/servicios/nuevo/page.tsx",
    "app/servicios/historial/page.tsx",
    "app/configuracion/page.tsx",
    "app/eliminar-cuenta/page.tsx",
    "app/privacidad/page.tsx",
    "app/terminos/page.tsx",
  ]
  for (const rel of wave2aPages) {
    const src = read(rel)
    assert.match(src, /\bpt-24\b/, `${rel} must reserve pt-24 navbar offset`)
    assert.doesNotMatch(
      src,
      /#050810|#00f0ff|#00f2ff|backdrop-blur|bg-slate-950|gradient-brand|glass-input|\bbg-brand\b|border-\[#64748B\]\//i,
      `${rel} must comply with KROVAL v4.5 dual-polarity tokens`
    )
  }
})

test("Wave 2B GPS polish, onboarding form, esperando, and cotizaciones views comply with KROVAL v4.5", () => {
  const gps = read("app/gps/page.tsx")
  assert.match(gps, /\bOrvaLogo\b/)
  assert.doesNotMatch(gps, /Tec360Logo|border-\[#64748B\]\/|divide-\[#64748B\]\//)

  const onboarding = read("components/auth/onboarding-form.tsx")
  assert.doesNotMatch(onboarding, /Bienvenido a Tec360|\boutline-none\b/)

  for (const rel of [
    "app/servicios/[id]/esperando/page.tsx",
    "app/servicios/[id]/cotizaciones/page.tsx",
  ]) {
    const src = read(rel)
    assert.match(src, /\bpt-24\b/, `${rel} must reserve pt-24 navbar offset`)
    assert.match(src, /useReducedMotion/, `${rel} must gate motion with useReducedMotion`)
    assert.doesNotMatch(
      src,
      /#050810|#020408|#080F24|backdrop-blur|\boutline-none\b|Tec360|border-\[#64748B\]\/|opacity-50|text-\[#E9A100\]/i,
      `${rel} must not contain legacy cyber-neon tokens, outline-none, opacity-50, bare text-[#E9A100], or Tec360 copy`
    )
  }
  assert.match(read("app/servicios/[id]/cotizaciones/page.tsx"), /@\/components\/ui\/dialog/)

  const config = read("app/configuracion/page.tsx")
  assert.match(config, /role="tablist"/)
  assert.match(config, /ArrowRight/)
  assert.match(config, /tabIndex=\{activeTab ===/)

  const esperando = read("app/servicios/[id]/esperando/page.tsx")
  assert.match(esperando, /bg-\[#232429\] text-\[#E2E8F0\]/)
  assert.match(esperando, /scale:\s*\(52 \+ i \* 28\) \/ 52/)
  assert.doesNotMatch(esperando, /#94A3B8|rounded-\[4px\]/, "esperando/page.tsx must not use off-palette #94A3B8 or rounded-[4px]")
})

test("Wave 2C servicios hub, service detail console, globals.css cascade, and child components comply with KROVAL v4.5", () => {
  const globals = read("app/globals.css")
  assert.doesNotMatch(globals, /#F8FAFC/i, "globals.css must use on-palette #E8ECF4 instead of #F8FAFC")
  assert.match(globals, /@utility neu-surface-dark/, "globals.css must define @utility neu-surface-dark")
  assert.match(globals, /:where\(&\)\s*\{\s*border:\s*1px solid #64748B;\s*\}/s, "globals.css surface/inset utilities must wrap base border in :where(&)")
  const wrappedNeuBorders = globals.match(/@utility neu-[a-z-]+\s*\{[^}]*:where\(&\)\s*\{\s*border:\s*1px solid #64748B;\s*\}/gs) || []
  assert.equal(wrappedNeuBorders.length, 8, "All 8 @utility neu-* rules in globals.css must wrap base border in :where(&)")
  assert.doesNotMatch(
    globals,
    /@utility neu-[a-z-]+\s*\{[^}]*\n\s{2}border:\s*1px solid #64748B;/s,
    "No @utility neu-* rule in globals.css may declare unwrapped border: 1px solid #64748B at (0,1,0) specificity"
  )
  assert.match(globals, /@media \(forced-colors: active\)[\s\S]*\.neu-surface-dark/, "globals.css forced-colors must include .neu-surface-dark")

  const servicios = read("app/servicios/page.tsx")
  assert.match(servicios, /\bpt-24\b/, "servicios/page.tsx must reserve pt-24 navbar offset")
  assert.match(servicios, /useReducedMotion/, "servicios/page.tsx must gate motion with useReducedMotion")
  assert.match(servicios, /Técnico Certificado KROVAL/)
  assert.doesNotMatch(servicios, /neu-raised-/, "servicios/page.tsx static cards must not use interactive neu-raised-*")
  assert.doesNotMatch(servicios, /\bstopPropagation\b/, "servicios/page.tsx must not nest anchors with stopPropagation hacks")
  assert.doesNotMatch(
    servicios,
    /#0A0F1D|#0B0F19|#080C18|backdrop-blur|bg-slate-950|bg-violet-600|bg-blue-600|bg-emerald-600|bg-rose-600|bg-amber-600|\boutline-none\b|Tec360|text-\[#E9A100\]|border-\[#64748B\]\/|divide-\[#64748B\]\//i,
    "servicios/page.tsx must comply with KROVAL v4.5 tokens and contrast rules"
  )

  const detail = read("app/servicios/[id]/page.tsx")
  assert.match(detail, /top-14 lg:top-16/)
  assert.match(detail, /h-\[calc\(100dvh-3\.5rem\)\] lg:h-\[calc\(100dvh-4rem\)\]/)
  assert.match(detail, /useReducedMotion/, "servicios/[id]/page.tsx must gate motion with useReducedMotion")
  assert.match(detail, /ESPECIALISTA CERTIFICADO KROVAL/)
  assert.match(detail, /Garantía KROVAL/)
  assert.doesNotMatch(detail, /text-\[#5A29E4\]"/, "servicios/[id]/page.tsx must pair text-[#5A29E4] with dark:text-[#E2E8F0] for SC 1.4.11 contrast")
  assert.doesNotMatch(
    detail,
    /backdrop-blur|bg-slate-950|bg-slate-900|bg-violet-600|bg-blue-600|bg-emerald-600|bg-rose-600|bg-amber-500|\boutline-none\b|Tec360|text-\[#E9A100\]|border-\[#64748B\]\/|divide-\[#64748B\]\//i,
    "servicios/[id]/page.tsx must comply with KROVAL v4.5 tokens and contrast rules"
  )
  assert.doesNotMatch(
    detail,
    /🔍|📋|⭐|✅|🧰|📦|🚚/,
    "servicios/[id]/page.tsx must use Lucide icons instead of UI emojis"
  )

  const childComponents = [
    "components/services/fleet-overview-map.tsx",
    "components/services/dispatch-radar-card.tsx",
    "components/services/service-map.tsx",
    "components/services/service-confirmation-modal.tsx",
    "components/PaymentModal.tsx",
    "components/ratings/rating-modal.tsx",
    "components/services/tracking-simulator.tsx",
  ]
  for (const rel of childComponents) {
    const src = read(rel)
    assert.doesNotMatch(
      src,
      /#F8FAFC|#94A3B8|backdrop-blur|\boutline-none\b|Tec360|feDropShadow|bg-slate-900|bg-slate-950|glass-premium|animate-pulse|animate-ping/i,
      `${rel} must comply with KROVAL v4.5 tokens and flat geometry`
    )
    assert.doesNotMatch(
      src,
      /🔍|📋|⭐|✅|🎉|💵|💳|🚗|🧰|📦|🚚/,
      `${rel} must not contain UI emojis`
    )
  }

  assert.match(read("components/services/dispatch-radar-card.tsx"), /useReducedMotion/, "dispatch-radar-card.tsx must respect useReducedMotion")
  assert.match(read("components/services/service-map.tsx"), /prefers-reduced-motion:\s*reduce/, "service-map.tsx must respect prefers-reduced-motion")

  const paymentModal = read("components/PaymentModal.tsx")
  assert.match(paymentModal, /border border-\[#0B0B0D\] dark:border-\[#E2E8F0\]/, "PaymentModal.tsx active violet toggle must have high-contrast perimeter")
  assert.match(paymentModal, /focus-visible:outline-offset-2/, "PaymentModal.tsx toggles must use outside outline-offset-2 focus ring")

  for (const modalRel of [
    "components/services/service-confirmation-modal.tsx",
    "components/PaymentModal.tsx",
    "components/ratings/rating-modal.tsx",
  ]) {
    assert.match(read(modalRel), /@\/components\/ui\/dialog/, `${modalRel} must use @/components/ui/dialog`)
  }
  assert.match(read("components/services/fleet-overview-map.tsx"), /<Button asChild/, "fleet-overview-map.tsx must not nest button inside Link")
})

test("Wave 3A technician listing, quoting, wallet routes and modals comply with KROVAL v4.5", () => {
  const wave3aRoutes = [
    "app/tecnicos/trabajos/page.tsx",
    "app/tecnicos/mis-cotizaciones/page.tsx",
    "app/tecnicos/cotizar/[id]/page.tsx",
    "app/tecnicos/billetera/page.tsx",
  ]
  const wave3aModals = [
    "components/technician/BasicCoursesModal.tsx",
    "components/topup/BreBTopUpModal.tsx",
  ]

  for (const rel of wave3aRoutes) {
    assert.match(read(rel), /\bpt-24\b/, `${rel} must reserve pt-24 navbar offset`)
  }

  for (const rel of [...wave3aRoutes, ...wave3aModals]) {
    const src = read(rel)
    const scrubbed = src.replaceAll("tec360_welcome_bonus_200k_seen", "")
    assert.doesNotMatch(scrubbed, /tec360/i, `${rel} must replace visible Tec360 copy with KROVAL`)
    assert.doesNotMatch(
      src,
      /#020408|#080F24|#0B132B|#0B1736|#94A3B8|#F8FAFC|backdrop-blur|\boutline-none\b|bg-slate-900|bg-slate-950|bg-blue-600|bg-emerald-600|gradient-brand|animate-pulse|animate-ping/i,
      `${rel} must comply with KROVAL v4.5 tokens and motion rules`
    )
    assert.doesNotMatch(
      src,
      /📍|🔧|📹|🔔|🛢️|🛞|🔋|🛑|🚨|🛡️|🧰|🚚|🏢|🔒|✓|🔍|⭐/,
      `${rel} must use Lucide icons instead of UI emojis`
    )
  }

  for (const dialogFile of [
    "app/tecnicos/mis-cotizaciones/page.tsx",
    "app/tecnicos/cotizar/[id]/page.tsx",
    "app/tecnicos/billetera/page.tsx",
    ...wave3aModals,
  ]) {
    assert.match(read(dialogFile), /@\/components\/ui\/dialog/, `${dialogFile} must use @/components/ui/dialog`)
  }

  assert.match(read("app/tecnicos/trabajos/page.tsx"), /<search\b/, "trabajos/page.tsx must wrap filters in <search>")
  assert.match(read("app/tecnicos/billetera/page.tsx"), /<search\b/, "billetera/page.tsx must wrap filters/search in <search>")
  assert.match(read("app/tecnicos/billetera/page.tsx"), /tec360_welcome_bonus_200k_seen/, "billetera/page.tsx must preserve welcome bonus storage key")

  for (const formFile of [
    "app/tecnicos/cotizar/[id]/page.tsx",
    "app/tecnicos/billetera/page.tsx",
    "components/topup/BreBTopUpModal.tsx",
  ]) {
    assert.match(read(formFile), /htmlFor=/, `${formFile} must associate labels via htmlFor`)
  }

  // Round-2 remediation & Wave-2C carry-over checks
  const detail = read("app/servicios/[id]/page.tsx")
  assert.match(
    detail,
    /dark:hover:bg-\[#D91E36\]/,
    "servicios/[id]/page.tsx destructive AlertDialogAction must override dark hover background"
  )
  assert.match(
    detail,
    /dark:text-\[#FFFFFF\]/,
    "servicios/[id]/page.tsx destructive AlertDialogAction must override dark ghost text color"
  )
  assert.match(
    detail,
    /dark:hover:text-\[#FFFFFF\]/,
    "servicios/[id]/page.tsx destructive AlertDialogAction must override dark hover text color"
  )
  assert.doesNotMatch(
    detail,
    /bg-\[#5A29E4\] border border-\[#64748B\]/,
    "servicios/[id]/page.tsx initial avatars on bg-[#5A29E4] must use high-contrast border"
  )

  const cotizar = read("app/tecnicos/cotizar/[id]/page.tsx")
  const cotizarImgs = cotizar.match(/<img\b[^>]*>/g) || []
  assert.equal(cotizarImgs.length, 2, "cotizar/[id]/page.tsx must render both vehicle photo views")
  for (const imgTag of cotizarImgs) {
    assert.match(imgTag, /\bwidth=\{\d+\}/, "cotizar/[id]/page.tsx <img> must set explicit width")
    assert.match(imgTag, /\bheight=\{\d+\}/, "cotizar/[id]/page.tsx <img> must set explicit height")
  }
  assert.match(cotizar, /aspect-\[4\/3\]/, "cotizar/[id]/page.tsx zoom dialog must reserve aspect ratio")

  const breb = read("components/topup/BreBTopUpModal.tsx")
  assert.match(
    breb,
    /tabIndex=\{-1\}[\s\S]*?className="hidden"/,
    "BreBTopUpModal.tsx hidden file input must stay out of Tab order"
  )
  assert.match(
    breb,
    /htmlFor="breb-receipt-trigger"/,
    "BreBTopUpModal.tsx upload label must point to visible focusable trigger button"
  )

  for (const dialogFile of [
    "app/tecnicos/mis-cotizaciones/page.tsx",
    "app/tecnicos/cotizar/[id]/page.tsx",
    "app/tecnicos/billetera/page.tsx",
    ...wave3aModals,
  ]) {
    assert.match(read(dialogFile), /overscroll-contain/, `${dialogFile} dialog must contain overscroll-contain`)
  }

  for (const toggleFile of [
    "app/tecnicos/trabajos/page.tsx",
    "app/tecnicos/billetera/page.tsx",
    "components/topup/BreBTopUpModal.tsx",
  ]) {
    assert.match(
      read(toggleFile),
      /bg-\[#5A29E4\] text-\[#FFFFFF\] border-\[#0B0B0D\] dark:border-\[#E2E8F0\]/,
      `${toggleFile} active violet toggles must use high-contrast perimeter border`
    )
  }

  for (const animatedPage of [
    "app/tecnicos/trabajos/page.tsx",
    "app/tecnicos/mis-cotizaciones/page.tsx",
    "app/tecnicos/cotizar/[id]/page.tsx",
  ]) {
    assert.match(read(animatedPage), /useReducedMotion/, `${animatedPage} must gate motion with useReducedMotion`)
  }

  assert.match(read("app/tecnicos/trabajos/page.tsx"), /min-h-6/, "trabajos/page.tsx radius buttons must satisfy 24px min height")
  assert.match(read("app/tecnicos/mis-cotizaciones/page.tsx"), /Confirmando\.\.\./, "mis-cotizaciones/page.tsx submitting button must keep visible label")
  assert.match(read("components/services/service-map.tsx"), /mapContainerClassName=\{cn\(/, "service-map.tsx GoogleMap must merge className via cn")
})

test("Wave 3B technician dashboard, widgets, public profile, UI primitives, and Wave-3A P2 closures comply with KROVAL v4.5", () => {
  // Wave-3A P2 & Round-2 closures
  for (const rel of [
    "app/tecnicos/trabajos/page.tsx",
    "app/tecnicos/mis-cotizaciones/page.tsx",
    "app/tecnicos/cotizar/[id]/page.tsx",
    "app/tecnicos/dashboard/page.tsx",
    "app/tecnicos/perfil/[id]/page.tsx",
    "app/servicios/[id]/page.tsx",
  ]) {
    assert.match(read(rel), /<main\b/, `${rel} must wrap main content in <main> landmark`)
  }

  const misCot = read("app/tecnicos/mis-cotizaciones/page.tsx")
  assert.match(
    misCot,
    /max-h-\[90vh\] flex flex-col p-0 gap-0 overflow-hidden/,
    "mis-cotizaciones/page.tsx modal must use fixed flex-col dialog frame"
  )
  assert.match(
    misCot,
    /<DialogHeader className="shrink-0 p-5 pr-14/,
    "mis-cotizaciones/page.tsx modal header must be shrink-0 with close button clearance"
  )

  const svcDetail = read("app/servicios/[id]/page.tsx")
  assert.match(svcDetail, /p-4 pr-14 border-b/, "servicios/[id]/page.tsx SheetHeader must clear close button with pr-14")
  assert.match(svcDetail, /p-0 gap-0 flex flex-col/, "servicios/[id]/page.tsx chat SheetContent must pass gap-0")
  assert.match(svcDetail, /SheetHeader className="shrink-0 p-4 pr-14/, "servicios/[id]/page.tsx chat SheetHeader must use shrink-0")
  const minHMatches = svcDetail.match(/min-h-6 py-0\.5/g) || []
  assert.ok(minHMatches.length >= 2, "servicios/[id]/page.tsx phone/profile links must meet 24px target height")
  assert.match(svcDetail, /!isSlideOpen && \(\s*<h1 className="sr-only">/, "servicios/[id]/page.tsx must retain <h1> when drawer is collapsed")
  assert.match(svcDetail, /<h1[^>]*>\s*Error al cargar servicio\s*<\/h1>/, "servicios/[id]/page.tsx error state must promote heading to <h1>")

  // Shared UI primitives & auth wrapper updated for Wave 3B
  const skeletonSrc = read("components/ui/skeleton.tsx")
  assert.match(skeletonSrc, /\brounded-none\b/)
  assert.match(skeletonSrc, /motion-safe:animate-pulse/)
  assert.doesNotMatch(skeletonSrc, /rounded-md|bg-accent/)

  const progressSrc = read("components/ui/progress.tsx")
  assert.match(progressSrc, /\brounded-none\b/)
  assert.match(progressSrc, /value=\{clampedValue\}/, "progress.tsx must forward clampedValue onto ProgressPrimitive.Root")
  assert.match(progressSrc, /bg-\[#5A29E4\]/)
  assert.match(progressSrc, /dark:border-y dark:border-r-2 dark:border-\[#E2E8F0\]/, "progress.tsx dark indicator must expose 3:1+ separator bezel")
  assert.match(progressSrc, /motion-reduce:transition-none/)
  assert.doesNotMatch(progressSrc, /rounded-full|bg-primary/)

  const authSrc = read("lib/auth-context.tsx")
  assert.match(authSrc, /role="status"/, "auth-context.tsx loading fallback must expose role='status'")
  assert.match(authSrc, /motion-safe:animate-spin/, "auth-context.tsx spinner must be gated by motion-safe")
  assert.doesNotMatch(
    authSrc,
    /#1E2028|#94A3B8|#F8FAFC|text-\[#64748B\]|border-\[#64748B\]\/|rounded-full|\bsena\b|border-blue-/i,
    "auth-context.tsx must comply with KROVAL v4.5 loading surface and token rules"
  )

  // Wave-3B pages & components
  for (const rel of [
    "app/tecnicos/dashboard/page.tsx",
    "app/tecnicos/perfil/[id]/page.tsx",
  ]) {
    assert.match(read(rel), /\bpt-24\b/, `${rel} must reserve pt-24 navbar offset`)
  }

  const wave3bFiles = [
    "app/tecnicos/dashboard/page.tsx",
    "app/tecnicos/perfil/[id]/page.tsx",
    "components/technician/demand-hotspots-widget.tsx",
    "components/technician/dispatch-offers-banner.tsx",
    "components/technician/technician-dashboard.tsx",
  ]

  for (const rel of wave3bFiles) {
    const src = read(rel)
    const scrubbed = src.replaceAll("tec360_basic_courses_seen_", "")
    assert.doesNotMatch(scrubbed, /tec360/i, `${rel} must replace visible Tec360 copy with KROVAL`)
    assert.doesNotMatch(
      src,
      /#020408|#080F24|#0B132B|#0B1736|#1E2028|#94A3B8|#F8FAFC|text-\[#64748B\]|border-\[#64748B\]\/|backdrop-blur|\boutline-none\b|bg-slate-|bg-rose-|bg-amber-|bg-blue-|bg-emerald-|bg-gradient-|rounded-2xl|rounded-xl|rounded-full|\bsena\b|animate-pulse|animate-ping|animate-bounce/i,
      `${rel} must comply with KROVAL v4.5 tokens, flat geometry, and reduced motion rules`
    )
    assert.doesNotMatch(
      src,
      /📍|🔧|📹|🔔|🛢️|🛞|🔋|🛑|🚨|🛡️|🧰|🚚|📦|🔩|★/,
      `${rel} must use Lucide icons instead of UI emojis or symbol stars`
    )
  }

  assert.match(read("app/tecnicos/dashboard/page.tsx"), /<h1[^>]*>\s*Acceso Restringido\s*<\/h1>/)
  assert.match(read("app/tecnicos/cotizar/[id]/page.tsx"), /<h1[^>]*>\s*Servicio no disponible\s*<\/h1>/)
  assert.match(
    read("components/technician/dispatch-offers-banner.tsx"),
    /aria-valuenow=\{Math\.min\(60, Math\.max\(0, secondsLeft\)\)\}/,
    "dispatch-offers-banner.tsx progressbar aria-valuenow must be clamped to [0, 60]"
  )

  for (const modalComponent of [
    "components/technician/dispatch-offers-banner.tsx",
    "components/technician/technician-dashboard.tsx",
  ]) {
    const src = read(modalComponent)
    assert.match(src, /@\/components\/ui\/dialog/, `${modalComponent} must use @/components/ui/dialog`)
    assert.match(src, /overscroll-contain/, `${modalComponent} dialogs must contain overscroll-contain`)
    assert.match(src, /aspect-\[4\/3\]/, `${modalComponent} photo lightbox must reserve 4:3 aspect box`)
    const imgs = src.match(/<img\b[^>]*>/gs) || []
    assert.ok(imgs.length >= 1, `${modalComponent} must render typed photo <img> elements`)
    for (const imgTag of imgs) {
      assert.match(imgTag, /\bwidth=\{\d+\}/, `${modalComponent} <img> must declare explicit width`)
      assert.match(imgTag, /\bheight=\{\d+\}/, `${modalComponent} <img> must declare explicit height`)
    }
  }

  for (const motionFile of [
    "components/technician/demand-hotspots-widget.tsx",
    "components/technician/dispatch-offers-banner.tsx",
    "components/technician/technician-dashboard.tsx",
    "app/tecnicos/perfil/[id]/page.tsx",
  ]) {
    assert.match(read(motionFile), /useReducedMotion/, `${motionFile} must gate motion with useReducedMotion`)
  }

  const techDash = read("components/technician/technician-dashboard.tsx")
  assert.match(techDash, /tec360_basic_courses_seen_/, "technician-dashboard.tsx must preserve onboarding storage key")
  assert.match(
    techDash,
    /bg-\[#5A29E4\] text-\[#FFFFFF\] border-\[#0B0B0D\] dark:border-\[#E2E8F0\]/,
    "technician-dashboard.tsx active violet filter toggles must enforce perimeter border"
  )

  for (const loadingHeadingFile of [
    "components/technician/technician-dashboard.tsx",
    "app/tecnicos/perfil/[id]/page.tsx",
    "app/tecnicos/cotizar/[id]/page.tsx",
    "app/servicios/[id]/page.tsx",
  ]) {
    assert.match(read(loadingHeadingFile), /<h1 className="sr-only">/, `${loadingHeadingFile} must expose sr-only <h1> during loading`)
  }
  assert.match(
    read("app/tecnicos/perfil/[id]/page.tsx"),
    /dark:border-y dark:border-r-2 dark:border-\[#E2E8F0\]/,
    "perfil/[id]/page.tsx RatingBar fill must expose high-contrast dark separator bezel"
  )
  assert.match(
    read("app/tecnicos/perfil/[id]/page.tsx"),
    /Math\.min\(100, Math\.max\(0,/,
    "perfil/[id]/page.tsx RatingBar percentage must be clamped to [0, 100]"
  )
  assert.match(
    progressSrc,
    /Math\.min\(100, Math\.max\(0,/,
    "progress.tsx value must be clamped to [0, 100]"
  )

  const offersBanner = read("components/technician/dispatch-offers-banner.tsx")
  assert.match(
    offersBanner,
    /border-y border-r-2 border-\[#0B0B0D\] dark:border-transparent/,
    "dispatch-offers-banner.tsx amber progress bar must enforce dark bezel in light mode"
  )
  assert.match(
    offersBanner,
    /transition-transform duration-1000 motion-reduce:transition-none/,
    "dispatch-offers-banner.tsx countdown bar must animate via transform"
  )
  assert.match(
    offersBanner,
    /role="timer"\s+aria-live="off"/,
    "dispatch-offers-banner.tsx ticking timer must not interrupt assistive tech every second"
  )
})

test("Wave 3C-1 on-site technician suite and Wave-3B P2 closures comply with KROVAL v4.5", () => {
  // Wave-3B P2 closures
  const authSrc = read("lib/auth-context.tsx")
  assert.match(authSrc, /<main\b/, "auth-context.tsx AuthLoadingFallback must render <main> landmark")
  assert.match(
    authSrc,
    /<h1 className="sr-only">Verificando sesión KROVAL<\/h1>/,
    "auth-context.tsx AuthLoadingFallback must include accessible <h1>"
  )
  assert.match(
    read("app/tecnicos/perfil/[id]/page.tsx"),
    /<span className="sr-only">\s*estrellas:\s*<\/span>/,
    "perfil/[id]/page.tsx RatingBar must disambiguate star tier for screen readers"
  )
  assert.match(
    read("app/servicios/[id]/page.tsx"),
    /sm:!max-w-md p-0 gap-0/,
    "servicios/[id]/page.tsx SheetContent must override default sm:max-w-sm width"
  )

  const wave3c1Files = [
    "components/technician/vehicle-inspection-modal.tsx",
    "app/tecnicos/servicio/[id]/ajuste/page.tsx",
    "app/tecnicos/servicio/[id]/incidente/page.tsx",
    "app/tecnicos/servicio/[id]/page.tsx",
  ]

  for (const rel of wave3c1Files) {
    const src = read(rel)
    assert.doesNotMatch(src, /tec360/i, `${rel} must replace all visible Tec360 copy with KROVAL`)
    assert.doesNotMatch(
      src,
      /#020408|#080F24|#1E2028|#94A3B8|#F8FAFC|backdrop-blur|\boutline-none\b|bg-slate-|bg-blue-|bg-emerald-|bg-rose-|bg-amber-|bg-purple-|bg-orange-|bg-gradient-|gradient-brand|rounded-2xl|rounded-xl|rounded-full|animate-pulse|animate-ping|text-\[#64748B\]|border-\[#64748B\]\/|\bsena\b/i,
      `${rel} must comply with KROVAL v4.5 palette, geometry, and motion rules`
    )
    assert.doesNotMatch(
      src,
      /🔍|📋|🔧|⚠️|📍|🛰️|📷|✅|🧭|🗺️|📞|📦|🔩|🧰|🚚|💳|💵|🌐|💰|🚗|⏳|✓/,
      `${rel} must use Lucide icons instead of UI emojis`
    )
  }

  for (const dialogFile of [
    "components/technician/vehicle-inspection-modal.tsx",
    "app/tecnicos/servicio/[id]/page.tsx",
  ]) {
    const src = read(dialogFile)
    assert.match(src, /@\/components\/ui\/dialog/, `${dialogFile} must use Radix Dialog`)
    assert.match(src, /overscroll-contain/, `${dialogFile} dialogs must enforce overscroll-contain`)
    assert.match(src, /useReducedMotion/, `${dialogFile} must gate animations with useReducedMotion`)
  }

  for (const hiddenUploadFile of [
    "app/tecnicos/servicio/[id]/ajuste/page.tsx",
    "app/tecnicos/servicio/[id]/incidente/page.tsx",
    "app/tecnicos/servicio/[id]/page.tsx",
  ]) {
    const src = read(hiddenUploadFile)
    assert.match(src, /tabIndex=\{-1\}/, `${hiddenUploadFile} hidden file input must use tabIndex={-1}`)
    assert.match(src, /<main\b/, `${hiddenUploadFile} must wrap primary content in <main>`)
  }

  for (const routeForm of [
    "app/tecnicos/servicio/[id]/ajuste/page.tsx",
    "app/tecnicos/servicio/[id]/incidente/page.tsx",
  ]) {
    const src = read(routeForm)
    assert.match(src, /\bpt-24\b/, `${routeForm} must reserve pt-24 navbar offset`)
    assert.match(src, /<form\b/, `${routeForm} must use semantic <form>`)
    assert.match(src, /htmlFor=/, `${routeForm} must associate labels via htmlFor`)
  }

  const ajusteSrc = read("app/tecnicos/servicio/[id]/ajuste/page.tsx")
  assert.match(
    ajusteSrc,
    /amount\.replace\(\/\[\^0-9\]\/g,\s*""\)/,
    "ajuste/page.tsx must strip non-digit locale dots/commas before parsing COP amount"
  )

  const inspSrc = read("components/technician/vehicle-inspection-modal.tsx")
  assert.match(inspSrc, /aria-expanded=\{isExpanded\}/, "vehicle-inspection-modal.tsx accordions must expose aria-expanded")
  assert.match(inspSrc, /aria-pressed=\{status ===/, "vehicle-inspection-modal.tsx B/R/M buttons must expose aria-pressed")
  assert.match(inspSrc, /htmlFor="inspection-vehicle-km"/, "vehicle-inspection-modal.tsx KM input must associate Label")

  const techSvcSrc = read("app/tecnicos/servicio/[id]/page.tsx")
  assert.match(techSvcSrc, /top-14 lg:top-16/, "tecnicos/servicio/[id]/page.tsx must match responsive navbar offset")
  assert.match(techSvcSrc, /!isSlideOpen && \(\s*<h1 className="sr-only">/, "tecnicos/servicio/[id]/page.tsx must keep <h1> when drawer is collapsed")
  assert.match(techSvcSrc, /<h1 className="sr-only">Consola del técnico KROVAL<\/h1>/, "tecnicos/servicio/[id]/page.tsx must expose sr-only <h1> while loading")
  assert.match(techSvcSrc, /sm:!max-w-md p-0 gap-0 flex flex-col/, "tecnicos/servicio/[id]/page.tsx chat SheetContent must set desktop width and gap-0")
  assert.doesNotMatch(techSvcSrc, /<a\b[^>]*>\s*<Button\b/s, "tecnicos/servicio/[id]/page.tsx must use <Button asChild><a ...> cleanly")
  const imgs = techSvcSrc.match(/<img\b[^>]*>/gs) || []
  assert.ok(imgs.length >= 3, "tecnicos/servicio/[id]/page.tsx must render photo preview, evidence, and lightbox <img>")
  for (const imgTag of imgs) {
    assert.match(imgTag, /\bwidth=\{\d+\}/, "tecnicos/servicio/[id]/page.tsx <img> must declare explicit width")
    assert.match(imgTag, /\bheight=\{\d+\}/, "tecnicos/servicio/[id]/page.tsx <img> must declare explicit height")
  }

  // Round-2 regression guards
  assert.doesNotMatch(authSrc, /<main\b[^>]*role="status"/, "auth-context.tsx <main> must not override main landmark role with status")
  assert.match(authSrc, /<div\b[^>]*role="status"\s+aria-live="polite"/, "auth-context.tsx must isolate role='status' on inner wrapper")
  assert.match(techSvcSrc, /bottom-14 left-3 sm:left-4/, "tecnicos/servicio/[id]/page.tsx desktop quick-launcher must clear ServiceMap legend")
  assert.doesNotMatch(techSvcSrc, /bottom-5 left-16/, "tecnicos/servicio/[id]/page.tsx must not overlap ServiceMap legend at bottom-5 left-16")
  const forcedDarkOutlineCount = (
    techSvcSrc.match(/bg-\[#16181D\] hover:bg-\[#232429\] border-\[#64748B\] text-\[#E2E8F0\] hover:text-\[#FFFFFF\] focus-visible:outline-\[#E2E8F0\]/g) || []
  ).length
  assert.equal(forcedDarkOutlineCount, 4, "tecnicos/servicio/[id]/page.tsx must set focus-visible:outline-[#E2E8F0] on all 4 forced-dark outline map links")
  assert.match(
    techSvcSrc,
    /bg-\[#16181D\] hover:bg-\[#232429\] border border-\[#64748B\] \$\{pillarTheme\.railClass\} text-\[#E2E8F0\]/,
    "tecnicos/servicio/[id]/page.tsx mobile peek card must use forced-dark surface and pillarTheme.railClass"
  )
  assert.match(techSvcSrc, /<form\s+onSubmit=\{[\s\S]*?handleConfirmCashPayment[\s\S]*?type="submit"/, "tecnicos/servicio/[id]/page.tsx cash payment dialog must submit via semantic <form>")
  assert.equal((ajusteSrc.match(/id="ajuste-evidence-trigger"/g) || []).length, 2, "ajuste/page.tsx must keep #ajuste-evidence-trigger mounted in both file states")
  const incSrc = read("app/tecnicos/servicio/[id]/incidente/page.tsx")
  assert.equal((incSrc.match(/id="incidente-evidence-trigger"/g) || []).length, 2, "incidente/page.tsx must keep #incidente-evidence-trigger mounted in both file states")

  // Round-3 regression guards (SC 2.5.3 Label in Name, forced-dark Badge polarity, mobile clearances & button wrapping)
  assert.match(
    techSvcSrc,
    /<Badge\s+variant="secondary"\s+className="hidden sm:inline-flex bg-\[#232429\] text-\[#E2E8F0\] border-\[#64748B\]"/,
    "tecnicos/servicio/[id]/page.tsx Ver Consola must nest forced-dark secondary Badge"
  )
  assert.match(techSvcSrc, /<span className="sm:hidden">Radar<\/span>/, "tecnicos/servicio/[id]/page.tsx must abbreviate top-left back button on mobile")
  assert.match(techSvcSrc, /<span className="sm:hidden">Consola<\/span>/, "tecnicos/servicio/[id]/page.tsx must abbreviate top-right console button on mobile")
  assert.match(techSvcSrc, /grid-cols-1 sm:grid-cols-2/, "tecnicos/servicio/[id]/page.tsx secondary action buttons must stack cleanly on mobile")
  assert.ok(
    (techSvcSrc.match(/whitespace-normal text-center h-auto/g) || []).length >= 8,
    "tecnicos/servicio/[id]/page.tsx long drawer buttons must wrap safely on narrow screens"
  )
  assert.match(techSvcSrc, /legendClassName=\{!isSlideOpen \? "bottom-32 sm:bottom-4" : undefined\}/, "tecnicos/servicio/[id]/page.tsx must clear mobile peek bar above ServiceMap legend")

  const clientSvcSrc = read("app/servicios/[id]/page.tsx")
  assert.match(clientSvcSrc, /whitespace-normal text-center h-auto min-h-10 py-2/, "servicios/[id]/page.tsx long completion CTA must wrap safely on mobile")
  assert.match(clientSvcSrc, /legendClassName=\{!isSlideOpen \? "bottom-24 sm:bottom-4" : undefined\}/, "servicios/[id]/page.tsx must clear mobile peek bar above ServiceMap legend")

  const serviceMapSrc = read("components/services/service-map.tsx")
  assert.match(serviceMapSrc, /legendClassName\?: string[\s\S]*cn\(\s*"absolute bottom-4 left-3 sm:left-4 z-10[\s\S]*legendClassName\s*\)/, "service-map.tsx must support configurable legendClassName")

  assert.match(ajusteSrc, /aria-label="Tomar foto o seleccionar archivo de evidencia"/, "ajuste/page.tsx empty evidence button must preserve visible name prefix (SC 2.5.3)")
  assert.match(ajusteSrc, /aria-label="Cambiar fotografía de evidencia"/, "ajuste/page.tsx replace evidence button must preserve visible name prefix (SC 2.5.3)")
  assert.match(incSrc, /aria-label="Tomar foto de evidencia"/, "incidente/page.tsx empty evidence button must preserve visible name prefix (SC 2.5.3)")
  assert.match(incSrc, /aria-label="Cambiar fotografía de evidencia"/, "incidente/page.tsx replace evidence button must preserve visible name prefix (SC 2.5.3)")

  const perfilSrc = read("app/tecnicos/perfil/[id]/page.tsx")
  for (const [label, src] of [
    ["tecnicos/servicio/[id]/page.tsx", techSvcSrc],
    ["servicios/[id]/page.tsx", clientSvcSrc],
    ["tecnicos/perfil/[id]/page.tsx", perfilSrc],
  ]) {
    assert.doesNotMatch(
      src,
      /role="status"[^>]*>\s*<h1\b|aria-live="polite"[^>]*>\s*<h1\b/s,
      `${label} loading fallback must not nest <h1> inside role='status' live region`
    )
  }

  // Round-4 regression guards (drawer header pill truncation, DIAN & inspection CTA wrapping, odometer reflow, HUD 2x2 mobile)
  assert.doesNotMatch(
    techSvcSrc,
    /<Badge variant=\{pillarTheme\.badgeVariant\}>/,
    "tecnicos/servicio/[id]/page.tsx drawer header must render truncatable mono label instead of overflowing pillar <Badge>"
  )
  assert.match(
    techSvcSrc,
    /<div className="min-w-0 overflow-hidden">/,
    "tecnicos/servicio/[id]/page.tsx drawer header text column must enforce overflow-hidden"
  )
  assert.equal(
    (techSvcSrc.match(/grid-cols-1 sm:grid-cols-2 gap-2/g) || []).length,
    3,
    "tecnicos/servicio/[id]/page.tsx must stack DIAN and secondary CTA button rows on mobile"
  )
  assert.ok(
    (techSvcSrc.match(/whitespace-normal text-center h-auto/g) || []).length >= 15,
    "tecnicos/servicio/[id]/page.tsx must wrap all long drawer & DIAN buttons cleanly on narrow screens"
  )

  assert.match(clientSvcSrc, /bottom-14 left-4 z-20 max-w-xs/, "servicios/[id]/page.tsx dev TrackingSimulator must clear ServiceMap legend")
  assert.match(clientSvcSrc, /grid-cols-2 sm:grid-cols-4 gap-px bg-\[#64748B\]/, "servicios/[id]/page.tsx KPI HUD must reflow 2x2 on narrow mobile")
  assert.match(clientSvcSrc, /estimated_price[\s\S]{0,120}\btruncate\b|className="text-xs font-mono font-bold text-\[#0B0B0D\] dark:text-\[#E2E8F0\] truncate tabular-telemetry"/, "servicios/[id]/page.tsx KPI HUD price cell must truncate cleanly")
  assert.match(clientSvcSrc, /grid-cols-1 sm:grid-cols-2 gap-2 pt-1/, "servicios/[id]/page.tsx DIAN button row must stack on mobile")
  assert.ok(
    (clientSvcSrc.match(/whitespace-normal text-center h-auto/g) || []).length >= 4,
    "servicios/[id]/page.tsx inspection, completion, and DIAN buttons must wrap safely on narrow screens"
  )

  assert.match(inspSrc, /flex-col sm:flex-row sm:items-center/, "vehicle-inspection-modal.tsx odometer row must stack vertically on narrow viewports")
  assert.match(inspSrc, /id="inspection-vehicle-km"[\s\S]*w-full sm:w-36/, "vehicle-inspection-modal.tsx odometer input must fill full width on mobile")

  // Round-5 regression guards (360px modal footers, tech 2x2 KPI HUD, inspection/ajuste/incidente CTAs, client DIAN header wrap, ReviewCard dividers)
  assert.match(
    techSvcSrc,
    /grid-cols-2 sm:grid-cols-4 gap-px bg-\[#64748B\]/,
    "tecnicos/servicio/[id]/page.tsx KPI HUD must reflow 2x2 on narrow mobile"
  )
  assert.doesNotMatch(
    techSvcSrc,
    /grid-cols-4 divide-x/,
    "tecnicos/servicio/[id]/page.tsx must not squeeze 4 HUD columns horizontally on 360px"
  )
  assert.equal(
    (techSvcSrc.match(/flex-col-reverse sm:flex-row gap-3/g) || []).length,
    2,
    "tecnicos/servicio/[id]/page.tsx PhotoRequiredModal and Cash Payment modal footers must stack on mobile"
  )
  assert.ok(
    (techSvcSrc.match(/whitespace-normal text-center h-auto/g) || []).length >= 19,
    "tecnicos/servicio/[id]/page.tsx must wrap all modal, drawer, and DIAN CTA labels cleanly on 360px"
  )

  assert.match(
    inspSrc,
    /flex-col-reverse sm:flex-row gap-3/,
    "vehicle-inspection-modal.tsx footer must stack Cancelar below Enviar al Cliente on 360px"
  )
  assert.ok(
    (inspSrc.match(/whitespace-normal text-center h-auto/g) || []).length >= 3,
    "vehicle-inspection-modal.tsx CTA and footer controls must wrap cleanly on 360px"
  )

  assert.match(
    ajusteSrc,
    /whitespace-normal text-center h-auto min-h-11 py-2/,
    "ajuste/page.tsx submit CTA must wrap cleanly at 360px"
  )
  assert.match(
    incSrc,
    /whitespace-normal text-center h-auto min-h-11 py-2/,
    "incidente/page.tsx submit CTA must wrap cleanly at 360px"
  )

  assert.match(
    clientSvcSrc,
    /flex flex-wrap items-center justify-between gap-2[\s\S]*flex flex-wrap items-center gap-1\.5/,
    "servicios/[id]/page.tsx DIAN invoice header must wrap safely on 360px"
  )

  assert.match(
    perfilSrc,
    /<motion\.div[\s\S]*className="border-b border-\[#64748B\] last:border-0"/,
    "tecnicos/perfil/[id]/page.tsx ReviewCard divider must sit on the mapped <motion.div> wrapper"
  )
  assert.match(
    perfilSrc,
    /function ReviewCard\([\s\S]{0,80}\)\s*\{\s*return\s*\(\s*<div className="py-4 font-mono text-xs">/,
    "tecnicos/perfil/[id]/page.tsx ReviewCard must not apply last:border-0 to its own root div"
  )
})

test("Wave 3C-2 workshop dashboard and Wave-3C-1 P2 header closures comply with KROVAL v4.5", () => {
  const techSvcSrc = read("app/tecnicos/servicio/[id]/page.tsx")
  assert.match(
    techSvcSrc,
    /\{\/\* Factura Comisión DIAN Técnico \*\/\}[\s\S]{0,350}flex flex-wrap items-center justify-between gap-2[\s\S]{0,600}Factura DIAN Comisión[\s\S]{0,220}N°/,
    "tecnicos/servicio/[id]/page.tsx Factura DIAN Comisión header must wrap with N° on second line"
  )
  assert.match(
    techSvcSrc,
    /\{\/\* Factura Electrónica Cliente DIAN \*\/\}[\s\S]{0,350}flex flex-wrap items-center justify-between gap-2[\s\S]{0,600}Factura DIAN Cliente[\s\S]{0,220}N°/,
    "tecnicos/servicio/[id]/page.tsx Factura DIAN Cliente header must wrap with N° on second line"
  )

  const clientSvcSrc = read("app/servicios/[id]/page.tsx")
  assert.match(
    clientSvcSrc,
    /\{\/\* Garantía de Servicio \(30 Días\) \*\/\}[\s\S]{0,600}flex flex-wrap items-center justify-between gap-2[\s\S]{0,600}Garantía KROVAL \(30 Días\)[\s\S]{0,600}shrink-0/,
    "servicios/[id]/page.tsx Garantía KROVAL header must enforce flex-wrap and shrink-0 badge"
  )

  const tallerSrc = read("app/taller/dashboard/page.tsx")
  assert.doesNotMatch(
    tallerSrc,
    /tec360|\bsena\b|Sparkles|confirm\(|:\s*any\b/i,
    "taller/dashboard/page.tsx must replace Tec360/Sparkles/window.confirm/any types"
  )
  assert.doesNotMatch(
    tallerSrc,
    /#050810|#0B0F19|#111827|#081226|#071A1E|bg-cyan-|bg-emerald-|bg-slate-|bg-violet-|bg-rose-|bg-amber-|bg-gradient-|backdrop-blur|rounded-3xl|rounded-2xl|rounded-xl|rounded-full|\boutline-none\b|text-\[#64748B\]|📍|✓/,
    "taller/dashboard/page.tsx must enforce strict KROVAL v4.5 tokens, geometry, and icon discipline"
  )
  assert.match(tallerSrc, /<main\b[^>]*\bpt-24\b/, "taller/dashboard/page.tsx must use <main> with pt-24 navbar offset")
  assert.doesNotMatch(
    tallerSrc,
    /role="status"[^>]*>\s*<h1\b|aria-live="polite"[^>]*>\s*<h1\b/s,
    "taller/dashboard/page.tsx loading state must keep <h1> outside role='status'"
  )
  assert.match(tallerSrc, /@\/components\/ui\/tabs/, "taller/dashboard/page.tsx must use Radix Tabs")
  assert.match(tallerSrc, /overflow-x-auto justify-start flex-nowrap/, "taller/dashboard/page.tsx TabsList must keep tabs on a single horizontal row")
  assert.match(tallerSrc, /data-\[state=active\]:after:border-b-\[3px\]/, "taller/dashboard/page.tsx TabsTrigger must indicate active tab via border underline")
  assert.match(tallerSrc, /@\/components\/ui\/dialog/, "taller/dashboard/page.tsx must use Radix Dialog")
  assert.match(tallerSrc, /@\/components\/ui\/alert-dialog/, "taller/dashboard/page.tsx must use Radix AlertDialog for unlink confirmation")
  assert.match(tallerSrc, /@\/components\/ui\/checkbox/, "taller/dashboard/page.tsx must use Radix Checkbox")
  assert.ok((tallerSrc.match(/overscroll-contain/g) || []).length >= 2, "taller/dashboard/page.tsx modals must enforce overscroll-contain")
  assert.ok((tallerSrc.match(/\bpr-14\b/g) || []).length >= 2, "taller/dashboard/page.tsx modal headers must clear close button with pr-14")
  assert.ok((tallerSrc.match(/flex-col-reverse sm:flex-row gap-3/g) || []).length >= 2, "taller/dashboard/page.tsx modal footers must stack cleanly on 360px")
  assert.ok((tallerSrc.match(/whitespace-normal text-center h-auto/g) || []).length >= 9, "taller/dashboard/page.tsx CTA buttons must wrap safely on narrow screens")
  assert.match(tallerSrc, /role="progressbar"[\s\S]*translateX\(-/, "taller/dashboard/page.tsx quota meter must expose progressbar ARIA and compositor translateX")
  assert.match(tallerSrc, /tabular-telemetry/, "taller/dashboard/page.tsx must enforce tabular-telemetry on financial metrics")
  assert.match(tallerSrc, /inputMode="numeric"/, "taller/dashboard/page.tsx COP quota inputs must use numeric inputMode")
  assert.match(tallerSrc, /grid-cols-2 sm:grid-cols-4 gap-px bg-\[#64748B\]/, "taller/dashboard/page.tsx wallet metrics bar must reflow 2x2 on narrow mobile")

  // Round-2 regression guards (modal-scoped role="alert" errors, alert-dialog twMerge, role i18n, forced-colors meter edge)
  const alertDialogSrc = read("components/ui/alert-dialog.tsx")
  assert.equal(
    (alertDialogSrc.match(/<Button variant=\{variant\} size=\{size\} className=\{className\} asChild>/g) || []).length,
    2,
    "alert-dialog.tsx AlertDialogAction & AlertDialogCancel must forward className through <Button> so tailwind-merge deduplicates classes"
  )
  assert.match(tallerSrc, /\{memberModalError && \(\s*<div\s+role="alert"/, "taller/dashboard/page.tsx Add Member Dialog must render inline role='alert' error")
  assert.match(tallerSrc, /\{quotaModalError && \(\s*<div\s+role="alert"/, "taller/dashboard/page.tsx Quota Dialog must render inline role='alert' error")
  assert.match(tallerSrc, /\{removeModalError && \(\s*<div\s+role="alert"/, "taller/dashboard/page.tsx Remove Member AlertDialog must render inline role='alert' error")
  assert.match(tallerSrc, /Coordinador \/ Manager[\s\S]{0,80}Técnico Operativo/, "taller/dashboard/page.tsx header role badge must localize manager and technician roles")
  assert.match(tallerSrc, /forced-colors:border-r-2 forced-colors:border-\[Highlight\] dark:forced-colors:border-\[Highlight\]/, "taller/dashboard/page.tsx progressbar fill must retain Highlight edge across Light and Dark Forced Colors mode")
  assert.equal((tallerSrc.match(/text-base md:text-xs/g) || []).length, 2, "taller/dashboard/page.tsx selects must use text-base md:text-xs to prevent mobile auto-zoom")
  assert.match(tallerSrc, /id="quota-amount-cop"[\s\S]{0,450}text-base md:text-sm/, "taller/dashboard/page.tsx COP input must keep 16px mobile floor (text-base md:text-sm)")
  assert.match(tallerSrc, /<AlertDialogContent className="rounded-none max-h-\[90vh\] overflow-y-auto overscroll-contain">/, "taller/dashboard/page.tsx AlertDialogContent must constrain height and contain overscroll")
})

test("Wave 4A KROVAL Academia (/escuela/**) complies with KROVAL v4.5, WCAG 2.2, and mobile 360px", () => {
  const wave4aAllFiles = [
    "app/escuela/layout.tsx",
    "app/escuela/page.tsx",
    "app/escuela/verificar/page.tsx",
    "app/escuela/[slug]/page.tsx",
    "app/escuela/[slug]/leccion/[lessonSlug]/page.tsx",
    "app/escuela/[slug]/quiz/page.tsx",
  ]

  for (const rel of wave4aAllFiles) {
    const src = read(rel)
    assert.doesNotMatch(
      src,
      /tec360|escuela tec|\bsena\b|Sparkles|estándar militar|estándar de oro|validación satelital|alert\(|:\s*any\b/i,
      `${rel} must enforce KROVAL Academia copy, no Sparkles/alert/any`
    )
    assert.doesNotMatch(
      src,
      /#020408|#080F24|#0B132B|#0B1736|#1E2028|#94A3B8|#F8FAFC|text-\[#64748B\]|border-\[#64748B\]\/|backdrop-blur|\boutline-none\b|bg-slate-|bg-rose-|bg-amber-|bg-blue-|bg-emerald-|bg-purple-|bg-orange-|bg-gradient-|rounded-3xl|rounded-2xl|rounded-xl|rounded-full|animate-pulse|animate-ping|animate-bounce/i,
      `${rel} must comply with KROVAL v4.5 palette, flat geometry, and reduced motion rules`
    )
    assert.doesNotMatch(
      src,
      /<(?:Link|a)\b[^>]*>\s*<Button\b/s,
      `${rel} must use <Button asChild> cleanly without nesting Button inside Link/a`
    )
  }

  const wave4aPages = wave4aAllFiles.slice(1)
  for (const rel of wave4aPages) {
    const src = read(rel)
    assert.match(src, /<main\b[^>]*\bpt-24\b/, `${rel} must use <main> with pt-24 navbar offset`)
    assert.doesNotMatch(
      src,
      /role="status"[^>]*>\s*<h1\b|aria-live="polite"[^>]*>\s*<h1\b/s,
      `${rel} loading state must keep <h1> outside role='status'`
    )
  }

  for (const imgFile of ["app/escuela/page.tsx", "app/escuela/[slug]/page.tsx"]) {
    const src = read(imgFile)
    const imgs = src.match(/<img\b[^>]*>/gs) || []
    assert.ok(imgs.length >= 1, `${imgFile} must render typed course thumbnail <img>`)
    for (const imgTag of imgs) {
      assert.match(imgTag, /\bwidth=\{\d+\}/, `${imgFile} <img> must declare explicit width`)
      assert.match(imgTag, /\bheight=\{\d+\}/, `${imgFile} <img> must declare explicit height`)
    }
  }

  for (const progressFile of [
    "app/escuela/page.tsx",
    "app/escuela/[slug]/page.tsx",
    "app/escuela/[slug]/leccion/[lessonSlug]/page.tsx",
    "app/escuela/[slug]/quiz/page.tsx",
  ]) {
    const src = read(progressFile)
    assert.match(
      src,
      /role="progressbar"[\s\S]*translateX\(-/,
      `${progressFile} progressbar must expose ARIA attributes and compositor translateX`
    )
    assert.match(
      src,
      /forced-colors:border-r-2 forced-colors:border-\[Highlight\] dark:forced-colors:border-\[Highlight\]/,
      `${progressFile} progressbar fill must retain Highlight edge across Light and Dark Forced Colors mode`
    )
  }

  for (const motionFile of [
    "app/escuela/page.tsx",
    "app/escuela/verificar/page.tsx",
    "app/escuela/[slug]/leccion/[lessonSlug]/page.tsx",
    "app/escuela/[slug]/quiz/page.tsx",
  ]) {
    assert.match(read(motionFile), /useReducedMotion/, `${motionFile} must gate motion with useReducedMotion`)
  }

  const catalogSrc = read("app/escuela/page.tsx")
  assert.match(catalogSrc, /id="escuela-search"[\s\S]{0,250}text-base md:text-sm/, "escuela/page.tsx search input must keep 16px mobile floor")
  assert.match(catalogSrc, /<aside\s+aria-label="Perfil del técnico"/, "escuela/page.tsx profile aside must expose aria-label")
  assert.match(catalogSrc, /<search className="relative flex-1 max-w-md">/, "escuela/page.tsx catalog search must use <search> landmark")

  const layoutSrc = read("app/escuela/layout.tsx")
  assert.match(layoutSrc, /title:\s*"KROVAL Academia y Certificaciones"/, "escuela/layout.tsx must avoid duplicating root '| KROVAL' template suffix")

  const verifySrc = read("app/escuela/verificar/page.tsx")
  assert.match(verifySrc, /id="certificate-code-input"[\s\S]{0,250}text-base md:text-sm/, "escuela/verificar/page.tsx code input must keep 16px mobile floor")
  assert.doesNotMatch(verifySrc, /<h3\b/, "escuela/verificar/page.tsx must not skip h1 -> h3 heading levels")
  assert.match(verifySrc, /api\.courses\.getCertificateDownloadUrl\(/, "escuela/verificar/page.tsx must normalize certificate PDF URL")

  const courseDetailSrc = read("app/escuela/[slug]/page.tsx")
  assert.match(courseDetailSrc, /api\.courses\.getCertificateDownloadUrl\(/, "escuela/[slug]/page.tsx must normalize certificate PDF URL")

  const lessonSrc = read("app/escuela/[slug]/leccion/[lessonSlug]/page.tsx")
  assert.match(lessonSrc, /@\/components\/ui\/sheet/, "escuela/[slug]/leccion/[lessonSlug]/page.tsx must use Radix Sheet")
  assert.match(lessonSrc, /overscroll-contain/, "escuela/[slug]/leccion/[lessonSlug]/page.tsx Sheet must contain overscroll-contain")
  assert.match(lessonSrc, /<SheetHeader className="p-4 pr-14 border-b border-\[#64748B\] shrink-0">/, "escuela/[slug]/leccion/[lessonSlug]/page.tsx SheetHeader must clear close button with pr-14 and set shrink-0")
  assert.match(lessonSrc, /<p className="font-bold text-\[#E2E8F0\] text-base">Guía Práctica sin Video<\/p>/, "escuela/[slug]/leccion/[lessonSlug]/page.tsx non-video placeholder must not place <h2> before <h1>")

  const quizSrc = read("app/escuela/[slug]/quiz/page.tsx")
  assert.match(quizSrc, /<form\b/, "escuela/[slug]/quiz/page.tsx must wrap evaluation in <form>")
  assert.match(quizSrc, /border border-\[#64748B\] bg-\[#FFFFFF\] dark:bg-\[#16181D\] p-5 md:p-7"\s*>\s*<fieldset className="min-w-0 border-0 p-0 m-0 space-y-4">/, "escuela/[slug]/quiz/page.tsx must keep border/padding on outer div around borderless <fieldset>")
  assert.match(quizSrc, /<fieldset[\s\S]*<legend\b/, "escuela/[slug]/quiz/page.tsx must group radio options in <fieldset>/<legend>")
  assert.match(quizSrc, /type="radio"[\s\S]{0,600}accent-\[#5A29E4\]/, "escuela/[slug]/quiz/page.tsx must use native radio controls with accent-[#5A29E4]")
  assert.match(quizSrc, /<h1[^>]*>\s*Rigor Técnico 100% no alcanzado\s*<\/h1>/, "escuela/[slug]/quiz/page.tsx fail state must render <h1>")
  assert.match(quizSrc, /api\.courses\.getCertificateDownloadUrl\(/, "escuela/[slug]/quiz/page.tsx must normalize certificate PDF URL")
})

test("Wave 4B-1 Admin Core and Wave-4A P2 closures comply with KROVAL v4.5, WCAG 2.2, and 360px", () => {
  // Wave-4A P2 closures
  const apiSrc = read("lib/api.ts")
  assert.match(
    apiSrc,
    /verifyCertificate:\s*async\s*\(code:\s*string\)\s*=>[\s\S]{0,450}base === "\/api"\s*\?\s*`\/api\/courses\/certificates\/\$\{encoded\}`/,
    "api.ts verifyCertificate must normalize base === '/api' and encode certificate code"
  )
  const quizSrc = read("app/escuela/[slug]/quiz/page.tsx")
  assert.match(
    quizSrc,
    /questions\.length === 0\s*\?\s*"Esta evaluación aún no tiene preguntas disponibles\."/,
    "escuela/[slug]/quiz/page.tsx must render an explicit empty-quiz message when questions.length === 0"
  )

  const wave4b1Files = [
    "app/admin/layout.tsx",
    "app/admin/page.tsx",
    "components/admin/dispatch-telemetry-panel.tsx",
    "app/admin/verificaciones/page.tsx",
    "app/admin/usuarios/page.tsx",
  ]

  for (const rel of wave4b1Files) {
    const src = read(rel)
    const scrubbed = src.replaceAll("@/components/brand/tec360-logo", "")
    assert.doesNotMatch(
      scrubbed,
      /tec360|\bsena\b|Sparkles|:\s*any\b/i,
      `${rel} must enforce KROVAL Admin branding and zero any/Sparkles`
    )
    assert.doesNotMatch(
      src,
      /#020408|#050810|#060B1A|#070D1E|#080F24|#0B132B|#0B1736|#200A14|#241908|#1E2028|#94A3B8|#F8FAFC|text-\[#64748B\]|border-\[#64748B\]\/|backdrop-blur|\boutline-none\b|bg-slate-|bg-rose-|bg-amber-|bg-blue-|bg-emerald-|bg-cyan-|bg-purple-|bg-orange-|bg-gradient-|rounded-3xl|rounded-2xl|rounded-xl|rounded-full|animate-pulse|animate-ping|animate-bounce/i,
      `${rel} must comply with KROVAL v4.5 palette, flat geometry, and reduced motion rules`
    )
    assert.doesNotMatch(
      src,
      /🛰️|👤|🧾|🚨|🧰|🔒|✓|★/,
      `${rel} must use Lucide icons instead of UI emojis`
    )
    assert.doesNotMatch(
      src,
      /<(?:Link|a)\b[^>]*>\s*<Button\b/s,
      `${rel} must use <Button asChild> cleanly without nesting Button inside Link/a`
    )
  }

  const adminLayoutSrc = read("app/admin/layout.tsx")
  assert.match(adminLayoutSrc, /h-\[calc\(100dvh-3\.5rem-1px\)\] lg:h-\[calc\(100dvh-4rem-1px\)\]/, "admin/layout.tsx must fit remaining viewport below sticky Navbar")
  assert.doesNotMatch(adminLayoutSrc, /\bpt-14 lg:pt-16\b/, "admin/layout.tsx must not double-offset sticky Navbar with pt-14 lg:pt-16")
  assert.match(adminLayoutSrc, /<aside\s+aria-label="Navegación administrativa"/, "admin/layout.tsx desktop sidebar must expose aria-label")
  assert.match(adminLayoutSrc, /@\/components\/ui\/sheet/, "admin/layout.tsx must use Radix Sheet for mobile admin navigation")
  assert.match(adminLayoutSrc, /@\/components\/ui\/popover/, "admin/layout.tsx must use Radix Popover for operational alerts")
  assert.match(adminLayoutSrc, /overscroll-contain/, "admin/layout.tsx mobile drawer must contain overscroll")
  assert.match(adminLayoutSrc, /\bpr-14\b/, "admin/layout.tsx SheetHeader must clear close button with pr-14")
  assert.match(adminLayoutSrc, /id="admin-global-search"[\s\S]{0,650}text-base md:text-sm/, "admin/layout.tsx global search must keep 16px mobile font floor")
  assert.match(adminLayoutSrc, /aria-expanded=\{isSearchMenuOpen\}/, "admin/layout.tsx search input must expose aria-expanded")
  assert.match(adminLayoutSrc, /e\.currentTarget\.contains\(e\.relatedTarget\)/, "admin/layout.tsx search container must keep suggestions focusable on Tab")
  assert.match(adminLayoutSrc, /onClick=\{\(\) => handleGlobalSearch\("servicios"\)\}/, "admin/layout.tsx suggestion buttons must activate cleanly via onClick")
  assert.match(adminLayoutSrc, /id="admin-mobile-search"/, "admin/layout.tsx mobile Sheet drawer must surface global search below sm")
  assert.match(adminLayoutSrc, /dark:hover:bg-\[#D91E36\] dark:hover:text-\[#FFFFFF\]/, "admin/layout.tsx logout button must override ghost hover in dark mode")
  assert.equal(
    (adminLayoutSrc.match(/<OrvaLogo size="sm" tone="adaptive" badgeLabel="ADMIN CONSOLE" \/>/g) || []).length,
    2,
    "admin/layout.tsx desktop sidebar and mobile drawer must set tone='adaptive' on OrvaLogo"
  )
  assert.match(adminLayoutSrc, /aria-label="Ir a resultados de búsqueda global"/, "admin/layout.tsx 'Ir' button must satisfy SC 2.5.3 Label in Name")
  assert.match(adminLayoutSrc, /min-h-6 min-w-6/, "admin/layout.tsx 'Ir' button must satisfy SC 2.5.8 24px minimum target size")
  assert.match(adminLayoutSrc, /role="listbox"\s+aria-label="Secciones sugeridas"/, "admin/layout.tsx search menu must expose role='listbox'")
  assert.equal((adminLayoutSrc.match(/role="option"/g) || []).length, 3, "admin/layout.tsx search suggestions must expose role='option'")

  const adminOverviewSrc = read("app/admin/page.tsx")
  assert.match(adminOverviewSrc, /<h1 className="sr-only">Panel Administrativo KROVAL<\/h1>/, "admin/page.tsx loading state must expose sr-only <h1> outside status")
  assert.doesNotMatch(adminOverviewSrc, /role="status"[^>]*>\s*<h1\b|aria-live="polite"[^>]*>\s*<h1\b/s, "admin/page.tsx must keep <h1> outside live region")
  assert.match(adminOverviewSrc, /orva_reporte_ejecutivo_/, "admin/page.tsx CSV export must use KROVAL filename")
  assert.match(adminOverviewSrc, /tabIndex=\{0\}\s+role="region"\s+aria-label=\{`Gráfica semanal/, "admin/page.tsx weekly chart must be focusable role='region' for 360px keyboard scrolling")
  assert.doesNotMatch(adminOverviewSrc, /text-\[#D91E36\] dark:text-\[#E2E8F0\]/, "admin/page.tsx must not render #D91E36 text over #E8ECF4 inset card")

  const telemetrySrc = read("components/admin/dispatch-telemetry-panel.tsx")
  assert.doesNotMatch(telemetrySrc, /<h[45]\b/, "dispatch-telemetry-panel.tsx must not skip heading levels to h4/h5")
  assert.match(telemetrySrc, /role="progressbar"[\s\S]*translateX\(-/, "dispatch-telemetry-panel.tsx wave funnel must expose progressbar ARIA and translateX")
  assert.match(
    telemetrySrc,
    /forced-colors:border-r-2 forced-colors:border-\[Highlight\] dark:forced-colors:border-\[Highlight\]/,
    "dispatch-telemetry-panel.tsx funnel bars must retain Highlight edge across Light/Dark Forced Colors"
  )

  const verifSrc = read("app/admin/verificaciones/page.tsx")
  assert.match(verifSrc, /aria-pressed=\{isSelected\}/, "admin/verificaciones/page.tsx queue items must use native buttons with aria-pressed")
  assert.match(verifSrc, /id="verif-search"[\s\S]{0,450}text-base md:text-sm/, "admin/verificaciones/page.tsx search input must keep 16px mobile floor")
  assert.match(verifSrc, /htmlFor="verif-rejection-reason"/, "admin/verificaciones/page.tsx rejection textarea must associate label")
  assert.match(verifSrc, /id="verif-rejection-reason"[\s\S]{0,450}text-base md:text-sm/, "admin/verificaciones/page.tsx textarea must keep 16px mobile floor")
  assert.match(verifSrc, /doc\.document_url\?\.toLowerCase\(\)\.endsWith\("\.pdf"\)/, "admin/verificaciones/page.tsx must detect private PDF documents before blob fallback")
  const verifImgs = verifSrc.match(/<img\b[^>]*>/gs) || []
  assert.ok(verifImgs.length >= 1, "admin/verificaciones/page.tsx must render typed document <img>")
  for (const imgTag of verifImgs) {
    assert.match(imgTag, /\bwidth=\{\d+\}/, "admin/verificaciones/page.tsx <img> must declare explicit width")
    assert.match(imgTag, /\bheight=\{\d+\}/, "admin/verificaciones/page.tsx <img> must declare explicit height")
  }

  const usersSrc = read("app/admin/usuarios/page.tsx")
  assert.match(usersSrc, /id="admin-users-search"[\s\S]{0,450}text-base md:text-sm/, "admin/usuarios/page.tsx search input must keep 16px mobile floor")
  assert.match(usersSrc, /text-base md:text-xs/, "admin/usuarios/page.tsx role <select> must keep 16px mobile floor")
  assert.match(usersSrc, /role="region"\s+aria-labelledby="admin-users-table-caption"/, "admin/usuarios/page.tsx table wrapper must expose focusable named region")
  assert.match(usersSrc, /<caption id="admin-users-table-caption" className="sr-only">/, "admin/usuarios/page.tsx table must provide accessible caption")
  assert.match(usersSrc, /<th scope="row"/, "admin/usuarios/page.tsx must mark user cell as row header")
  assert.match(usersSrc, /border-\[#64748B\] dark:border-\[#E2E8F0\] border-l-\[3px\] border-l-\[#5A29E4\]/, "admin/usuarios/page.tsx active KPI filter must preserve high-contrast dark perimeter")
  assert.match(usersSrc, /min-h-6 px-2\.5 py-0\.5/, "admin/usuarios/page.tsx En Validación link must meet 24px minimum target height")
})

test("Wave 4B-2A Admin Finanzas, Contabilidad DIAN, and Wave-4B-1 P2 closures comply with KROVAL v4.5, WCAG 2.2, and 360px", () => {
  // Wave-4B-1 P2 closures
  const adminLayoutSrc = read("app/admin/layout.tsx")
  assert.match(
    adminLayoutSrc,
    /aria-controls=\{isSearchMenuOpen \? "admin-global-search-menu" : undefined\}/,
    "admin/layout.tsx search combobox must reference aria-controls only when menu is mounted"
  )
  const verifSrc = read("app/admin/verificaciones/page.tsx")
  assert.match(verifSrc, /const \[docErrors, setDocErrors\]/, "admin/verificaciones/page.tsx must track private document load failures")
  assert.match(verifSrc, /Error al cargar documento/, "admin/verificaciones/page.tsx must display error text when private doc fetch fails")
  assert.doesNotMatch(verifSrc, /\btext-\[#D91E36\]\b/, "admin/verificaciones/page.tsx must not render bare text-[#D91E36] below WCAG AA contrast")
  assert.match(verifSrc, /inline-flex items-center justify-center min-h-6 min-w-6/, "admin/verificaciones/page.tsx back link must meet 24x24px target size")
  const usersSrc = read("app/admin/usuarios/page.tsx")
  assert.match(usersSrc, /disabled:cursor-not-allowed/, "admin/usuarios/page.tsx role <select> must show not-allowed cursor when disabled")

  const wave4b2aFiles = [
    "app/admin/finanzas/page.tsx",
    "app/admin/contabilidad/page.tsx",
  ]

  for (const rel of wave4b2aFiles) {
    const src = read(rel)
    assert.doesNotMatch(
      src,
      /tec360|\bsena\b|Sparkles|:\s*any\b/i,
      `${rel} must enforce KROVAL branding and zero any/Sparkles`
    )
    assert.doesNotMatch(
      src,
      /#050810|#060B1A|#080F24|#0B132B|#0B1736|#1E2028|#94A3B8|#F8FAFC|text-\[#64748B\]|border-\[#64748B\]\/|backdrop-blur|\boutline-none\b|bg-slate-|bg-rose-|bg-amber-|bg-blue-|bg-emerald-|bg-orange-|bg-purple-|bg-gradient-|rounded-3xl|rounded-2xl|rounded-xl|rounded-full|animate-pulse|animate-ping|animate-bounce/i,
      `${rel} must comply with KROVAL v4.5 palette, flat geometry, and reduced motion rules`
    )
    assert.doesNotMatch(
      src,
      /💵|🏦|📱|💳|⚡|🔒|✓|👤|🛠️|⚖️/,
      `${rel} must use Lucide icons instead of UI emojis`
    )
    assert.doesNotMatch(
      src,
      /<(?:Link|a)\b[^>]*>\s*<Button\b/s,
      `${rel} must use <Button asChild> cleanly without nesting Button inside Link/a`
    )
    assert.doesNotMatch(
      src,
      /role="status"[^>]*>\s*<h1\b|aria-live="polite"[^>]*>\s*<h1\b/s,
      `${rel} must keep <h1> outside role='status' live region`
    )
    assert.match(src, /tabular-telemetry/, `${rel} must apply tabular-telemetry to financial readouts`)
  }

  const finanzasSrc = read("app/admin/finanzas/page.tsx")
  assert.match(finanzasSrc, /orva_conciliacion_pagos_/, "admin/finanzas/page.tsx CSV export must use KROVAL filename")
  assert.match(finanzasSrc, /id="finanzas-search"[\s\S]{0,450}text-base md:text-sm/, "admin/finanzas/page.tsx search input must keep 16px mobile floor")
  assert.match(finanzasSrc, /role="region"\s+aria-labelledby="finanzas-table-caption"/, "admin/finanzas/page.tsx table wrapper must expose focusable named region")
  assert.match(finanzasSrc, /<caption id="finanzas-table-caption" className="sr-only">/, "admin/finanzas/page.tsx table must provide accessible caption")
  assert.match(finanzasSrc, /<th scope="row"/, "admin/finanzas/page.tsx must mark payment row ID as row header")

  const contabSrc = read("app/admin/contabilidad/page.tsx")
  assert.match(contabSrc, /@\/components\/ui\/tabs/, "admin/contabilidad/page.tsx must use Radix Tabs")
  assert.match(contabSrc, /overflow-x-auto justify-start flex-nowrap/, "admin/contabilidad/page.tsx TabsList must keep tabs on a single horizontal row")
  assert.match(contabSrc, /data-\[state=active\]:after:border-b-\[3px\]/, "admin/contabilidad/page.tsx TabsTrigger must indicate active tab via border underline")
  assert.match(contabSrc, /id="contabilidad-search"[\s\S]{0,450}text-base md:text-sm/, "admin/contabilidad/page.tsx search input must keep 16px mobile floor")
  assert.equal((contabSrc.match(/<caption id="[^"]+" className="sr-only">/g) || []).length, 3, "admin/contabilidad/page.tsx must provide captions on invoices, ledger, and contacts tables")
  assert.match(contabSrc, /role="progressbar"[\s\S]*translateX\(-/, "admin/contabilidad/page.tsx P&L bars must expose progressbar ARIA and compositor translateX")
  assert.match(
    contabSrc,
    /forced-colors:border-r-2 forced-colors:border-\[Highlight\] dark:forced-colors:border-\[Highlight\]/,
    "admin/contabilidad/page.tsx P&L bars must retain Highlight edge across Light/Dark Forced Colors"
  )
  assert.match(contabSrc, /@\/components\/ui\/dialog/, "admin/contabilidad/page.tsx expense modal must use Radix Dialog")
  assert.match(contabSrc, /overscroll-contain/, "admin/contabilidad/page.tsx expense Dialog must enforce overscroll-contain")
  assert.match(contabSrc, /\bpr-14\b/, "admin/contabilidad/page.tsx DialogHeader must clear close button with pr-14")
  assert.match(contabSrc, /id="expense-amount"[\s\S]{0,450}inputMode="numeric"[\s\S]{0,450}text-base md:text-sm/, "admin/contabilidad/page.tsx COP expense input must use inputMode='numeric' and 16px mobile floor")
  assert.match(contabSrc, /id="expense-category"[\s\S]{0,450}text-base md:text-xs[\s\S]{0,450}<option[^>]*className="bg-\[#FFFFFF\] dark:bg-\[#16181D\] text-\[#0B0B0D\] dark:text-\[#E2E8F0\]"/, "admin/contabilidad/page.tsx expense category select must keep 16px mobile floor and dual-polarity options")
  assert.match(contabSrc, /flex flex-col-reverse sm:flex-row justify-end gap-3/, "admin/contabilidad/page.tsx DialogFooter must stack buttons cleanly on 360px")
})

test("Wave 4B-2B Admin GPS & Servicios Supervision comply with KROVAL v4.5, WCAG 2.2, and mobile 360px", () => {
  const wave4B2BFiles = [
    "app/admin/gps/page.tsx",
    "app/admin/servicios/page.tsx",
  ]

  for (const rel of wave4B2BFiles) {
    const src = read(rel)
    assert.doesNotMatch(src, /\bTec360Logo\b|\bTec360\b|tec360_/, `${rel} must not use legacy Tec360 branding or CSV names`)
    assert.doesNotMatch(src, /neu-raised-dark|neu-inset-dark|flat-readout-dark/, `${rel} must not use legacy dark-only neumorphism classes`)
    assert.doesNotMatch(src, /backdrop-blur|rounded-xl|rounded-2xl|rounded-full|animate-pulse/, `${rel} must use flat KROVAL sharp geometry without blur, round pills, or animate-pulse`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must avoid TypeScript any types`)
    assert.doesNotMatch(src, /\btext-\[#D91E36\]\b/, `${rel} must not render bare text-[#D91E36] below WCAG AA contrast`)
    assert.doesNotMatch(
      src,
      /[🚨🛰️🧰⏱️📈📋⚡👤🔒📷🔧✅⏳▼]/u,
      `${rel} must replace Unicode emojis with Lucide icons or clean text`
    )
    assert.doesNotMatch(
      src,
      /role="status"[^>]*>\s*<h1\b|aria-live="polite"[^>]*>\s*<h1\b/s,
      `${rel} must keep <h1> outside role='status' live region`
    )
    assert.match(src, /tabular-telemetry/, `${rel} must apply tabular-telemetry to numeric telemetry`)
    assert.match(src, /@\/components\/ui\/tabs/, `${rel} must use Radix Tabs`)
    assert.match(src, /overflow-x-auto justify-start flex-nowrap/, `${rel} TabsList must remain single-row without wrapping`)
  }

  const gpsSrc = read("app/admin/gps/page.tsx")
  assert.match(gpsSrc, /<OrvaLogo size="sm" tone="adaptive" badgeLabel="KROVAL GPS ADMIN"/, "admin/gps/page.tsx must render adaptive KROVAL GPS ADMIN header lockup")
  assert.match(gpsSrc, /calcInputsRef/, "admin/gps/page.tsx must decouple loadAll from calculator input state")
  assert.equal((gpsSrc.match(/role="region"/g) || []).length, 4, "admin/gps/page.tsx must wrap recharges, SIM list, models, and fleet in focusable regions")
  assert.match(gpsSrc, /aria-label="Lista de planes SIM configurados"/, "admin/gps/page.tsx scrollable SIM list must expose accessible region")
  assert.equal((gpsSrc.match(/<caption\b/g) || []).length, 3, "admin/gps/page.tsx must provide captions on all 3 operational tables")
  assert.match(gpsSrc, /inputMode="numeric"[\s\S]{0,300}text-base md:text-xs/, "admin/gps/page.tsx numeric fields must apply inputMode='numeric' and 16px mobile floor")
  assert.match(gpsSrc, /border-l-\[3px\] border-l-\[#D91E36\]/, "admin/gps/page.tsx suspended fleet statuses must use high-contrast left rail")

  const serviciosSrc = read("app/admin/servicios/page.tsx")
  assert.match(serviciosSrc, /<OrvaLogo size="sm" tone="adaptive" badgeLabel="KROVAL DESPACHO"/, "admin/servicios/page.tsx must render adaptive KROVAL DESPACHO header lockup")
  assert.match(serviciosSrc, /export function getPillarInfo/, "admin/servicios/page.tsx must preserve getPillarInfo export")
  assert.match(serviciosSrc, /from "next\/image"/, "admin/servicios/page.tsx must use next/image for evidence previews")
  assert.doesNotMatch(serviciosSrc, /<img\b/, "admin/servicios/page.tsx must not use raw <img> tags")
  assert.doesNotMatch(serviciosSrc, /#B8182C|280000|280\.000/, "admin/servicios/page.tsx must avoid off-palette red hover and fabricated 280.000 price fallbacks")
  assert.match(serviciosSrc, /whitespace-normal text-center/, "admin/servicios/page.tsx long force-close trigger must wrap cleanly at 360px")
  assert.match(serviciosSrc, /variant="outline"[\s\S]{0,200}onClick=\{handleForceClose\}/, "admin/servicios/page.tsx Confirmar Cierre must avoid implicit neu-raised-dark default button")
  assert.match(serviciosSrc, /onClick=\{handleForceClose\}[\s\S]{0,350}dark:bg-\[#D91E36\][\s\S]{0,120}dark:hover:bg-\[#D91E36\][\s\S]{0,120}dark:text-\[#FFFFFF\][\s\S]{0,120}dark:hover:text-\[#FFFFFF\]/, "admin/servicios/page.tsx Confirmar Cierre must override variant='outline' dark text/hover specificity")
  assert.match(serviciosSrc, /tel:[\s\S]{0,160}min-h-6 py-0\.5/m, "admin/servicios/page.tsx client/tech tel links must meet >=24px target height")
  assert.match(serviciosSrc, /sm:max-w-4xl/, "admin/servicios/page.tsx lightbox DialogContent must preserve mobile gutters via sm:max-w-4xl")
  assert.match(serviciosSrc, /@\/components\/ui\/sheet/, "admin/servicios/page.tsx drawer must use Radix Sheet")
  assert.match(serviciosSrc, /@\/components\/ui\/dialog/, "admin/servicios/page.tsx photo lightbox must use Radix Dialog")
  assert.match(serviciosSrc, /overscroll-contain/, "admin/servicios/page.tsx Sheet/Dialog overlays must apply overscroll-contain")
  assert.match(serviciosSrc, /id="servicios-search"[\s\S]{0,450}text-base md:text-sm/, "admin/servicios/page.tsx search landmark must enforce 16px mobile floor")
  assert.match(serviciosSrc, /aria-pressed=\{selectedPillar === "all"\}/, "admin/servicios/page.tsx pillar filters must expose aria-pressed")
  assert.match(serviciosSrc, /id="servicios-status-filter"[\s\S]{0,450}text-base md:text-xs[\s\S]{0,450}className="bg-\[#FFFFFF\] dark:bg-\[#16181D\] text-\[#0B0B0D\] dark:text-\[#E2E8F0\]"/, "admin/servicios/page.tsx status filter must keep 16px mobile floor and dual-polarity options")
  assert.match(serviciosSrc, /<caption id="servicios-table-caption" className="sr-only">/, "admin/servicios/page.tsx must provide accessible table caption")
  assert.match(serviciosSrc, /id="force-close-reason"[\s\S]{0,700}text-base md:text-xs/, "admin/servicios/page.tsx force-close input must use explicit id/label and 16px mobile floor")
  assert.match(serviciosSrc, /orva_servicios_/, "admin/servicios/page.tsx CSV export must use KROVAL filename")

  const telemetrySrc = read("components/admin/dispatch-telemetry-panel.tsx")
  assert.doesNotMatch(telemetrySrc, /variant=\{days === d \? "default"/, "dispatch-telemetry-panel.tsx timeframe selector must not apply dark-only default variant")
})
