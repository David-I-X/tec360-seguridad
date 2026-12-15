"use client"

import React from "react"
import { cn } from "@/lib/utils"

export type Tec360LogoSize = "xs" | "sm" | "md" | "lg" | "xl"
export type Tec360LogoTone = "platinum" | "obsidian" | "adaptive"
export type OrvaSubBrand = "Live" | "Campo" | "24/7" | "Flotas" | "Pro"

export interface Tec360LogoProps {
  size?: Tec360LogoSize
  className?: string
  iconClassName?: string
  adaptive?: boolean
  tone?: Tec360LogoTone
  iconOnly?: boolean
  badgeLabel?: string
  subBrand?: OrvaSubBrand
}

const SCALE_MAP: Record<
  Tec360LogoSize,
  {
    px: number
    gap: string
    text: string
  }
> = {
  xs: {
    px: 20,
    gap: "gap-2",
    text: "text-sm",
  },
  sm: {
    px: 28,
    gap: "gap-2 sm:gap-2.5",
    text: "text-[16px] sm:text-[18px]",
  },
  md: {
    px: 34,
    gap: "gap-2.5",
    text: "text-[20px] sm:text-[22px]",
  },
  lg: {
    px: 44,
    gap: "gap-3",
    text: "text-2xl sm:text-[26px]",
  },
  xl: {
    px: 58,
    gap: "gap-3.5",
    text: "text-3xl sm:text-[36px]",
  },
}

/**
 * Vector oficial v4.4 Orbital Radar 360 (arco abierto 278°, monocromo plano).
 * Hereda color vía `currentColor` sin degradados, halos ni neón.
 */
export function Tec360OrbitalSvg({
  size = 32,
  className,
}: {
  size?: number
  className?: string
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 64 64"
      aria-hidden="true"
      className={cn("shrink-0 block", className)}
    >
      <path
        d="M4 14 L4 4 L14 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeMiterlimit="10"
      />
      <path
        d="M50 4 L60 4 L60 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeMiterlimit="10"
      />
      <path
        d="M4 50 L4 60 L14 60"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeMiterlimit="10"
      />
      <path
        d="M50 60 L60 60 L60 50"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="square"
        strokeMiterlimit="10"
      />
      <path
        d="M52 32 C52.002 40.344 46.824 47.813 39.009 50.737 C31.194 53.662 22.385 51.427 16.909 45.131 C11.433 38.834 10.442 29.8 14.422 22.466 C18.402 15.132 26.517 11.04 34.78 12.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeMiterlimit="10"
      />
      <path
        d="M19.5 32 C19.496 37.661 23.297 42.618 28.765 44.082 C34.233 45.547 40.003 43.155 42.83 38.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeMiterlimit="10"
      />
      <path
        d="M26.8 32 C26.8 29.128 29.128 26.8 32 26.8 C34.872 26.8 37.2 29.128 37.2 32 C37.2 34.872 34.872 37.2 32 37.2 C29.128 37.2 26.8 34.872 26.8 32 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeMiterlimit="10"
      />
      <path
        d="M30 32 C30 30.895 30.895 30 32 30 C33.105 30 34 30.895 34 32 C34 33.105 33.105 34 32 34 C30.895 34 30 33.105 30 32 Z"
        fill="currentColor"
      />
      <path
        d="M35.85 24.76 L40.45 16.11"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeMiterlimit="10"
      />
      <path
        d="M45.11 21.93 C45.11 20.273 46.453 18.93 48.11 18.93 C49.767 18.93 51.11 20.273 51.11 21.93 C51.11 23.587 49.767 24.93 48.11 24.93 C46.453 24.93 45.11 23.587 45.11 21.93 Z"
        fill="currentColor"
      />
    </svg>
  )
}

/**
 * Lockup oficial único de marca KROVAL v4.5 ("Swiss Architectural Security").
 * Combina isotipo plano Orbital Radar (278°) + wordmark "KROVAL" y sub-marca modular opcional.
 */
export function Tec360Logo({
  size = "md",
  className,
  iconClassName,
  adaptive = false,
  tone,
  iconOnly = false,
  badgeLabel,
  subBrand,
}: Tec360LogoProps) {
  const s = SCALE_MAP[size] || SCALE_MAP.md
  const resolvedTone: Tec360LogoTone =
    tone ?? (adaptive ? "adaptive" : "platinum")

  const colorClass =
    resolvedTone === "obsidian"
      ? "text-[#0B0B0D]"
      : resolvedTone === "adaptive"
        ? "text-[#0B0B0D] dark:text-[#E2E8F0]"
        : "text-[#E2E8F0]"

  const subBrandColorClass =
    resolvedTone === "obsidian"
      ? "text-[#334155]"
      : resolvedTone === "adaptive"
        ? "text-[#334155] dark:text-[#CBD5E1]"
        : "text-[#CBD5E1]"

  const badgeColorClass =
    resolvedTone === "obsidian"
      ? "border-[#0B0B0D] text-[#0B0B0D]"
      : resolvedTone === "adaptive"
        ? "border-[#64748B] text-[#334155] dark:text-[#E2E8F0]"
        : "border-[#64748B] text-[#E2E8F0]"

  return (
    <div
      role={iconOnly ? "img" : undefined}
      aria-label={iconOnly ? (subBrand ? `KROVAL ${subBrand}` : "KROVAL") : undefined}
      className={cn(
        "inline-flex items-center select-none",
        s.gap,
        colorClass,
        className
      )}
    >
      <Tec360OrbitalSvg size={s.px} className={iconClassName} />

      {!iconOnly && (
        <div className="flex flex-col justify-center min-w-0">
          <div className="inline-flex items-baseline gap-2 whitespace-nowrap">
            <span
              className={cn(
                "font-display font-black uppercase tracking-[-0.04em] leading-none whitespace-nowrap",
                s.text
              )}
            >
              KROVAL
            </span>

            {subBrand && (
              <span
                className={cn(
                  "font-mono text-[11px] sm:text-xs font-bold uppercase tracking-[0.14em] leading-none",
                  subBrandColorClass
                )}
              >
                {subBrand}
              </span>
            )}
          </div>

          {badgeLabel && (
            <span
              className={cn(
                "mt-1 inline-block w-fit border px-1.5 py-0.5 text-[9px] font-mono font-bold uppercase tracking-[0.14em] leading-none",
                badgeColorClass
              )}
            >
              {badgeLabel}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export const OrvaOrbitalSvg = Tec360OrbitalSvg

export function OrvaLogo(props: Tec360LogoProps) {
  return <Tec360Logo {...props} />
}

export const KrovalLogo = OrvaLogo
