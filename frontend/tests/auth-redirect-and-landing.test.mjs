import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

const frontendRoot = path.resolve(import.meta.dirname, "..")
const srcRoot = path.join(frontendRoot, "src")
const mobileRoot = path.resolve(frontendRoot, "..", "mobile")

const readSrc = (rel) => fs.readFileSync(path.join(srcRoot, rel), "utf8")

test("auth-redirect helper validates safe internal routes and preserves ?tipo= query", async () => {
  const mod = await import("../src/lib/auth-redirect.ts")

  assert.equal(mod.isSafeInternalRedirect("/servicios/nuevo?tipo=mecanica"), true)
  assert.equal(mod.isSafeInternalRedirect("/servicios/nuevo?tipo=instalacion"), true)
  assert.equal(mod.isSafeInternalRedirect("/servicios/nuevo?tipo=recuperacion"), true)
  assert.equal(mod.isSafeInternalRedirect("/gps?plate=MDE360"), true)

  assert.equal(mod.isSafeInternalRedirect("https://evil.com/servicios/nuevo"), false)
  assert.equal(mod.isSafeInternalRedirect("//evil.com/servicios/nuevo"), false)
  assert.equal(mod.isSafeInternalRedirect("/\\evil.com"), false)
  assert.equal(mod.isSafeInternalRedirect("javascript:alert(1)"), false)
  assert.equal(mod.isSafeInternalRedirect("/auth/phone"), false)
  assert.equal(mod.isSafeInternalRedirect("/auth/verify"), false)
  assert.equal(mod.isSafeInternalRedirect("/login"), false)

  const store = new Map()
  const mockStorage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
    removeItem: (k) => store.delete(k),
  }

  assert.equal(mod.savePostAuthRedirect("/servicios/nuevo?tipo=mecanica", mockStorage), true)
  assert.equal(mod.consumePostAuthRedirect(mockStorage), "/servicios/nuevo?tipo=mecanica")
  assert.equal(mod.consumePostAuthRedirect(mockStorage), null)

  assert.equal(mod.savePostAuthRedirect("//evil.com", mockStorage), false)
  assert.equal(mod.consumePostAuthRedirect(mockStorage), null)
})

test("auth-context, login page, and ServiceRequestForm preserve post-auth ?tipo= selection", () => {
  const authCtx = readSrc("lib/auth-context.tsx")
  const loginPage = readSrc("app/login/page.tsx")
  const formSrc = readSrc("components/services/service-request-form.tsx")
  const newServicePage = readSrc("app/servicios/nuevo/page.tsx")

  assert.match(authCtx, /savePostAuthRedirect/)
  assert.match(authCtx, /consumePostAuthRedirect/)
  assert.match(loginPage, /consumePostAuthRedirect/)
  assert.match(formSrc, /useSearchParams/)
  assert.match(newServicePage, /Suspense/)
})

test("Hero keeps both CTA buttons, adds mecánica rápida a domicilio, and removes coordinates/labels", () => {
  const hero = readSrc("components/hero.tsx")

  assert.match(hero, /SOLICITAR SERVICIO →/)
  assert.match(hero, /VER RASTREO GPS →/)
  assert.match(hero, /mecánica rápida a domicilio/i)

  assert.doesNotMatch(hero, /LAT\s*6\.|LON\s*75\./i)
  assert.doesNotMatch(hero, /HERO_SPECS/)
  assert.doesNotMatch(hero, /01 \/ ARQUITECTURA DE SEGURIDAD VEHICULAR/i)
  assert.doesNotMatch(hero, /01 \/ RED GPS|02 \/ BLOQUEO|03 \/ REACCIÓN|04 \/ CAMPO/)
})

test("Landing 3 service cards are clear, non-technical, and strip decorative coordinates/labels", () => {
  const features = readSrc("components/features.tsx")

  assert.match(features, /Instalación de GPS y Cámaras/)
  assert.match(features, /INSTALAR GPS O CÁMARA →/)
  assert.match(features, /Mecánico a Domicilio/)
  assert.match(features, /PEDIR MECÁNICO AHORA →/)
  assert.match(features, /Apagado Seguro y Recuperación/)
  assert.match(features, /ACTIVAR RECUPERACIÓN →/)

  assert.doesNotMatch(features, /GPS Oculto & Dashcam OEM/)
  assert.doesNotMatch(features, /Auxilio y Diagnóstico en Sitio/)
  assert.doesNotMatch(features, /Corte Seguro & Reacción/)
  assert.doesNotMatch(features, /02 \/ ARQUITECTURA DE PROTECCIÓN/)
  assert.doesNotMatch(features, /LECTURA DIRECTA/)
  assert.doesNotMatch(features, /TELEMETRÍA TRACCAR ACTIVA · LAT/)
  assert.doesNotMatch(features, /01 \/ INSTALACIONES|02 \/ MECÁNICA|03 \/ RECUPERACIÓN 24\/7/)
})

test("Global service accepted notifier is mounted in web layout and mobile _layout", () => {
  const layoutSrc = readSrc("app/layout.tsx")
  const bannerSrc = readSrc("components/notifications/global-service-accepted-banner.tsx")
  const globalsCss = readSrc("app/globals.css")
  const mobileLayout = fs.readFileSync(path.join(mobileRoot, "app", "_layout.tsx"), "utf8")
  const mobileBanner = fs.readFileSync(
    path.join(mobileRoot, "components", "ServiceAcceptedBanner.tsx"),
    "utf8"
  )

  assert.match(layoutSrc, /GlobalServiceAcceptedBanner/)
  assert.match(bannerSrc, /popover\s*:\s*"manual"/)
  assert.match(bannerSrc, /\/ws\/user/)
  assert.match(bannerSrc, /VER TÉCNICO EN VIVO →/)
  assert.match(bannerSrc, /ariaNotify/)
  assert.match(globalsCss, /@starting-style/)
  assert.match(globalsCss, /transition-behavior:\s*allow-discrete/)
  assert.match(globalsCss, /prefers-reduced-motion:\s*no-preference[\s\S]*orva-led-pulse/)

  assert.match(mobileLayout, /ServiceAcceptedBanner/)
  assert.match(mobileBanner, /\/api\/ws\/user/)
  assert.match(mobileBanner, /useReducedMotion/)
  assert.match(mobileBanner, /expo-haptics/)
  assert.match(mobileBanner, /VER TÉCNICO EN VIVO →/)
})
