"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CorteMotorButton,
  SolicitarServicioButton,
  StatusLed,
  Token24hButton,
} from "@/components/ui/button"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { cn } from "@/lib/utils"

/* Preserve legacy export so no external imports fail */
export const SERVICE_VIDEOS: Record<
  "instalacion" | "recuperacion" | "mecanica",
  string | null
> = {
  instalacion: null,
  recuperacion: null,
  mecanica: null,
}

interface PillarCard {
  id: "instalacion" | "mecanica" | "recuperacion"
  title: string
  summary: string
  readoutValue: string
  ledTone: "violet" | "amber" | "red"
  ctaLabel: string
  ctaHref: string
}

const PILLAR_CARDS: PillarCard[] = [
  {
    id: "instalacion",
    title: "Instalación de GPS y Cámaras",
    summary:
      "Instalamos GPS oculto y cámara en tu carro, moto o camión sin dañar cables, para que lo ubiques en vivo desde tu celular.",
    readoutValue: "Carros, motos y carga pesada",
    ledTone: "violet",
    ctaLabel: "INSTALAR GPS O CÁMARA →",
    ctaHref: "/servicios/nuevo?tipo=instalacion",
  },
  {
    id: "mecanica",
    title: "Mecánico a Domicilio",
    summary:
      "Un técnico certificado llega donde estés para revisar batería, frenos, llantas o fallas eléctricas y sacarte de apuros.",
    readoutValue: "Llegada promedio en menos de 30 min",
    ledTone: "amber",
    ctaLabel: "PEDIR MECÁNICO AHORA →",
    ctaHref: "/servicios/nuevo?tipo=mecanica",
  },
  {
    id: "recuperacion",
    title: "Apagado Seguro y Recuperación",
    summary:
      "Si te roban el vehículo, detenemos el motor de forma segura desde tu celular y coordinamos la búsqueda 24/7 con la policía.",
    readoutValue: "Respuesta inmediata · Apoyo policial 24/7",
    ledTone: "red",
    ctaLabel: "ACTIVAR RECUPERACIÓN →",
    ctaHref: "/servicios/nuevo?tipo=recuperacion",
  },
]

interface VehicleProfile {
  id: "suv" | "moto" | "carga"
  label: string
  plate: string
  city: string
  coords: string
  voltage: string
  baseSpeed: number
  imgSrc: string
  imgAlt: string
  imgWidth: number
  imgHeight: number
}

const VEHICLE_PROFILES: VehicleProfile[] = [
  {
    id: "suv",
    label: "SUV BLINDADA",
    plate: "MDE-360",
    city: "Medellín · El Poblado",
    coords: "LAT 6.2088° N · LON 75.5671° W",
    voltage: "13.9 V",
    baseSpeed: 54,
    imgSrc: "/images/landing/orva-suv-studio.jpg",
    imgAlt: "SUV blindada en estudio monocromático equipada con telemetría KROVAL Live",
    imgWidth: 1376,
    imgHeight: 768,
  },
  {
    id: "moto",
    label: "MOTOCICLETA",
    plate: "MTK-84G",
    city: "Bogotá · Autopista Norte",
    coords: "LAT 4.6533° N · LON 74.0548° W",
    voltage: "12.7 V",
    baseSpeed: 62,
    imgSrc: "/images/landing/orva-moto-studio.jpg",
    imgAlt: "Motocicleta táctica en estudio monocromático equipada con telemetría KROVAL Live",
    imgWidth: 1376,
    imgHeight: 768,
  },
  {
    id: "carga",
    label: "CARGA B2B",
    plate: "TRK-902",
    city: "Cali · Corredor Yumbo",
    coords: "LAT 3.5831° N · LON 76.4952° W",
    voltage: "24.4 V",
    baseSpeed: 48,
    imgSrc: "/images/landing/hero-fleet-trio-v4.png",
    imgAlt: "Flota mixta KROVAL Flotas de carga pesada, SUV y motocicleta",
    imgWidth: 1376,
    imgHeight: 768,
  },
]

interface TelemetryModule {
  code: "MOD-01" | "MOD-02" | "MOD-03" | "MOD-04"
  title: string
  spec: string
  detail: string
  tone: "violet" | "amber" | "red"
  x: number
  y: number
}

const TELEMETRY_MODULES: TelemetryModule[] = [
  {
    code: "MOD-01",
    title: "KROVAL LIVE · TELEMETRÍA TRACCAR 4G",
    spec: "PULSO 10S · ANTI-JAMMER",
    detail: "Transmisión satelital continua con memoria interna en túneles o zonas sin cobertura.",
    tone: "violet",
    x: 76,
    y: 30,
  },
  {
    code: "MOD-02",
    title: "KROVAL 24/7 · CORTE SEGURO 0 KM/H",
    spec: "GPRS + SMS · 1.1S",
    detail: "Bloqueo progresivo sin daños al motor ni a la ECU mediante doble canal redundante.",
    tone: "red",
    x: 24,
    y: 70,
  },
  {
    code: "MOD-03",
    title: "KROVAL CAMPO · DIAGNÓSTICO OBD-II",
    spec: "VOLTAJE + SALUD ECU",
    detail: "Lectura en vivo de alternador, desconexión de borne y códigos de falla mecánicos.",
    tone: "amber",
    x: 72,
    y: 74,
  },
  {
    code: "MOD-04",
    title: "KROVAL 24/7 · TOKEN POLICIAL 24H",
    spec: "ACCESO TEMPORAL AUDITADO",
    detail: "Genera un enlace de rastreo de solo lectura válido por 24 horas para autoridades o seguros.",
    tone: "red",
    x: 36,
    y: 36,
  },
]

const OPERATION_STEPS = [
  {
    step: "01 / SOLICITUD EN 1 VISTA",
    detail:
      "Eliges servicio KROVAL Live u KROVAL Campo, ubicación en mapa y horario sin formularios fragmentados.",
    metric: "TIEMPO DE RESERVA < 45S",
  },
  {
    step: "02 / DESPACHO CERTIFICADO",
    detail:
      "Un técnico certificado verificado por KROVAL Pro acude a tu ubicación con seguimiento satelital en ruta.",
    metric: "LLEGADA EN SITIO < 30 MIN",
  },
  {
    step: "03 / CONTROL UNIFICADO WEB + APP",
    detail:
      "Web y app móvil comparten exactamente los mismos botones táctiles para rastrear o cortar motor a 0 km/h.",
    metric: "PARIDAD VISUAL 1:1 WEB + APP",
  },
]

const ORVA_MODULES = [
  { name: "KROVAL", role: "Marca madre · App cliente y respaldo", tone: "violet" as const },
  { name: "KROVAL LIVE", role: "Instalaciones OEM + GPS Traccar 10s", tone: "violet" as const },
  { name: "KROVAL CAMPO", role: "Mecánica en sitio y despacho < 30 min", tone: "amber" as const },
  { name: "KROVAL 24/7", role: "Corte seguro 0 km/h y enlace policial", tone: "red" as const },
  { name: "KROVAL FLOTAS", role: "Portal B2B carga pesada, SUV y moto", tone: "violet" as const },
  { name: "KROVAL PRO", role: "Red técnica · RECAUDO DIRECTO · CERO DISPERSIONES", tone: "amber" as const },
]

export function Features() {
  const router = useRouter()
  const [selectedVehicleId, setSelectedVehicleId] = useState<"suv" | "moto" | "carga">("suv")
  const [selectedModCode, setSelectedModCode] = useState<TelemetryModule["code"]>("MOD-01")
  const [consolePolarity, setConsolePolarity] = useState<"dark" | "light">("dark")
  const [isEngineCut, setIsEngineCut] = useState(false)
  const [liveSpeed, setLiveSpeed] = useState(54)
  const [tokenNotice, setTokenNotice] = useState<string | null>(null)

  const activeVehicle =
    VEHICLE_PROFILES.find((v) => v.id === selectedVehicleId) ?? VEHICLE_PROFILES[0]
  const activeModule =
    TELEMETRY_MODULES.find((m) => m.code === selectedModCode) ?? TELEMETRY_MODULES[0]

  useEffect(() => {
    if (isEngineCut) {
      const decel = setInterval(() => {
        setLiveSpeed((prev) => (prev <= 0 ? 0 : Math.max(0, Math.floor(prev * 0.5) - 4)))
      }, 130)
      return () => clearInterval(decel)
    }

    setLiveSpeed(activeVehicle.baseSpeed)
    const tick = setInterval(() => {
      const jitter = Math.floor((Math.random() - 0.5) * 4)
      setLiveSpeed(activeVehicle.baseSpeed + jitter)
    }, 1100)

    return () => clearInterval(tick)
  }, [isEngineCut, activeVehicle.baseSpeed])

  const isLightConsole = consolePolarity === "light"
  const secondaryConsoleInk = isLightConsole ? "text-[#334155]" : "text-[#CBD5E1]"

  return (
    <>
      {/* ════════════════════════════════════════════════════════════════
          SECTION 02: POLARITY BRIDGE + INSET #D8DEE9 LIGHT MONOLITH
         ════════════════════════════════════════════════════════════════ */}
      <section id="servicios" className="scroll-mt-16 bg-[#0B0B0D] px-3 sm:px-6 md:px-10 py-2">
        {/* Continuous #0B0B0D lateral rails frame top ramp, bridge bar, monolith, and bottom ramp */}
        <div className="max-w-7xl mx-auto polarity-monolith">
          {/* Top Atmospheric Decompression Gradient Band */}
          <div
            className="h-12 sm:h-16 rounded-t-[14px] sm:rounded-t-[16px] border-x-[1.5px] border-t-[1.5px] border-[#64748B] polarity-ramp-down"
            aria-hidden="true"
          />

          {/* Inset Silver-Gray Monolith (#D8DEE9) seamless between ramps */}
          <div className="border-x-[1.5px] border-[#64748B] bg-[#D8DEE9] text-[#0B0B0D] p-5 sm:p-8 md:p-12 pt-8 sm:pt-10">
            {/* Monolith Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#64748B]">
              <div className="flex flex-col gap-3">
                <OrvaLogo size="md" tone="obsidian" />
                <h2 className="font-display font-black uppercase text-3xl sm:text-4xl md:text-[2.75rem] leading-[0.98] tracking-[-0.035em] text-[#0B0B0D]">
                  TRES LÍNEAS. CERO FRICCIÓN.
                </h2>
              </div>
            </div>

            {/* 3 Pure White Raised Service Cards (#FFFFFF) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
              {PILLAR_CARDS.map((card) => (
                <article
                  key={card.id}
                  className="neu-surface-light rounded-[8px] p-6 flex flex-col justify-between gap-6"
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-center">
                      <StatusLed
                        tone={card.ledTone}
                        polarity="light"
                        className="w-7 h-2.5 border-[#0B0B0D]"
                      />
                    </div>

                    <h3 className="font-display font-bold text-xl sm:text-2xl tracking-[-0.02em] text-[#0B0B0D]">
                      {card.title}
                    </h3>

                    <p className="text-sm text-[#334155] leading-relaxed">
                      {card.summary}
                    </p>
                  </div>

                  <div className="flex flex-col gap-4">
                    {/* Flat 0px Data Cell (#E8ECF4) */}
                    <div className="flat-readout-light px-3.5 py-2.5 font-mono">
                      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[#0B0B0D]">
                        {card.readoutValue}
                      </span>
                    </div>

                    {/* Cloned Operational Control matching Section 03 and Mobile App */}
                    {card.ledTone === "red" ? (
                      <CorteMotorButton
                        polarity="light"
                        label={card.ctaLabel}
                        onClick={() => router.push(card.ctaHref)}
                        className="w-full justify-between"
                      />
                    ) : (
                      <SolicitarServicioButton
                        polarity="light"
                        ledTone={card.ledTone}
                        label={card.ctaLabel}
                        onClick={() => router.push(card.ctaHref)}
                        className="w-full justify-between"
                      />
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>

          {/* Bottom Recompression Ramp into Gunmetal Operational Console */}
          <div
            className="h-16 sm:h-24 rounded-b-[14px] sm:rounded-b-[16px] border-x-[1.5px] border-b-[1.5px] border-[#64748B] polarity-ramp-up"
            aria-hidden="true"
          />
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════
          SECTION 03: KROVAL LIVE OPERATIONAL CONSOLE & CLONED CONTROLS
         ════════════════════════════════════════════════════════════════ */}
      <section
        id="telemetria"
        className={cn(
          "scroll-mt-16 py-16 md:py-24 border-y border-[#232429] transition-colors motion-reduce:transition-none duration-200",
          isLightConsole
            ? "bg-[#D8DEE9] text-[#0B0B0D]"
            : "bg-[#16181D] text-[#E2E8F0]"
        )}
      >
        <div id="anatomia" className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col gap-8">
          {/* Operational Header + Dual-Mode Parity Switch */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-[#64748B]">
            <div className="flex flex-col gap-2">
              <span
                className={cn(
                  "font-mono text-[11px] font-bold uppercase tracking-[0.14em]",
                  secondaryConsoleInk
                )}
              >
                03 / KROVAL LIVE · TELEMETRÍA TRACCAR &amp; CONTROL UNIFICADO
              </span>
              <h2 className="font-display font-black uppercase text-2xl sm:text-4xl tracking-[-0.03em]">
                PARIDAD OPERATIVA WEB + APP
              </h2>
            </div>

            {/* Vehicle Preset Tabs + Surface Polarity Preview */}
            <div className="flex flex-wrap items-center gap-2.5">
              {VEHICLE_PROFILES.map((profile) => {
                const selected = profile.id === selectedVehicleId
                return (
                  <button
                    key={profile.id}
                    type="button"
                    onClick={() => {
                      setSelectedVehicleId(profile.id)
                      setIsEngineCut(false)
                    }}
                    aria-pressed={selected}
                    className={cn(
                      "h-10 px-3.5 rounded-[6px] font-mono text-[11px] font-bold uppercase tracking-[0.1em] cursor-pointer",
                      isLightConsole
                        ? selected
                          ? "neu-inset-light"
                          : "neu-raised-light"
                        : selected
                          ? "neu-inset-dark"
                          : "neu-raised-dark"
                    )}
                  >
                    {profile.label}
                  </button>
                )
              })}

              <button
                type="button"
                aria-pressed={isLightConsole}
                onClick={() =>
                  setConsolePolarity((p) => (p === "dark" ? "light" : "dark"))
                }
                className={cn(
                  "h-10 px-3.5 rounded-[6px] font-mono text-[11px] font-bold uppercase tracking-[0.1em] cursor-pointer inline-flex items-center gap-2",
                  isLightConsole ? "neu-raised-light" : "neu-raised-dark"
                )}
              >
                <StatusLed tone="neutral" polarity={consolePolarity} />
                <span>{isLightConsole ? "MODO CLARO" : "MODO OSCURO"}</span>
              </button>
            </div>
          </div>

          {/* 12-Column Split: Anatomical Stage + Cloned Controls */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left 7 Cols: Interactive Plate & Flat 0px Telemetry Bar */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex flex-col border border-[#64748B] bg-[#0B0B0D]">
                {/* Top Telemetry HUD Strip above plate to guarantee zero pin collisions */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[#64748B] bg-[#16181D]">
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#E2E8F0]">
                    UNIDAD: <strong>{activeVehicle.plate}</strong> · {activeVehicle.city}
                  </div>
                  <div
                    className={cn(
                      "px-2.5 py-0.5 border font-mono text-[10px] font-bold uppercase tracking-[0.12em] inline-flex items-center gap-1.5",
                      isEngineCut
                        ? "bg-[#D91E36] text-white border-[#0B0B0D]"
                        : "bg-[#121317] text-[#E2E8F0] border-[#64748B]"
                    )}
                  >
                    {isEngineCut ? "BLOQUEO 0 KM/H ACTIVO" : "KROVAL LIVE ACTIVO"}
                  </div>
                </div>

                <div className="relative aspect-[16/10] w-full bg-[#0B0B0D] overflow-hidden select-none">
                  <img
                    src={activeVehicle.imgSrc}
                    alt={activeVehicle.imgAlt}
                    width={activeVehicle.imgWidth}
                    height={activeVehicle.imgHeight}
                    loading="lazy"
                    className="w-full h-full object-cover object-center opacity-90"
                  />

                  {/* Interactive Flat 0px Module Markers */}
                  {TELEMETRY_MODULES.map((mod) => {
                    const active = mod.code === selectedModCode
                    return (
                      <button
                        key={mod.code}
                        type="button"
                        onClick={() => setSelectedModCode(mod.code)}
                        style={{ left: `${mod.x}%`, top: `${mod.y}%` }}
                        aria-pressed={active}
                        className={cn(
                          "absolute -translate-x-1/2 -translate-y-1/2 px-2 py-1 border font-mono text-[10px] font-bold uppercase tracking-[0.1em] cursor-pointer transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2E8F0]",
                          active
                            ? "bg-[#E2E8F0] text-[#0B0B0D] border-[#0B0B0D]"
                            : "bg-[#16181D] text-[#E2E8F0] border-[#64748B] hover:bg-[#232429]"
                        )}
                      >
                        <span
                          className={cn(
                            "w-1.5 h-3 inline-block",
                            mod.tone === "violet"
                              ? active
                                ? "bg-[#5A29E4] border border-[#0B0B0D]"
                                : "bg-[#5A29E4] border border-[#E2E8F0]"
                              : mod.tone === "amber"
                                ? "bg-[#E9A100] border border-[#0B0B0D]"
                                : "bg-[#D91E36]"
                          )}
                          aria-hidden="true"
                        />
                        <span>{mod.code}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Flat 0px Live Telemetry Readout Strip ("Plano para leer") */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className={cn(isLightConsole ? "flat-readout-light" : "flat-readout-dark", "p-3 font-mono")}>
                  <span className={cn("block text-[10px] uppercase", secondaryConsoleInk)}>
                    VELOCIDAD
                  </span>
                  <div className="flex items-center gap-2 mt-0.5">
                    {isEngineCut && (
                      <span
                        className="inline-block w-2 h-2 rounded-[2px] bg-[#D91E36] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <strong className="text-lg tabular-telemetry">
                      {liveSpeed} KM/H
                    </strong>
                  </div>
                </div>
                <div className={cn(isLightConsole ? "flat-readout-light" : "flat-readout-dark", "p-3 font-mono")}>
                  <span className={cn("block text-[10px] uppercase", secondaryConsoleInk)}>
                    BATERÍA
                  </span>
                  <strong className="text-lg tabular-telemetry">{activeVehicle.voltage}</strong>
                </div>
                <div className={cn(isLightConsole ? "flat-readout-light" : "flat-readout-dark", "p-3 font-mono")}>
                  <span className={cn("block text-[10px] uppercase", secondaryConsoleInk)}>
                    IGNICIÓN
                  </span>
                  <strong className="text-lg tabular-telemetry">
                    {isEngineCut ? "CORTADA" : "ACTIVA"}
                  </strong>
                </div>
                <div className={cn(isLightConsole ? "flat-readout-light" : "flat-readout-dark", "p-3 font-mono")}>
                  <span className={cn("block text-[10px] uppercase", secondaryConsoleInk)}>
                    GPS 4G
                  </span>
                  <div className="mt-1 flex flex-col">
                    {activeVehicle.coords.split(" · ").map((coordPart) => (
                      <strong
                        key={coordPart}
                        className="text-[11px] leading-snug tabular-telemetry block whitespace-nowrap"
                      >
                        {coordPart}
                      </strong>
                    ))}
                  </div>
                </div>
              </div>

              {/* Active Module Detail */}
              <div className={cn(isLightConsole ? "flat-readout-light" : "flat-readout-dark", "p-4 flex flex-col gap-1")}>
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                  <strong className="uppercase tracking-[0.08em]">
                    {activeModule.code} · {activeModule.title}
                  </strong>
                  <span className={cn("text-[11px]", secondaryConsoleInk)}>{activeModule.spec}</span>
                </div>
                <p className={cn("text-xs sm:text-sm leading-relaxed", secondaryConsoleInk)}>
                  {activeModule.detail}
                </p>
              </div>
            </div>

            {/* Right 5 Cols: Flat Module Stack (MOD-01..04) + Cloned Tactical Buttons */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-2">
                {TELEMETRY_MODULES.map((mod) => {
                  const selected = mod.code === selectedModCode
                  return (
                    <button
                      key={mod.code}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setSelectedModCode(mod.code)}
                      className={cn(
                        "w-full text-left p-3.5 transition-colors motion-reduce:transition-none cursor-pointer flex items-center justify-between gap-3",
                        isLightConsole ? "flat-readout-light" : "flat-readout-dark",
                        selected && "border-[1.5px]",
                        selected && !isLightConsole ? "border-[#E2E8F0] bg-[#121317]" : "",
                        selected && isLightConsole ? "border-[#0B0B0D] bg-[#FFFFFF]" : ""
                      )}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <StatusLed tone={mod.tone} polarity={consolePolarity} />
                        <div className="min-w-0">
                          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] leading-snug">
                            {mod.code} · {mod.title}
                          </div>
                          <div className={cn("font-mono text-[10px] uppercase tracking-[0.08em]", secondaryConsoleInk)}>
                            {mod.spec}
                          </div>
                        </div>
                      </div>
                      <span className={cn("font-mono text-xs", secondaryConsoleInk)} aria-hidden="true">→</span>
                    </button>
                  )
                })}
              </div>

              {/* Cloned Web + App Operational Controls */}
              <div className="flex flex-col gap-3 pt-2 border-t border-[#64748B]">
                <div className={cn("font-mono text-[10px] font-bold uppercase tracking-[0.14em]", secondaryConsoleInk)}>
                  CONTROLES UNIFICADOS WEB + APP
                </div>

                <SolicitarServicioButton
                  polarity={consolePolarity}
                  onClick={() => router.push("/servicios/nuevo?tipo=instalacion")}
                  className="w-full justify-between"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <CorteMotorButton
                    polarity={consolePolarity}
                    active={isEngineCut}
                    label={isEngineCut ? "RESTABLECER →" : "CORTE 0 KM/H →"}
                    onClick={() => {
                      setIsEngineCut((prev) => !prev)
                      setSelectedModCode("MOD-02")
                    }}
                  />
                  <Token24hButton
                    polarity={consolePolarity}
                    onClick={() => {
                      setSelectedModCode("MOD-04")
                      setTokenNotice(
                        `ENLACE KROVAL 24/7 GENERADO PARA ${activeVehicle.plate} · SOLO LECTURA TRACCAR`
                      )
                    }}
                  />
                </div>

                {tokenNotice && (
                  <div
                    role="status"
                    className={cn(
                      isLightConsole ? "flat-readout-light" : "flat-readout-dark",
                      "px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] flex items-center justify-between gap-2"
                    )}
                  >
                    <span>{tokenNotice}</span>
                    <button
                      type="button"
                      onClick={() => setTokenNotice(null)}
                      className="underline cursor-pointer shrink-0 min-h-6 px-2 inline-flex items-center"
                    >
                      CERRAR
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════
          SECTION 04: OPERATIONAL PROTOCOL & KROVAL MODULAR ARCHITECTURE
         ════════════════════════════════════════════════════════════════ */}
      <section
        id="protocolo"
        className="scroll-mt-16 py-16 md:py-24 bg-[#0B0B0D] text-[#E2E8F0] border-b border-[#232429]"
      >
        <div id="ecosistema" className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col gap-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#232429]">
            <h2 className="font-display font-black uppercase text-2xl sm:text-4xl tracking-[-0.03em]">
              04 / PROTOCOLO DE OPERACIÓN EN 3 PASOS
            </h2>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#CBD5E1]">
              CERO FRICCIÓN · DESDE EL CELULAR O CONSOLA WEB
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {OPERATION_STEPS.map((item) => (
              <div
                key={item.step}
                className="flat-readout-dark p-6 flex flex-col justify-between gap-6"
              >
                <div className="flex flex-col gap-3">
                  <span className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#E2E8F0]">
                    {item.step}
                  </span>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    {item.detail}
                  </p>
                </div>
                <div className="pt-3 border-t border-[#232429] font-mono text-[10px] uppercase tracking-[0.12em] text-[#CBD5E1]">
                  {item.metric}
                </div>
              </div>
            ))}
          </div>

          {/* 6-Module KROVAL Brand Ecosystem Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            {ORVA_MODULES.map((mod) => (
              <div
                key={mod.name}
                className="flat-readout-dark p-3.5 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <StatusLed tone={mod.tone} polarity="dark" className="h-4 w-1" />
                  <span className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#E2E8F0]">
                    {mod.name}
                  </span>
                </div>
                <span className="text-[11px] text-[#CBD5E1] leading-snug">
                  {mod.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════════════════════════════
          SECTION 05: KROVAL FLOTAS & KROVAL PRO + ARCHITECTURAL FOOTER
         ════════════════════════════════════════════════════════════════ */}
      <section
        id="b2b-flotas"
        className="scroll-mt-16 py-16 md:py-24 bg-[#16181D] text-[#E2E8F0] border-b border-[#232429]"
      >
        <div id="respaldo" className="max-w-7xl mx-auto px-4 md:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border border-[#64748B] bg-[#0B0B0D] p-6 sm:p-10">
            <div className="lg:col-span-8 flex flex-col gap-4">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#CBD5E1]">
                05 / KROVAL FLOTAS &amp; KROVAL PRO · B2B
              </span>
              <h2 className="font-display font-black uppercase text-2xl sm:text-4xl tracking-[-0.03em] leading-[1.02]">
                GESTIÓN DE FLOTAS Y RECAUDO DIRECTO PARA TALLERES
              </h2>
              <p className="text-sm sm:text-base text-[#CBD5E1] max-w-[60ch] leading-relaxed">
                Unifica camiones de carga pesada, SUVs ejecutivas y motocicletas
                de despacho bajo un mismo tablero KROVAL Live con geocercas,
                auditoría de rutas y red de talleres KROVAL Pro (RECAUDO DIRECTO ·
                CERO DISPERSIONES).
              </p>
            </div>

            <div className="lg:col-span-4 flex flex-col sm:flex-row lg:flex-col gap-3">
              <Link
                href="/register?tipo=empresa"
                className="neu-raised-dark inline-flex items-center justify-between gap-3 h-12 px-4 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#E2E8F0]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <StatusLed tone="violet" polarity="dark" />
                  <span>SOLICITAR DEMO FLOTAS →</span>
                </span>
              </Link>
              <Link
                href="/descargar-app"
                className="neu-raised-dark inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[6px] font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#CBD5E1] hover:text-white"
              >
                <span>DESCARGAR APP MÓVIL →</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <footer
        id="contacto"
        className="scroll-mt-16 bg-[#0B0B0D] text-[#E2E8F0] pt-14 pb-10"
      >
        <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col gap-10">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-8 border-b border-[#232429]">
            <OrvaLogo size="lg" tone="platinum" />

            <div className="flex flex-wrap items-center gap-6 font-mono text-xs">
              <a
                href="https://wa.me/573052156601?text=Hola%20KROVAL%2C%20requiero%20informaci%C3%B3n%20operativa"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white text-[#E2E8F0] underline-offset-4 hover:underline py-1.5 inline-flex items-center"
              >
                CENTRAL 24/7: +57 305 215 6601 →
              </a>
              <a
                href="mailto:tracktec.soporte@gmail.com"
                className="hover:text-white text-[#CBD5E1] underline-offset-4 hover:underline py-1.5 inline-flex items-center"
              >
                tracktec.soporte@gmail.com
              </a>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 font-mono text-[11px] uppercase tracking-[0.1em] text-[#CBD5E1]">
            <span>MEDELLÍN · BOGOTÁ · CALI · COBERTURA NACIONAL</span>
            <div className="flex flex-wrap items-center gap-5">
              <Link href="/servicios/nuevo" className="hover:text-white py-1.5 inline-flex items-center">
                SOLICITAR SERVICIO
              </Link>
              <Link href="/gps" className="hover:text-white py-1.5 inline-flex items-center">
                CONSOLA GPS
              </Link>
              <Link href="/terminos" className="hover:text-white py-1.5 inline-flex items-center">
                TÉRMINOS
              </Link>
              <Link href="/privacidad" className="hover:text-white py-1.5 inline-flex items-center">
                PRIVACIDAD
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </>
  )
}
