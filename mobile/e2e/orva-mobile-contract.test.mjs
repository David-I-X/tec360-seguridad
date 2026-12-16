import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

const mobileRoot = path.resolve(process.cwd(), "mobile")
const read = (rel) => fs.readFileSync(path.join(mobileRoot, rel), "utf8")

test("Ola M1-1: Expo app.config.js uses ORVA identity, #0B0B0D/#D8DEE9 splash, and official ORVA PNG assets", () => {
  const cfg = read("app.config.js")
  assert.match(cfg, /name:\s*"ORVA"/, "app.config.js must expose ORVA display name")
  assert.match(cfg, /slug:\s*"tec360-seguridad"/, "app.config.js must preserve EAS slug")
  assert.match(cfg, /scheme:\s*"tec360"/, "app.config.js must preserve deep-link scheme")
  assert.match(cfg, /bundleIdentifier:\s*"com\.tec360\.seguridad"/, "app.config.js must preserve iOS bundleIdentifier")
  assert.match(cfg, /package:\s*"com\.tec360\.seguridad"/, "app.config.js must preserve Android package")
  assert.doesNotMatch(cfg, /#050810/, "app.config.js must not use legacy navy #050810")
  assert.doesNotMatch(cfg, /Tec360 necesita/, "app.config.js permissions must brand as ORVA")
  assert.match(cfg, /ORVA necesita/, "app.config.js permissions must mention ORVA")

  for (const imgRel of [
    "assets/images/orva-v4-lockup-obsidian.png",
    "assets/images/orva-v4-lockup-platinum.png",
    "assets/images/icon.png",
    "assets/images/android-icon-foreground.png",
    "assets/images/android-icon-background.png",
    "assets/images/android-icon-monochrome.png",
    "assets/images/splash-icon.png",
    "assets/images/splash-icon-dark.png",
    "assets/images/favicon.png",
  ]) {
    assert.ok(fs.existsSync(path.join(mobileRoot, imgRel)), `${imgRel} must exist`)
  }
  assert.match(cfg, /splash-icon-dark\.png/, "app.config.js dark splash must reference splash-icon-dark.png")
})

test("Ola M1-2: v4.5 dual-polarity tokens, ThemeProvider, OrvaLogo, and RootLayout comply with ORVA v4.5 & strict TS", () => {
  const brandTokens = read("constants/brand-tokens.ts")
  assert.match(brandTokens, /ORVA_SUBBRANDS/, "brand-tokens.ts must export ORVA_SUBBRANDS")
  assert.match(brandTokens, /darkTextSecondary:\s*"#CBD5E1"/, "brand-tokens.ts must expose #CBD5E1 dark secondary ink")
  assert.match(brandTokens, /lightTextSecondary:\s*"#334155"/, "brand-tokens.ts must expose #334155 light secondary ink")
  assert.doesNotMatch(brandTokens, /#94A3B8/, "brand-tokens.ts must not retain deprecated #94A3B8 secondary text token")
  assert.doesNotMatch(brandTokens, /\bSENA\b/i, "brand-tokens.ts must not mention SENA")

  const theme = read("constants/theme.ts")
  assert.match(theme, /export interface ThemePalette/, "theme.ts must export ThemePalette")
  assert.match(theme, /export const LIGHT_COLORS:\s*ThemePalette/, "theme.ts LIGHT_COLORS must satisfy full ThemePalette")
  assert.match(theme, /export const TABULAR_NUMS/, "theme.ts must export TABULAR_NUMS")
  assert.match(theme, /textSecondary:\s*'#CBD5E1'/, "theme.ts dark textSecondary must be #CBD5E1 for WCAG AA contrast")
  assert.match(theme, /textSecondary:\s*'#334155'/, "theme.ts light textSecondary must be #334155 for WCAG AA contrast")
  assert.doesNotMatch(theme, /#34d399/i, "theme.ts must not retain off-palette emerald #34d399")

  const themeCtx = read("lib/theme-context.tsx")
  assert.match(themeCtx, /export function ThemeProvider/, "theme-context.tsx must export ThemeProvider")
  assert.match(themeCtx, /export function useAppTheme/, "theme-context.tsx must export useAppTheme")
  assert.match(themeCtx, /orva_theme_preference/, "theme-context.tsx must persist preference under orva_theme_preference")
  assert.match(themeCtx, /localStorage/, "theme-context.tsx must persist web polarity preference in localStorage")

  const hookColor = read("hooks/use-theme-color.ts")
  assert.match(hookColor, /useAppTheme/, "use-theme-color.ts must resolve colors via useAppTheme")

  const logo = read("components/brand/orva-logo.tsx")
  assert.match(logo, /orva-v4-lockup-obsidian\.png/, "orva-logo.tsx must load obsidian lockup")
  assert.match(logo, /orva-v4-lockup-platinum\.png/, "orva-logo.tsx must load platinum lockup")
  assert.match(logo, /export const Tec360Logo = OrvaLogo/, "orva-logo.tsx must preserve Tec360Logo compatibility alias")

  const rootLayout = read("app/_layout.tsx")
  assert.match(rootLayout, /<ThemeProvider>/, "app/_layout.tsx must wrap the app in ThemeProvider")
  assert.match(rootLayout, /StatusBar style=\{isDark \? 'light' : 'dark'\}/, "app/_layout.tsx must drive StatusBar from polarity")
  assert.doesNotMatch(rootLayout, /as\s+any\b|:\s*any\b/, "app/_layout.tsx must avoid any casts")

  const themedText = read("components/themed-text.tsx")
  assert.doesNotMatch(themedText, /#0a7ea4/, "themed-text.tsx must replace default Expo cyan #0a7ea4 with ORVA polarity links")
  assert.match(themedText, /telemetry/, "themed-text.tsx must support tabular telemetry variant")
})

test("Ola M1-3: Neu primitives, NeuTabBar, and GradientRoute enforce dual polarity, 44pt targets, and unconditional hooks", () => {
  const neu = read("components/neu/index.tsx")
  assert.match(neu, /useAppTheme/, "components/neu/index.tsx must default polarity from useAppTheme")
  assert.match(neu, /minHeight:\s*44/, "NeuButton must enforce 44pt minimum touch height")
  assert.match(neu, /borderWidth:\s*1,/, "StatusLed must use uniform 1px perimeter border")
  assert.match(neu, /accessibilityState=\{\{\s*disabled:/, "NeuButton must expose accessibilityState")
  assert.doesNotMatch(neu, /rgba\(255,255,255,0\.25\)/, "StatusLed must use solid #64748B perimeter rather than translucent white")

  const tabBar = read("components/neu/neu-tab-bar.tsx")
  assert.match(tabBar, /useAppTheme/, "neu-tab-bar.tsx must default polarity from useAppTheme")
  assert.match(tabBar, /polarity === 'light' \? LIGHT_COLORS\.text : COLORS\.obsidian/, "neu-tab-bar.tsx liveDot must use high-contrast obsidian perimeter in light mode")
  assert.doesNotMatch(tabBar, /COLORS\.green/, "neu-tab-bar.tsx live dot must use ORVA COLORS.amber instead of off-palette green")

  const route = read("components/map/gradient-route.tsx")
  const memoIdx = route.indexOf("useMemo(")
  const returnIdx = route.indexOf("return null;")
  assert.ok(memoIdx !== -1 && returnIdx !== -1 && memoIdx < returnIdx, "gradient-route.tsx must call useMemo before early return")
  assert.doesNotMatch(route, /#c2410c|#f97316|#ea580c/, "gradient-route.tsx must use ORVA v4.5 palette strokes")
})

test("Ola M2A-4: Auth entry and (auth)/* screens comply with ORVA v4.5 dual polarity, WCAG contrast, 44pt targets, and strict TS", () => {
  const authFiles = [
    "app/index.tsx",
    "app/(auth)/_layout.tsx",
    "app/(auth)/login.tsx",
    "app/(auth)/verify.tsx",
    "app/(auth)/onboarding.tsx",
    "app/(auth)/verification.tsx",
    "app/(auth)/quiz.tsx",
  ]

  for (const rel of authFiles) {
    const src = read(rel)
    assert.match(src, /useAppTheme/, `${rel} must subscribe to useAppTheme() dual polarity`)
    assert.doesNotMatch(src, /\bTec360\b|tec360/i, `${rel} must not contain legacy Tec360 strings`)
    assert.doesNotMatch(src, /TELEMETR[IÍ]A\s*&\s*SEGURIDAD/i, `${rel} must not display obsolete subtitle`)
    assert.doesNotMatch(src, /LinearGradient|glowOrb|#050810|#1a1025|#00F0FF|#10b981|#ef4444/i, `${rel} must not retain v3 gradients, glow orbs, or obsolete colors`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must avoid TypeScript any casts`)
    assert.doesNotMatch(src, /[🛡️🔐🇨🇴🇲🇽]/u, `${rel} must avoid UI emojis`)
    const withoutWireKey = src.replace(/['"]sena_cert['"]/g, "")
    assert.doesNotMatch(withoutWireKey, /\bSENA\b/i, `${rel} must not expose SENA copy`)
  }

  assert.match(read("app/(auth)/login.tsx"), /<OrvaLogo size="lg" tone="adaptive"/, "login.tsx must render OrvaLogo")
  assert.match(read("app/(auth)/login.tsx"), /CONTROL &amp; ASISTENCIA VEHICULAR/, "login.tsx must use approved ORVA descriptor")
  assert.match(read("app/(auth)/login.tsx"), /accessibilityRole="tablist"/, "login.tsx country selector must expose tablist semantics")
  assert.match(read("app/(auth)/login.tsx"), /<NeuButton/, "login.tsx must use ORVA NeuButton")
  assert.match(read("app/(auth)/verify.tsx"), /Volver a ingresar teléfono/, "verify.tsx must provide an accessible back button")
  assert.match(read("app/(auth)/onboarding.tsx"), /¿Cómo usarás ORVA\?/, "onboarding.tsx must ask about ORVA")
  assert.match(read("app/(auth)/verification.tsx"), /Subir Certificado Técnico →/, "verification.tsx must label certificate without SENA and include arrow CTA")
  assert.match(read("app/(auth)/verification.tsx"), /const \{ logout \} = useAuth\(\)/, "verification.tsx logout must invoke useAuth().logout")
  const quizSrc = read("app/(auth)/quiz.tsx")
  assert.match(quizSrc, /accessibilityRole="radio"/, "quiz.tsx options must expose radio semantics")
  assert.match(quizSrc, /if \(!res\.ok\)/, "quiz.tsx submitQuiz must validate HTTP status before setting result")
  assert.match(quizSrc, /isDark \? palette\.text : palette\.primary/, "quiz.tsx must avoid low-contrast dark-mode violet indicators")
})

test("Ola M2A-5: Mobile core libraries (auth-context, notifications, service-utils, websocket) enforce strict TS and ORVA v4.5", () => {
  const coreLibs = [
    "lib/auth-context.tsx",
    "lib/notifications.ts",
    "lib/service-utils.ts",
    "lib/websocket.ts",
  ]
  for (const rel of coreLibs) {
    const src = read(rel)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any types`)
  }
  const authCtx = read("lib/auth-context.tsx")
  assert.match(authCtx, /currentScreen === "onboarding"/, "auth-context.tsx must allow authenticated users on onboarding")
  assert.match(authCtx, /currentScreen === "verification"/, "auth-context.tsx must allow authenticated techs to stay on verification")
  assert.match(authCtx, /currentScreen === "quiz"/, "auth-context.tsx must allow authenticated techs to stay on quiz")
  assert.doesNotMatch(read("lib/notifications.ts"), /#8b5cf6/i, "notifications.ts Android LED must use #5A29E4 instead of #8b5cf6")
  assert.match(read("lib/notifications.ts"), /lightColor:\s*'#5A29E4'/, "notifications.ts must use ORVA Digital Violet #5A29E4")
  assert.match(read("lib/service-utils.ts"), /export interface ServiceLike/, "service-utils.ts must type inputs via ServiceLike")
  assert.doesNotMatch(read("lib/service-utils.ts"), /Tec360/i, "service-utils.ts docs must reference ORVA")
})

test("Ola M2B-6: Shared components and modals enforce ORVA v4.5 dual polarity, WCAG AA, 44pt targets, and strict TS", () => {
  const sharedFiles = [
    "components/chat-screen.tsx",
    "components/payment-modal.tsx",
    "components/rating-modal.tsx",
    "components/BasicCoursesModal.tsx",
    "components/topup/BreBTopUpModal.tsx",
    "components/tech-level.tsx",
  ]

  for (const rel of sharedFiles) {
    const src = read(rel)
    assert.match(src, /useAppTheme/, `${rel} must subscribe to useAppTheme() dual polarity`)
    assert.doesNotMatch(src, /LinearGradient/i, `${rel} must not use LinearGradient`)
    assert.doesNotMatch(src, /\bTec360\b|tec360/i, `${rel} must not contain legacy Tec360 strings`)
    assert.doesNotMatch(src, /\bSENA\b/i, `${rel} must not contain legacy SENA strings`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any casts`)
    assert.doesNotMatch(src, /[🟢⚪⭐🥉🥈🥇👑]/u, `${rel} must not use UI emojis`)
    assert.doesNotMatch(
      src,
      /#7c3aed|#8b5cf6|#22c55e|#10b981|#eab308|#0f0f14|#0a0e1c|#555872/i,
      `${rel} must not contain legacy off-palette colors`
    )
    assert.match(src, /TABULAR_NUMS/, `${rel} must apply TABULAR_NUMS for telemetry/numeric readouts`)
    assert.match(src, /accessibilityLabel/, `${rel} must expose accessibility labels`)
  }

  for (const interactiveRel of sharedFiles.slice(0, 5)) {
    const src = read(interactiveRel)
    assert.match(src, /accessibilityRole/, `${interactiveRel} must declare accessibilityRole on controls`)
    assert.match(src, /(height|minHeight):\s*(44|48|72)/, `${interactiveRel} must enforce >=44pt touch targets`)
  }

  assert.match(read("components/tech-level.tsx"), /export function getRankBorderColor/, "tech-level.tsx must preserve getRankBorderColor")
  assert.match(read("components/BasicCoursesModal.tsx"), /ORVA ACADEMIA/, "BasicCoursesModal.tsx must brand academy as ORVA ACADEMIA")
  const paymentModalSrc = read("components/payment-modal.tsx")
  const brebModalSrc = read("components/topup/BreBTopUpModal.tsx")
  assert.match(paymentModalSrc, /ORVA Pay/, "payment-modal.tsx must brand gateway as ORVA Pay")
  assert.match(brebModalSrc, /ORVA Seguridad/, "BreBTopUpModal.tsx must brand payee fallback as ORVA Seguridad")
  assert.match(paymentModalSrc, /styles\.errorText,\s*\{\s*color:\s*palette\.text\s*\}/, "payment-modal.tsx error text must use high-contrast palette.text instead of red text on bgFlat")
  assert.match(brebModalSrc, /styles\.errorText,\s*\{\s*color:\s*palette\.text\s*\}/, "BreBTopUpModal.tsx error text must use high-contrast palette.text instead of red text on bgFlat")
})

test("Ola M2B-7: mobile/lib/api.ts enforces strict TypeScript contracts and ORVA v4.5 identifiers", () => {
  const apiSrc = read("lib/api.ts")
  assert.doesNotMatch(apiSrc, /:\s*any\b|as\s+any\b/, "api.ts must eliminate all any and as any casts")
  assert.doesNotMatch(apiSrc, /\bTec360\b/i, "api.ts must remove legacy Tec360 comments/strings")
  assert.doesNotMatch(apiSrc, /tec360_basic_courses_seen_/, "api.ts must migrate storage key prefix to orva_")
  assert.match(apiSrc, /orva_basic_courses_seen_/, "api.ts must use orva_basic_courses_seen_ key prefix")

  for (const sym of [
    "export interface StoredUser",
    "export interface ApiServiceRecord",
    "export interface ServicePaymentRecord",
    "export interface MyCourseEnrollment",
    "export interface CourseEnrollmentResult",
    "export async function getUser",
    "export async function getServiceById",
    "export async function getMyCoursesList",
    "export async function getOrganizationServices",
    "export async function submitTopUpRequest",
  ]) {
    assert.match(apiSrc, new RegExp(sym), `api.ts must export ${sym}`)
  }
})

test("Ola M3A-8: Client Core screens comply with ORVA v4.5 dual polarity, WCAG AA, 44pt targets, polarity selector, and strict TS", () => {
  const clientCoreFiles = [
    "app/(client)/_layout.tsx",
    "app/(client)/chat/[serviceId].tsx",
    "app/(client)/settings.tsx",
    "app/(client)/edit-profile.tsx",
    "app/(client)/history.tsx",
    "app/(client)/notifications.tsx",
    "app/(client)/services.tsx",
  ]

  for (const rel of clientCoreFiles) {
    const src = read(rel)
    assert.doesNotMatch(src, /LinearGradient/i, `${rel} must not use LinearGradient`)
    assert.doesNotMatch(src, /\bTec360\b|tec360/i, `${rel} must not contain legacy Tec360 strings`)
    assert.doesNotMatch(src, /\bSENA\b/i, `${rel} must not contain legacy SENA strings`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any casts`)
    assert.doesNotMatch(src, /[✅🟢⚪⭐🥉🥈🥇👑]/u, `${rel} must not use UI emojis`)
    assert.doesNotMatch(
      src,
      /#7c3aed|#8b5cf6|#34d399|#818cf8|#60a5fa|#38bdf8|#c084fc|#f87171|#fbbf24|#f59e0b|#fb7185|#a855f7|#facc15|#050810|#0f172a|#555872/i,
      `${rel} must not contain legacy off-palette hexes`
    )
  }

  for (const screenRel of [
    "app/(client)/settings.tsx",
    "app/(client)/edit-profile.tsx",
    "app/(client)/history.tsx",
    "app/(client)/notifications.tsx",
    "app/(client)/services.tsx",
  ]) {
    const src = read(screenRel)
    assert.match(src, /useAppTheme/, `${screenRel} must subscribe to useAppTheme() dual polarity`)
    assert.match(src, /TABULAR_NUMS/, `${screenRel} must use TABULAR_NUMS on numeric readouts`)
    assert.match(src, /fontFamily:\s*MONO_FONT/, `${screenRel} must pair MONO_FONT with TABULAR_NUMS`)
    assert.doesNotMatch(src, /colors=\{\[\s*COLORS\.primary\s*\]\}/, `${screenRel} RefreshControl must use high-contrast accentFg instead of COLORS.primary`)
    assert.match(src, /accessibilityRole/, `${screenRel} must expose accessibility roles`)
    assert.match(src, /(height|minHeight):\s*(44|48|54|68)/, `${screenRel} must enforce >=44pt touch targets`)
  }

  assert.match(read("app/(client)/_layout.tsx"), /useAppTheme/, "_layout.tsx must subscribe to useAppTheme()")
  const settingsSrc = read("app/(client)/settings.tsx")
  assert.match(settingsSrc, /APARIENCIA ORVA/, "settings.tsx must expose ORVA polarity switcher section")
  assert.match(settingsSrc, /setPreference/, "settings.tsx must call useAppTheme().setPreference")
  assert.match(settingsSrc, /ORVA · v1\.0\.0/, "settings.tsx must brand version footer as ORVA")
  const servicesSrc = read("app/(client)/services.tsx")
  assert.match(servicesSrc, /ORVA LIVE/, "services.tsx must brand live status badge as ORVA LIVE")
  assert.doesNotMatch(servicesSrc, /darkMapStyle/, "services.tsx must remove dead darkMapStyle config")
  assert.match(servicesSrc, /\{!selectedMapService \?/, "services.tsx must hide mapLegend when selectedMapService floating card is active")
})

test("Ola M3B-9: Client transactional & telemetry screens comply with ORVA v4.5 dual polarity, WCAG AA, MONO_FONT, 44pt targets, and strict TS", () => {
  const clientM3BFiles = [
    "app/(client)/quotations/[id].tsx",
    "app/(client)/waiting/[id].tsx",
    "app/(client)/new-service.tsx",
    "app/(client)/service/[id].tsx",
  ]

  for (const rel of clientM3BFiles) {
    const src = read(rel)
    assert.match(src, /useAppTheme/, `${rel} must subscribe to useAppTheme() dual polarity`)
    assert.match(src, /TABULAR_NUMS/, `${rel} must apply TABULAR_NUMS on numeric telemetry/prices/dates`)
    assert.match(src, /fontFamily:\s*MONO_FONT/, `${rel} must pair MONO_FONT with TABULAR_NUMS`)
    assert.doesNotMatch(src, /LinearGradient/i, `${rel} must not use LinearGradient`)
    assert.doesNotMatch(src, /\bTec360\b|tec360|Certificado 360/i, `${rel} must remove legacy Tec360/Certificado 360 copy`)
    assert.doesNotMatch(src, /\bSENA\b/i, `${rel} must not contain legacy SENA copy`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any casts`)
    assert.doesNotMatch(src, /[📭🔔🚗📍🔧✅🏁🛡️📹🛢️🛞🔋🛑⛓️⚡🏍️🚚🧰📦🚚⚠️🗓️🕒🌅☀️🌆✓🚨📋📅📡🎉🌟]/u, `${rel} must not use UI emojis`)
    assert.doesNotMatch(
      src,
      /#050810|#0f172a|#7c3aed|#8b5cf6|#a855f7|#22c55e|#16a34a|#34d399|#3b82f6|#2563eb|#60a5fa|#38bdf8|#818cf8|#c084fc|#f59e0b|#fbbf24|#eab308|#ef4444|#dc2626|#f87171|#555872|#1f1315/i,
      `${rel} must not contain legacy off-palette hex colors`
    )
    assert.doesNotMatch(src, /colors=\{\[\s*COLORS\.primary\s*\]\}/, `${rel} must not use low-contrast COLORS.primary in RefreshControl`)
    assert.doesNotMatch(src, /darkMapStyle/, `${rel} must not retain dead darkMapStyle`)
    assert.match(src, /accessibilityRole/, `${rel} must declare accessibilityRole on interactive controls`)
    assert.match(src, /accessibilityLabel/, `${rel} must declare accessibilityLabel`)
    assert.match(src, /(height|minHeight):\s*(44|46|48|54|56|68|72|78|84)/, `${rel} must enforce >=44pt touch targets`)
    assert.doesNotMatch(src, /minHeight:\s*(?:[1-9]|[123]\d|4[0-3])\b/, `${rel} must not use sub-44pt interactive minHeight targets`)
  }

  assert.match(read("app/(client)/service/[id].tsx"), /dragHandleContainer:\s*\{[\s\S]*?minHeight:\s*44/, "service/[id].tsx dragHandleContainer must enforce >=44pt touch target")

  assert.match(read("app/(client)/quotations/[id].tsx"), /getRankBorderColor\(.*polarity\)/, "quotations/[id].tsx must pass polarity to getRankBorderColor")
  assert.match(read("app/(client)/waiting/[id].tsx"), /tech-profile\//, "waiting/[id].tsx must wire profileButton to technician profile route")
  assert.match(read("app/(client)/service/[id].tsx"), /Certificado ORVA/, "service/[id].tsx must display Certificado ORVA")
  assert.match(read("app/(client)/new-service.tsx"), /as unknown as Blob/, "new-service.tsx must upload vehicle photo cleanly without as any")
})

test("Ola M3C-10: Client GPS, tech profile, help, support, privacy, and terms comply with ORVA v4.5 dual polarity, WCAG AA, MONO_FONT, 44pt targets, and strict TS", () => {
  const clientM3CFiles = [
    "app/(client)/gps.tsx",
    "app/(client)/tech-profile/[techId].tsx",
    "app/(client)/help.tsx",
    "app/(client)/support.tsx",
    "app/(client)/privacy.tsx",
    "app/(client)/terms.tsx",
  ]

  for (const rel of clientM3CFiles) {
    const src = read(rel)
    const copyWithoutOperationalDomain = src
      .replace(/https?:\/\/tec-360\.tech\S*/gi, "")
      .replace(/soporte@tec-360\.tech/gi, "")

    assert.match(src, /useAppTheme/, `${rel} must subscribe to useAppTheme() dual polarity`)
    assert.match(src, /TABULAR_NUMS/, `${rel} must apply TABULAR_NUMS`)
    assert.match(src, /fontFamily:\s*MONO_FONT/, `${rel} must pair MONO_FONT with TABULAR_NUMS`)
    assert.doesNotMatch(src, /LinearGradient/i, `${rel} must not use LinearGradient`)
    assert.doesNotMatch(copyWithoutOperationalDomain, /\bTec360\b|tec360|TEC\s+360/i, `${rel} must not show legacy Tec360 copy`)
    assert.doesNotMatch(src, /\bSENA\b/i, `${rel} must not contain legacy SENA copy`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any casts`)
    assert.doesNotMatch(src, /[💡🔔🚗📍🔧✅🏁🛡️📹🛢️🛞🔋🛑⛓️⚡🏍️🚚🧰📦⚠️🗓️🕒🌅☀️🌆✓🚨📋📅📡🎉🌟]/u, `${rel} must not use UI emojis`)
    assert.doesNotMatch(
      src,
      /#050810|#0f172a|#7c3aed|#8b5cf6|#a855f7|#22c55e|#16a34a|#34d399|#3b82f6|#eab308|#555872|#334155/i,
      `${rel} must not contain legacy off-palette hex colors`
    )
    assert.doesNotMatch(src, /colors=\{\[\s*COLORS\.primary\s*\]\}/, `${rel} must not use COLORS.primary in RefreshControl`)
    assert.match(src, /accessibilityRole/, `${rel} must declare accessibilityRole on interactive controls`)
    assert.match(src, /accessibilityLabel/, `${rel} must declare accessibilityLabel`)
    assert.match(src, /(height|minHeight):\s*(44|48|54|64|68|100)/, `${rel} must enforce >=44pt touch targets`)
    assert.doesNotMatch(src, /minHeight:\s*(?:[1-9]|[123]\d|4[0-3])\b/, `${rel} must not use sub-44pt interactive minHeight targets`)
  }

  const gpsSrc = read("app/(client)/gps.tsx")
  assert.match(gpsSrc, /<OrvaLogo\b/, "gps.tsx must use official OrvaLogo component")
  assert.match(gpsSrc, /theme=\{polarity\}/, "gps.tsx TecMapView must bind theme={polarity}")
  assert.match(gpsSrc, /callBtn:\s*\{[\s\S]*?width:\s*44,[\s\S]*?height:\s*44,/, "gps.tsx callBtn must be at least 44x44pt")

  const techProfileSrc = read("app/(client)/tech-profile/[techId].tsx")
  assert.match(techProfileSrc, /interface\s+PublicTechProfile/, "tech-profile must define PublicTechProfile")
  assert.match(techProfileSrc, /interface\s+TechRatingItem/, "tech-profile must define TechRatingItem")
  assert.match(techProfileSrc, /interface\s+TechRatingStats/, "tech-profile must define TechRatingStats")
  assert.match(techProfileSrc, /amberFg/, "tech-profile must enforce high-contrast amberFg in light polarity")
  assert.doesNotMatch(techProfileSrc, /RADIUS\.lg/, "tech-profile must use 0px flat reading cards without RADIUS.lg")

  const supportSrc = read("app/(client)/support.tsx")
  assert.doesNotMatch(supportSrc, /isSending/, "support.tsx must remove unused isSending state")
  assert.match(supportSrc, /raisedSurface/, "support.tsx channel cards must apply dual-polarity tactile relief")
  assert.doesNotMatch(supportSrc, /RADIUS\.lg/, "support.tsx must align with v4.5 radius scale (no RADIUS.lg)")

  for (const readingRel of ["app/(client)/help.tsx", "app/(client)/privacy.tsx", "app/(client)/terms.tsx"]) {
    const rSrc = read(readingRel)
    assert.match(rSrc, /NeuFlatReadout/, `${readingRel} must use NeuFlatReadout for flat reading surfaces`)
    assert.doesNotMatch(rSrc, /RADIUS\.lg/, `${readingRel} must use 0px flat reading cards without RADIUS.lg`)
  }
})

test("Ola M4A-11: Tech Core, profile, support, and quotations screens comply with ORVA v4.5 dual polarity, WCAG AA, MONO_FONT, 44pt targets, and strict TS", () => {
  const techM4AFiles = [
    "app/(tech)/_layout.tsx",
    "app/(tech)/chat/[serviceId].tsx",
    "app/(tech)/profile.tsx",
    "app/(tech)/edit-profile.tsx",
    "app/(tech)/support.tsx",
    "app/(tech)/quotations.tsx",
    "app/(tech)/quotation/[id]/index.tsx",
    "app/(tech)/quotation/[id]/new.tsx",
  ]

  for (const rel of techM4AFiles) {
    const src = read(rel)
    const copyWithoutOperationalEmail = src.replace(/soporte@tec-360\.tech/gi, "")
    assert.doesNotMatch(src, /LinearGradient/i, `${rel} must not use LinearGradient`)
    assert.doesNotMatch(copyWithoutOperationalEmail, /\bTec360\b|tec360|Escuela\s+Tec\b/i, `${rel} must remove legacy Tec360/Escuela Tec branding`)
    assert.doesNotMatch(src, /\bSENA\b/i, `${rel} must not mention SENA`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any casts`)
    assert.doesNotMatch(src, /[👑✅💰🚀💡🔔🚗📍🔧🏁🛡️]/u, `${rel} must not use UI emojis`)
    assert.doesNotMatch(
      src,
      /#050810|#0f172a|#020617|#7c3aed|#8b5cf6|#a855f7|#22c55e|#16a34a|#3b82f6|#60a5fa|#eab308|#fbbf24|#fde68a|#f97316|#ef4444|#cd7f32|#94a3b8|#00F0FF|#555872|#8b8fa3|#f0f0f5|#f8fafc|#cbd5e1/i,
      `${rel} must not retain legacy off-palette hexes`
    )
    assert.doesNotMatch(src, /RADIUS\.(lg|xl)/, `${rel} must follow v4.5 radius scale without RADIUS.lg/RADIUS.xl`)
  }

  for (const screenRel of techM4AFiles.slice(2)) {
    const src = read(screenRel)
    assert.match(src, /useAppTheme/, `${screenRel} must subscribe to useAppTheme() dual polarity`)
    assert.match(src, /TABULAR_NUMS/, `${screenRel} must apply TABULAR_NUMS`)
    assert.match(src, /fontFamily:\s*MONO_FONT/, `${screenRel} must pair MONO_FONT with TABULAR_NUMS`)
    assert.doesNotMatch(src, /colors=\{\[\s*COLORS\.primary\s*\]\}/, `${screenRel} RefreshControl must use high-contrast accentFg`)
    assert.match(src, /accessibilityRole/, `${screenRel} must expose accessibilityRole`)
    assert.match(src, /accessibilityLabel/, `${screenRel} must expose accessibilityLabel`)
    assert.match(src, /(height|minHeight):\s*(44|48|54|64|72)/, `${screenRel} must enforce >=44pt touch targets`)
    assert.doesNotMatch(src, /minHeight:\s*(?:[1-9]|[123]\d|4[0-3])\b/, `${screenRel} must not use sub-44pt interactive minHeight targets`)
  }

  assert.match(read("app/(tech)/_layout.tsx"), /useAppTheme/, "(tech)/_layout.tsx must subscribe to useAppTheme()")

  const profileSrc = read("app/(tech)/profile.tsx")
  assert.match(profileSrc, /APARIENCIA ORVA/, "(tech)/profile.tsx must expose ORVA polarity switcher")
  assert.match(profileSrc, /setPreference/, "(tech)/profile.tsx must call useAppTheme().setPreference")
  assert.match(profileSrc, /ORVA · v1\.0\.0/, "(tech)/profile.tsx must brand footer as ORVA · v1.0.0")
  assert.match(profileSrc, /Escuela ORVA/, "(tech)/profile.tsx must brand academy as Escuela ORVA")

  const newQuoteSrc = read("app/(tech)/quotation/[id]/new.tsx")
  assert.match(newQuoteSrc, /zoomCloseBtn:\s*\{[\s\S]*?width:\s*44,[\s\S]*?height:\s*44,/, "quotation/[id]/new.tsx zoomCloseBtn must be 44x44pt")
})

test("Ola M4B1-12: Tech dashboard, jobs, and wallet comply with ORVA v4.5 dual polarity, WCAG AA, MONO_FONT, 44pt targets, and strict TS", () => {
  const m4b1Files = [
    "app/(tech)/dashboard.tsx",
    "app/(tech)/jobs.tsx",
    "app/(tech)/wallet.tsx",
  ]

  for (const rel of m4b1Files) {
    const src = read(rel)
    assert.match(src, /useAppTheme/, `${rel} must subscribe to useAppTheme() dual polarity`)
    assert.match(src, /TABULAR_NUMS/, `${rel} must apply TABULAR_NUMS`)
    assert.match(src, /fontFamily:\s*MONO_FONT/, `${rel} must pair MONO_FONT with TABULAR_NUMS`)
    assert.doesNotMatch(src, /LinearGradient/i, `${rel} must not use LinearGradient`)
    assert.doesNotMatch(src, /\bTec360\b|tec360|Escuela\s+Tec\b/i, `${rel} must remove legacy Tec360/Escuela Tec branding`)
    assert.doesNotMatch(src, /\bSENA\b/i, `${rel} must not mention SENA`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any casts`)
    assert.doesNotMatch(src, /[🎁📊📡🔩🧰🚚📦👑✅💰🚀]/u, `${rel} must not use UI emojis`)
    assert.doesNotMatch(
      src,
      /#0f172a|#1f1315|#13221D|#020617|#c084fc|#f59e0b|#fb923c|#34d399|#fb7185|#a855f7|#facc15|#fbbf24|#fde68a|#93c5fd|#c4b5fd|#94a3b8|#ef4444|#cbd5e1|#f8fafc/i,
      `${rel} must eliminate legacy off-palette hexes`
    )
    assert.doesNotMatch(src, /RADIUS\.(lg|xl)/, `${rel} must follow v4.5 radius scale without RADIUS.lg/RADIUS.xl`)
    assert.doesNotMatch(src, /colors=\{\[\s*COLORS\.primary\s*\]\}/, `${rel} RefreshControl must use high-contrast accentFg`)
    assert.match(src, /accessibilityRole/, `${rel} must expose accessibilityRole`)
    assert.match(src, /accessibilityLabel/, `${rel} must expose accessibilityLabel`)
    assert.match(src, /(height|minHeight):\s*(44|48|54|72)/, `${rel} must enforce >=44pt touch targets`)
    assert.doesNotMatch(src, /minHeight:\s*(?:[1-9]|[123]\d|4[0-3])\b/, `${rel} must not use sub-44pt interactive minHeight targets`)
  }

  const walletSrc = read("app/(tech)/wallet.tsx")
  assert.doesNotMatch(walletSrc, /polarity="dark"/, "wallet.tsx StatusLed must inherit dual polarity")
  assert.match(walletSrc, /headerBtn:\s*\{[\s\S]*?width:\s*44,[\s\S]*?height:\s*44,/, "wallet.tsx headerBtn must be 44x44pt")

  const dashSrc = read("app/(tech)/dashboard.tsx")
  assert.match(dashSrc, /Escuela ORVA/, "dashboard.tsx must brand campus as Escuela ORVA")
  assert.match(dashSrc, /zoomCloseBtn:\s*\{[\s\S]*?width:\s*44,[\s\S]*?height:\s*44,/, "dashboard.tsx zoomCloseBtn must be 44x44pt")
})

test("Ola M4B2-13: Tech GPS wizard, taller console, and live service telemetry comply with ORVA v4.5 dual polarity, WCAG AA, MONO_FONT, 44pt targets, and strict TS", () => {
  const m4b2Files = [
    "app/(tech)/gps.tsx",
    "app/(tech)/taller.tsx",
    "app/(tech)/service/[id].tsx",
  ]

  for (const rel of m4b2Files) {
    const src = read(rel)
    assert.match(src, /useAppTheme/, `${rel} must subscribe to useAppTheme() dual polarity`)
    assert.match(src, /TABULAR_NUMS/, `${rel} must apply TABULAR_NUMS`)
    assert.match(src, /fontFamily:\s*MONO_FONT/, `${rel} must pair MONO_FONT with TABULAR_NUMS`)
    assert.doesNotMatch(src, /LinearGradient/i, `${rel} must not use LinearGradient`)
    assert.doesNotMatch(src, /\bTec360\b|tec360|TEC\s+360|Escuela\s+Tec\b/i, `${rel} must remove legacy Tec360/TEC 360/Escuela Tec branding`)
    assert.doesNotMatch(src, /\bSENA\b/i, `${rel} must not mention SENA`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any casts`)
    assert.doesNotMatch(src, /[🚗📍🔧✅🕒🧰🚚📋⏳💰🎉🎁📊📡🔩📦👑🚀]/u, `${rel} must not use UI emojis`)
    assert.doesNotMatch(
      src,
      /#00F0FF|#1e1b4b|#141722|#050810|#0f172a|#7c3aed|#8b5cf6|#a855f7|#22c55e|#16a34a|#34d399|#3b82f6|#2563eb|#f59e0b|#d97706|#eab308|#ef4444|#f97316|#ea580c|#f87171|#fbbf24|#fde68a|#c4b5fd|#a78bfa|#86efac|#4ade80|#60a5fa|#93c5fd|#6b7280|#9ca3af|#18181b|#555872|#f0f0f5|#f8fafc|#cbd5e1/i,
      `${rel} must eliminate legacy off-palette hexes`
    )
    assert.doesNotMatch(src, /RADIUS\.(lg|xl)/, `${rel} must follow v4.5 radius scale without RADIUS.lg/RADIUS.xl`)
    assert.doesNotMatch(src, /colors=\{\[\s*COLORS\.primary\s*\]\}/, `${rel} RefreshControl must use high-contrast accentFg`)
    assert.match(src, /accessibilityRole/, `${rel} must expose accessibilityRole`)
    assert.match(src, /accessibilityLabel/, `${rel} must expose accessibilityLabel`)
    assert.match(src, /(height|minHeight):\s*(44|46|48|54|56|60)/, `${rel} must enforce >=44pt touch targets`)
    assert.doesNotMatch(src, /minHeight:\s*(?:[1-9]|[123]\d|4[0-3])\b/, `${rel} must not use sub-44pt interactive minHeight targets`)
  }

  const gpsSrc = read("app/(tech)/gps.tsx")
  assert.match(gpsSrc, /<OrvaLogo\b/, "(tech)/gps.tsx must use official OrvaLogo component")
  assert.match(gpsSrc, /IR A ESCUELA ORVA →/, "(tech)/gps.tsx must point certification gate to Escuela ORVA")
  assert.doesNotMatch(gpsSrc, /Array</, "(tech)/gps.tsx must avoid Array<T> syntax")
  assert.match(gpsSrc, /monoPlate/, "(tech)/gps.tsx must apply monospace tabular styling to active service plate chips")
  assert.doesNotMatch(gpsSrc, /},\s*\[modelId,\s*simPlanId\]\)/, "(tech)/gps.tsx loadTechGps must not re-fetch on chip selection")

  const tallerSrc = read("app/(tech)/taller.tsx")
  assert.match(tallerSrc, /<OrvaLogo\b/, "(tech)/taller.tsx must use official OrvaLogo component")
  assert.match(tallerSrc, /memberRemoveBtn:\s*\{[\s\S]*?width:\s*44,[\s\S]*?height:\s*44,/, "(tech)/taller.tsx remove button must be 44x44pt")
  assert.doesNotMatch(tallerSrc, /newEmail/, "(tech)/taller.tsx must not retain unused newEmail state")
  assert.doesNotMatch(tallerSrc, /backgroundColor:\s*COLORS\.primary/, "(tech)/taller.tsx operational controls must use monochromatic neumorphism + StatusLed")

  const svcSrc = read("app/(tech)/service/[id].tsx")
  assert.match(svcSrc, /theme=\{polarity\}/, "(tech)/service/[id].tsx TecMapView must bind theme={polarity}")
  assert.match(svcSrc, /<GradientRoute[^>]*isDark=\{isDark\}/, "(tech)/service/[id].tsx GradientRoute must pass isDark={isDark}")
  assert.match(svcSrc, /if\s*\(\s*res\.ok\s*\)/, "(tech)/service/[id].tsx fetchRouteCoordinates must check res.ok before .json()")
  assert.doesNotMatch(svcSrc, /AIzaSy/, "(tech)/service/[id].tsx must not hardcode fallback Google Maps API key")
  assert.doesNotMatch(svcSrc, /backgroundColor:\s*COLORS\.primary/, "(tech)/service/[id].tsx operational controls must use monochromatic neumorphism + StatusLed")
  assert.match(svcSrc, /Comisión ORVA \(10%\)/, "(tech)/service/[id].tsx must brand commission as ORVA")
  assert.doesNotMatch(svcSrc, /darkMapStyle/, "(tech)/service/[id].tsx must remove dead darkMapStyle")
  assert.match(svcSrc, /phoneBtn:\s*\{[\s\S]*?width:\s*44,[\s\S]*?height:\s*44,/, "(tech)/service/[id].tsx phoneBtn must be 44x44pt")
  assert.match(svcSrc, /zoomCloseBtn:\s*\{[\s\S]*?width:\s*44,[\s\S]*?height:\s*44,/, "(tech)/service/[id].tsx zoomCloseBtn must be 44x44pt")
})

test("Ola M4C-14: Escuela ORVA catalog, course detail, lesson viewer, quiz, and certificate comply with ORVA v4.5 dual polarity, WCAG AA, MONO_FONT, 44pt targets, and strict TS", () => {
  const m4cFiles = [
    "app/(tech)/escuela/index.tsx",
    "app/(tech)/escuela/[slug].tsx",
    "app/(tech)/escuela/[slug]/leccion/[lessonSlug].tsx",
    "app/(tech)/escuela/[slug]/quiz.tsx",
    "app/(tech)/escuela/certificado/[code].tsx",
  ]

  for (const rel of m4cFiles) {
    const src = read(rel)
    assert.match(src, /useAppTheme/, `${rel} must subscribe to useAppTheme() dual polarity`)
    assert.match(src, /<NeuFlatReadout\b/, `${rel} must use NeuFlatReadout for 0px readout surfaces`)
    assert.match(src, /TABULAR_NUMS/, `${rel} must apply TABULAR_NUMS`)
    assert.match(src, /fontFamily:\s*MONO_FONT/, `${rel} must pair MONO_FONT with TABULAR_NUMS`)
    assert.doesNotMatch(src, /LinearGradient/i, `${rel} must not use LinearGradient`)
    assert.doesNotMatch(src, /\bTec360\b|tec360|TEC\s+360|Escuela\s+Tec\b/i, `${rel} must remove legacy Tec360/TEC 360/Escuela Tec branding`)
    assert.doesNotMatch(src, /\bSENA\b/i, `${rel} must not mention SENA`)
    assert.doesNotMatch(src, /:\s*any\b|as\s+any\b/, `${rel} must eliminate TypeScript any casts`)
    assert.doesNotMatch(src, /backgroundColor:\s*COLORS\.primary/, `${rel} operational controls must use monochromatic neumorphism + StatusLed`)
    assert.doesNotMatch(src, /boxShadow:\s*['"][^'"]*124,58,237/i, `${rel} must not use violet glow boxShadow`)
    assert.doesNotMatch(
      src,
      /#15171D|#1E212B|#12141A|#ec4899|#c4b5fd|#a78bfa|#34d399|#60a5fa|#f87171|#fbbf24/i,
      `${rel} must eliminate legacy off-palette hexes`
    )
    assert.doesNotMatch(src, /RADIUS\.(lg|xl)/, `${rel} must follow v4.5 radius scale without RADIUS.lg/RADIUS.xl`)
    assert.match(src, /accessibilityRole/, `${rel} must expose accessibilityRole`)
    assert.match(src, /accessibilityLabel/, `${rel} must expose accessibilityLabel`)
    assert.match(src, /(height|minHeight):\s*(44|48|56)/, `${rel} must enforce >=44pt touch targets`)
    assert.doesNotMatch(src, /minHeight:\s*(?:[1-9]|[123]\d|4[0-3])\b/, `${rel} must not use sub-44pt interactive minHeight targets`)
  }

  const indexSrc = read("app/(tech)/escuela/index.tsx")
  assert.match(indexSrc, /<OrvaLogo\b[^>]*badgeLabel="ESCUELA"/, "escuela/index.tsx must use OrvaLogo ESCUELA badge")
  assert.match(indexSrc, /Obligatorio ORVA/, "escuela/index.tsx must label required courses as Obligatorio ORVA")
  assert.match(indexSrc, /colors=\{\[accentFg\]\}/, "escuela/index.tsx RefreshControl must use high-contrast accentFg")
  assert.match(indexSrc, /palette\.obsidian/, "escuela/index.tsx amber badges must include #0B0B0D bezel in light polarity")
  assert.match(indexSrc, /<StatusLed\s+tone=\{diffConfig\.led\}\s+polarity="dark"\s*\/>/, "escuela/index.tsx dark diffPill LED must use dark polarity for crisp perimeter")
  assert.match(indexSrc, /loadError/, "escuela/index.tsx must handle catalog load failures with retry UI")

  const detailSrc = read("app/(tech)/escuela/[slug].tsx")
  assert.match(detailSrc, /if\s*\(\s*!course\s*\)/, "escuela/[slug].tsx must render retry/error state when course fails to load")
  assert.match(detailSrc, /palette\.obsidian/, "escuela/[slug].tsx amber pills/icons must include #0B0B0D bezel in light polarity")

  const lessonSrc = read("app/(tech)/escuela/[slug]/leccion/[lessonSlug].tsx")
  assert.match(lessonSrc, /safeOpenHttpsBrowser/, "lesson viewer must enforce safeOpenHttpsBrowser")
  assert.match(lessonSrc, /if\s*\(\s*!lesson\s*\)/, "lesson viewer must render retry/error state when lesson fails to load")
  assert.match(lessonSrc, /numberBadgeText:\s*\{[\s\S]*?color:\s*palette\.text/, "numberBadgeText must use palette.text for >=4.5:1 light-mode contrast")

  const quizSrc = read("app/(tech)/escuela/[slug]/quiz.tsx")
  assert.match(quizSrc, /if\s*\(\s*questions\.length\s*===\s*0\s*\)/, "quiz.tsx must guard against empty questions array")
  assert.match(quizSrc, /if\s*\(\s*loadError\s*\)/, "quiz.tsx must distinguish load errors from empty question bank")
  assert.match(quizSrc, /accessibilityRole="radiogroup"/, "quiz.tsx options must expose radiogroup role")
  assert.match(quizSrc, /styles\.resultScroll[\s\S]*?DOCK_CLEARANCE\s*\+\s*insets\.bottom/, "quiz.tsx resultScroll must clear bottom safe area/dock")

  const certSrc = read("app/(tech)/escuela/certificado/[code].tsx")
  assert.match(certSrc, /<OrvaLogo\b[^>]*badgeLabel="CERTIFICADO"/, "certificado/[code].tsx must use OrvaLogo CERTIFICADO badge")
  assert.match(certSrc, /safeOpenHttpsBrowser/, "certificado/[code].tsx must use safeOpenHttpsBrowser for PDF download")
  assert.doesNotMatch(certSrc, /WebBrowser\.openBrowserAsync/, "certificado/[code].tsx must delegate browser opening to safeOpenHttpsBrowser")
  assert.match(certSrc, /if\s*\(\s*!cert\s*\)/, "certificado/[code].tsx must render retry/error state when certificate fails to load")
  assert.doesNotMatch(certSrc, /divider:\s*\{[\s\S]*?backgroundColor:\s*palette\.amber/, "certificado/[code].tsx divider must use borderNeutral instead of low-contrast amber")
})

test("Ola UX2-15: Mobile P0 UX remediation eliminates premature settlement exit, cognitive clutter, solid violet buttons, and broken steppers", () => {
  const techServiceSrc = read("app/(tech)/service/[id].tsx")
  assert.doesNotMatch(techServiceSrc, /DASHBOARD_ROUTE/, "tech/service/[id].tsx must not retain legacy DASHBOARD_ROUTE redirect on completion")
  assert.doesNotMatch(techServiceSrc, /router\.replace\(DASHBOARD_ROUTE\)/, "tech/service/[id].tsx must retain technician on screen to see net settlement and payment CTA")
  assert.match(techServiceSrc, /cashModalVisible[\s\S]*?CONFIRMAR COBRO →/, "tech/service/[id].tsx must provide cross-platform cash collection modal")

  const clientServicesSrc = read("app/(client)/services.tsx")
  assert.match(clientServicesSrc, /NeuButton/, "client/services.tsx must use NeuButton for monochromatic empty CTA")
  assert.doesNotMatch(clientServicesSrc, /newButton:|filterChip:/, "client/services.tsx must remove duplicate + header button and redundant filter chip row")
  assert.match(clientServicesSrc, /accessibilityRole="tablist"/, "client/services.tsx HUD KPI cards must act as unified tablist filter")
  assert.doesNotMatch(clientServicesSrc, /heroActionBtn[\s\S]{0,120}COLORS\.primary/, "client/services.tsx heroActionBtn must use monochromatic ORVA styling")
  assert.match(clientServicesSrc, /<TecMapView[\s\S]*?theme=\{polarity\}/, "client/services.tsx map must bind theme={polarity}")

  const clientGpsSrc = read("app/(client)/gps.tsx")
  assert.match(clientGpsSrc, /activeTab.*setActiveTab/, "client/gps.tsx must segment live telemetry and management via activeTab")
  assert.match(clientGpsSrc, /<Modal\b[\s\S]*?speed_kmh/, "client/gps.tsx must render tactical engine confirmation modal with live speed telemetry")
  assert.match(clientGpsSrc, /SolicitarServicioButton/, "client/gps.tsx must preserve direct SolicitarServicioButton CTA")
  assert.doesNotMatch(clientGpsSrc, /lineCard:/, "client/gps.tsx must remove redundant 3x lineCard stack")

  const waitingSrc = read("app/(client)/waiting/[id].tsx")
  assert.match(waitingSrc, /<NeuButton\b[\s\S]*?Chat con Técnico/i, "client/waiting/[id].tsx must migrate Chat button to NeuButton")
  assert.match(waitingSrc, /msg\.data\.lon\s*\?\?\s*msg\.data\.lng/, "client/waiting/[id].tsx must accept lng from WebSocket location_update payload")
  assert.doesNotMatch(waitingSrc, /chatButton:|chatButtonStandalone:/, "client/waiting/[id].tsx must remove legacy solid violet chat styles")

  const clientServiceSrc = read("app/(client)/service/[id].tsx")
  assert.match(clientServiceSrc, /NeuButton/, "client/service/[id].tsx must use NeuButton for primary expanded CTAs")
  assert.match(clientServiceSrc, /<ServiceProgressStepper\b/, "client/service/[id].tsx must render shared ServiceProgressStepper")
  assert.match(clientServiceSrc, /<TecMapView[\s\S]*?theme=\{polarity\}/, "client/service/[id].tsx map must bind theme={polarity}")
  assert.doesNotMatch(clientServiceSrc, /minHeight:\s*(?:[1-9]|[123]\d|4[0-3])\b/, "client/service/[id].tsx must not declare sub-44pt minHeight")
  assert.doesNotMatch(
    clientServiceSrc,
    /(?:floatingActionBtn|miniInspectBtn|expandBtn|inspectionActionBtn|callBtnFull)[\s\S]{0,140}COLORS\.primary/,
    "client/service/[id].tsx operational buttons must not use solid violet fills"
  )

  const newServiceSrc = read("app/(client)/new-service.tsx")
  assert.match(newServiceSrc, /useLocalSearchParams/, "client/new-service.tsx must support ?mode= deep-link parameter")
  assert.doesNotMatch(newServiceSrc, /El número de denuncia policial es obligatorio/, "client/new-service.tsx recovery mode must not block emergency dispatch on police report")
  assert.doesNotMatch(newServiceSrc, /Título corto \(opcional\)/, "client/new-service.tsx must remove redundant optional short-title input")
  assert.match(newServiceSrc, /stepsTrackWrap/, "client/new-service.tsx 4-step stepper must include continuous progress track")
  assert.match(newServiceSrc, /as unknown as Blob/, "client/new-service.tsx must retain RN FormData photo upload cast")
  assert.match(newServiceSrc, /<TecMapView[\s\S]*?theme=\{polarity\}/, "client/new-service.tsx map must bind theme={polarity}")
  assert.doesNotMatch(newServiceSrc, /COLORS\.onPrimary/, "client/new-service.tsx must not use solid accent fills requiring COLORS.onPrimary")
  assert.doesNotMatch(
    newServiceSrc,
    /backgroundColor:\s*(?:[a-zA-Z_$][\w$.]*\s*\?\s*)?COLORS\.(primary|red)/,
    "client/new-service.tsx operational selectors/CTAs must use monochromatic neumorphism without solid primary/red fills"
  )
})

test("Ola UX3-16: Transversal unification extracts status-meta + ServiceProgressStepper and turns tech GPS into 3-step progressive wizard with __DEV__ guard", () => {
  const statusMetaSrc = read("lib/status-meta.ts")
  assert.match(statusMetaSrc, /SERVICE_STATUS_META/, "status-meta.ts must export SERVICE_STATUS_META")
  assert.match(statusMetaSrc, /getServiceStatusMeta/, "status-meta.ts must export getServiceStatusMeta")
  assert.match(statusMetaSrc, /SERVICE_PROGRESS_STEPS/, "status-meta.ts must export SERVICE_PROGRESS_STEPS")
  assert.match(statusMetaSrc, /getFleetStatusMeta/, "status-meta.ts must export getFleetStatusMeta")

  const stepperSrc = read("components/service/ServiceProgressStepper.tsx")
  assert.match(stepperSrc, /useAppTheme/, "ServiceProgressStepper must subscribe to dual polarity")
  assert.match(stepperSrc, /done\s*\?\s*accentFg\s*:\s*palette\.border/, "ServiceProgressStepper connector must maintain >=3:1 WCAG contrast")
  assert.doesNotMatch(stepperSrc, /opacity:\s*0\.45/, "ServiceProgressStepper must not fade step text below readable contrast")
  assert.match(stepperSrc, /fontFamily:\s*MONO_FONT/, "ServiceProgressStepper must use MONO_FONT")
  assert.match(stepperSrc, /TABULAR_NUMS/, "ServiceProgressStepper must pair MONO_FONT with TABULAR_NUMS")

  assert.match(read("app/(client)/services.tsx"), /getServiceStatusMeta/, "client/services.tsx must consume shared getServiceStatusMeta")
  assert.match(read("app/(client)/service/[id].tsx"), /getServiceStatusMeta/, "client/service/[id].tsx must consume shared getServiceStatusMeta")
  assert.match(read("app/(client)/waiting/[id].tsx"), /<ServiceProgressStepper\b/, "client/waiting/[id].tsx must consume shared ServiceProgressStepper")

  const techGpsSrc = read("app/(tech)/gps.tsx")
  assert.match(techGpsSrc, /wizardStep.*setWizardStep/, "tech/gps.tsx must break registration into 3 progressive steps via wizardStep")
  assert.match(techGpsSrc, /wizardTrackWrap/, "tech/gps.tsx must include continuous stepper progress track")
  assert.match(techGpsSrc, /__DEV__\s*\?\s*\([\s\S]*?SIMULAR FIX →/, "tech/gps.tsx must guard SIMULAR FIX behind __DEV__")
  assert.match(techGpsSrc, /getFleetStatusMeta/, "tech/gps.tsx must translate device statuses via getFleetStatusMeta")
})

test("Codework: Android camera recovery, camera/gallery picker, and 401 refresh retry without deadlock", () => {
  const pendingPhotoPath = path.join(mobileRoot, "lib/pending-photo.ts")
  assert.ok(fs.existsSync(pendingPhotoPath), "lib/pending-photo.ts must exist")

  const pendingPhotoSrc = read("lib/pending-photo.ts")
  assert.match(pendingPhotoSrc, /expo-secure-store/, "pending-photo.ts must persist context in SecureStore")
  assert.match(pendingPhotoSrc, /export async function savePendingServicePhoto/, "pending-photo.ts must export savePendingServicePhoto")
  assert.match(pendingPhotoSrc, /export async function getPendingServicePhoto/, "pending-photo.ts must export getPendingServicePhoto")
  assert.match(pendingPhotoSrc, /export async function clearPendingServicePhoto/, "pending-photo.ts must export clearPendingServicePhoto")

  const indexSrc = read("app/index.tsx")
  assert.match(indexSrc, /getPendingServicePhoto/, "app/index.tsx must check getPendingServicePhoto before redirecting to dashboard")
  assert.match(indexSrc, /\/\(tech\)\/service\/\[id\]/, "app/index.tsx must resume pending technician service route after camera activity recreation")

  const techServiceSrc = read("app/(tech)/service/[id].tsx")
  assert.match(techServiceSrc, /requestCameraPermissionsAsync/, "tech/service/[id].tsx must request camera permission")
  assert.match(techServiceSrc, /requestMediaLibraryPermissionsAsync/, "tech/service/[id].tsx must request gallery permission")
  assert.match(techServiceSrc, /launchImageLibraryAsync/, "tech/service/[id].tsx must allow choosing photo from gallery")
  assert.match(techServiceSrc, /getPendingResultAsync/, "tech/service/[id].tsx must recover lost Android photo via getPendingResultAsync")
  assert.match(techServiceSrc, /savePendingServicePhoto/, "tech/service/[id].tsx must persist pending photo before opening picker")
  assert.match(techServiceSrc, /clearPendingServicePhoto/, "tech/service/[id].tsx must clear pending photo after completion/cancellation")

  const apiSrc = read("lib/api.ts")
  assert.match(apiSrc, /onRefreshFailed/, "mobile/lib/api.ts must reject queued subscribers when refresh fails")
  assert.match(apiSrc, /if\s*\(!isRefreshing\)[\s\S]{0,450}return await fetch\(endpointUrl/, "mobile/lib/api.ts must retry and return directly inside if (!isRefreshing) without deadlocking")
})

test("Codework: Mobile auth surfaces Firebase billing/config errors and restricts legacy OTP fallback to __DEV__", () => {
  const loginSrc = read("app/(auth)/login.tsx")
  assert.match(loginSrc, /auth\/billing-not-enabled/, "login.tsx must map auth/billing-not-enabled clearly")
  assert.match(loginSrc, /auth\/operation-not-allowed/, "login.tsx must map auth/operation-not-allowed clearly")
  assert.match(loginSrc, /if\s*\(__DEV__\)[\s\S]{0,160}requestOTP\(/, "login.tsx must only fallback to requestOTP in __DEV__")

  const verifySrc = read("app/(auth)/verify.tsx")
  assert.match(verifySrc, /provider === 'legacy' && __DEV__/, "verify.tsx must only call legacy verifyOTP when provider === 'legacy' && __DEV__")
})

test("Codework: Android QA kit (ARTEMIS gitignore, critical journeys, and emulator launcher script)", () => {
  const rootGitignore = fs.readFileSync(path.resolve(mobileRoot, "..", ".gitignore"), "utf8")
  assert.match(rootGitignore, /tools\/artemis\//, ".gitignore must exclude cloned tools/artemis/")

  const journeysPath = path.join(mobileRoot, "qa/critical-journeys.md")
  assert.ok(fs.existsSync(journeysPath), "mobile/qa/critical-journeys.md must exist")
  const journeys = read("qa/critical-journeys.md")
  for (const kw of ["Firebase", "Onboarding", "Bre-B", "MainActivity", "GPS", "logcat"]) {
    assert.ok(journeys.includes(kw), `critical-journeys.md must document ${kw} check`)
  }

  const runnerPath = path.join(mobileRoot, "qa/run-android-qa.ps1")
  assert.ok(fs.existsSync(runnerPath), "mobile/qa/run-android-qa.ps1 must exist")
  const runner = read("qa/run-android-qa.ps1")
  assert.match(runner, /com\.tec360\.seguridad/, "run-android-qa.ps1 must launch com.tec360.seguridad")
  assert.match(runner, /tec360-seguridad-latest\.apk/, "run-android-qa.ps1 must install tec360-seguridad-latest.apk")
})

test("Codework: Mobile global ServiceAcceptedBanner listens to /api/ws/user and respects reduced motion", () => {
  const layoutSrc = read("app/_layout.tsx")
  const bannerSrc = read("components/ServiceAcceptedBanner.tsx")
  const wsSrc = read("lib/websocket.ts")

  assert.match(layoutSrc, /<ServiceAcceptedBanner\s*\/>/, "app/_layout.tsx must mount ServiceAcceptedBanner globally")
  assert.match(wsSrc, /export function getMobileWsBase/, "mobile/lib/websocket.ts must export getMobileWsBase")
  assert.match(bannerSrc, /\/api\/ws\/user\?token=/, "ServiceAcceptedBanner must subscribe to /api/ws/user")
  assert.match(bannerSrc, /useReducedMotion/, "ServiceAcceptedBanner must honor useReducedMotion")
  assert.match(bannerSrc, /minHeight:\s*44/, "ServiceAcceptedBanner controls must meet 44pt touch target")
})

test("Codework: Mobile Firebase Phone Auth handles reCAPTCHA timeout, auto-verification, and captcha error codes", () => {
  const fbSrc = read("lib/firebase-auth.ts")
  const loginSrc = read("app/(auth)/login.tsx")

  assert.match(fbSrc, /FIREBASE_OTP_TIMEOUT_MS/, "firebase-auth.ts must define explicit OTP timeout")
  assert.match(fbSrc, /Promise\.race\(/, "firebase-auth.ts must race signInWithPhoneNumber against timeout")
  assert.match(fbSrc, /subscribeMobileFirebaseAutoVerify/, "firebase-auth.ts must expose auto-verify subscription")
  assert.match(fbSrc, /onAuthStateChanged/, "firebase-auth.ts must listen to onAuthStateChanged for instant Android verification")

  assert.match(loginSrc, /auth\/captcha-check-failed/, "login.tsx must map auth/captcha-check-failed")
  assert.match(loginSrc, /auth\/web-context-cancelled/, "login.tsx must map auth/web-context-cancelled")
  assert.match(loginSrc, /auth\/network-request-failed/, "login.tsx must map auth/network-request-failed")
  assert.match(loginSrc, /auth\/timeout/, "login.tsx must map auth/timeout")
  assert.match(loginSrc, /subscribeMobileFirebaseAutoVerify/, "login.tsx must handle Android auto-verification")
  assert.match(loginSrc, /verifyFirebaseToken/, "login.tsx must exchange auto-verified Firebase idToken with backend")
})

test("Codework: Mobile OTP verification enforces sms-otp autofill, 15s spam hint, and clear too-many-requests guidance", () => {
  const verifySrc = read("app/(auth)/verify.tsx")
  const loginSrc = read("app/(auth)/login.tsx")

  assert.match(verifySrc, /autoComplete="sms-otp"/, "verify.tsx must enable Android sms-otp autofill")
  assert.match(verifySrc, /textContentType="oneTimeCode"/, "verify.tsx must enable iOS oneTimeCode autofill")
  assert.match(verifySrc, /15000/, "verify.tsx must trigger spam hint after 15 seconds")
  assert.match(verifySrc, /Spam y bloqueados/, "verify.tsx must instruct users to check Spam y bloqueados")
  assert.match(loginSrc, /auth\/too-many-requests[\s\S]{0,160}varias horas/, "login.tsx must warn that Firebase block can last varias horas")
})

test("Codework+Brandingwork: Mobile new-service compacts bottomActions, binds amber LEDs in mechanics mode, and enforces required fields", () => {
  const src = read("app/(client)/new-service.tsx")

  assert.doesNotMatch(
    src,
    /paddingBottom:\s*Math\.max\(insets\.bottom,\s*16\)\s*\+\s*84/,
    "new-service.tsx bottomActions must not add +84 extra dock gap on top of NeuTabBar"
  )
  assert.match(src, /bottomActions:\s*\{[\s\S]*?paddingTop:\s*10/, "new-service.tsx bottomActions must use compact paddingTop: 10")
  assert.match(
    src,
    /const\s+activeModeColor\s*=\s*isMechanics\s*\?\s*COLORS\.amber\s*:\s*COLORS\.primary/,
    "new-service.tsx must derive activeModeColor from formMode === 'mechanics'"
  )
  assert.match(
    src,
    /const\s+activeModeLed:\s*'amber'\s*\|\s*'violet'\s*=\s*isMechanics\s*\?\s*'amber'\s*:\s*'violet'/,
    "new-service.tsx must derive activeModeLed from formMode === 'mechanics'"
  )
  assert.match(src, /borderLeftColor:\s*active\s*\?\s*activeModeColor\s*:\s*palette\.border/)
  assert.match(src, /<StatusLed\s+tone=\{active\s*\?\s*activeModeLed\s*:\s*'neutral'\}/)
  assert.match(src, /recHasGps[\s\S]{0,900}borderLeftColor:\s*active\s*\?\s*COLORS\.red\s*:\s*palette\.border/)
  assert.match(src, /vehicleModel\.trim\(\)\.length\s*<\s*2/)
  assert.match(src, /vehiclePlate\.trim\(\)\.length\s*<\s*5/)
  assert.match(src, /trimmedAddress\.length\s*<\s*5/)
  assert.match(src, /targetCity\.length\s*<\s*2/)
  assert.match(src, /recVehicleModel\.trim\(\)\.length\s*<\s*2/)
  assert.match(src, /recVehiclePlate\.trim\(\)\.length\s*<\s*5/)
  assert.match(src, /Modelo \*/)
  assert.match(src, /Placa \*/)
  assert.match(src, /Precio ofrecido \*/)
})



