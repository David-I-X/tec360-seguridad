"use client"

import React from "react"
import { cn } from "@/lib/utils"
import {
  OrvaLogo,
  OrvaOrbitalSvg,
  Tec360Logo,
  Tec360OrbitalSvg,
  type OrvaSubBrand,
  type Tec360LogoSize,
} from "./tec360-logo"

export {
  OrvaLogo,
  OrvaOrbitalSvg,
  Tec360Logo,
  Tec360OrbitalSvg,
  type OrvaSubBrand,
  type Tec360LogoProps,
  type Tec360LogoSize,
  type Tec360LogoTone,
} from "./tec360-logo"

/**
 * Isotipo monocromo compacto Orbital Radar para indicadores de telemetría y HUD.
 */
export function Tec360Isotipo({
  className = "w-8 h-8",
  alertMode = false,
  title = "KROVAL",
}: {
  className?: string
  alertMode?: boolean
  title?: string
}) {
  return (
    <div
      role="img"
      aria-label={title}
      title={title}
      className={cn(
        "relative shrink-0 flex items-center justify-center p-1 border",
        alertMode
          ? "border-[#D91E36] bg-[#16181D] text-[#D91E36]"
          : "border-[#64748B] bg-[#16181D] text-[#E2E8F0]",
        className
      )}
    >
      <Tec360OrbitalSvg size={20} className="w-full h-full" />
    </div>
  )
}

export function OrvaIsotipo({
  className = "w-8 h-8",
  alertMode = false,
  title = "KROVAL",
}: {
  className?: string
  alertMode?: boolean
  title?: string
}) {
  return <Tec360Isotipo className={className} alertMode={alertMode} title={title} />
}

/**
 * Wrapper de compatibilidad hacia el Lockup Oficial v4.5 `OrvaLogo` / `Tec360Logo`.
 */
export function Tec360Mark({
  size = "md",
  className = "",
  adaptive = false,
}: {
  size?: Tec360LogoSize
  className?: string
  showSubtitle?: boolean
  alertMode?: boolean
  showIsotipo?: boolean
  adaptive?: boolean
}) {
  return <OrvaLogo size={size} className={className} adaptive={adaptive} />
}
