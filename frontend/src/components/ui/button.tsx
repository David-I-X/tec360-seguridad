import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2.5 whitespace-nowrap text-xs font-mono font-semibold uppercase tracking-[0.12em] transition-all motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 aria-invalid:border-[#D91E36]",
  {
    variants: {
      variant: {
        default:
          "neu-raised-dark rounded-[6px] text-[#E2E8F0] hover:bg-[#2B2E38] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#E2E8F0]",
        neu:
          "neu-raised-dark rounded-[6px] text-[#E2E8F0] hover:bg-[#2B2E38] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#E2E8F0]",
        "neu-inset":
          "neu-inset-dark rounded-[6px] text-[#E2E8F0] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#E2E8F0]",
        "neu-light":
          "neu-raised-light rounded-[6px] text-[#0B0B0D] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D]",
        danger:
          "neu-raised-dark rounded-[6px] text-[#E2E8F0] border-[#64748B] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#E2E8F0]",
        destructive:
          "neu-raised-dark rounded-[6px] text-[#E2E8F0] border-[#D91E36] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#E2E8F0]",
        outline:
          "rounded-[6px] border border-[#64748B] bg-transparent text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
        secondary:
          "rounded-none border border-[#64748B] bg-[#E8ECF4] text-[#0B0B0D] hover:bg-[#FFFFFF] dark:bg-[#16181D] dark:text-[#E2E8F0] dark:hover:bg-[#232429] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
        ghost:
          "rounded-[6px] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
        link: "text-[#0B0B0D] dark:text-[#E2E8F0] underline-offset-4 hover:underline focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3",
        sm: "h-8 rounded-[6px] gap-1.5 px-3 has-[>svg]:px-2.5",
        lg: "h-12 rounded-[6px] px-5 has-[>svg]:px-4",
        icon: "size-9 rounded-[6px]",
        "icon-sm": "size-8 rounded-[6px]",
        "icon-lg": "size-10 rounded-[6px]",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export type LedTone = "violet" | "amber" | "red" | "neutral"
export type SurfacePolarity = "dark" | "light"

/**
 * Micro-LED semántico vertical (5×20px) incrustado en el borde izquierdo de los controles táctiles.
 * Mantiene la regla 90/10 monocromática en Web + App.
 */
function StatusLed({
  tone = "violet",
  polarity = "dark",
  className,
}: {
  tone?: LedTone
  polarity?: SurfacePolarity
  className?: string
}) {
  const toneClass =
    tone === "violet"
      ? "bg-[#5A29E4]"
      : tone === "amber"
        ? "bg-[#E9A100]"
        : tone === "red"
          ? "bg-[#D91E36]"
          : "bg-[#64748B]"

  const bezelClass =
    tone === "amber" || polarity === "light"
      ? "border border-[#0B0B0D]"
      : "border border-[#E2E8F0]"

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block w-[5px] h-[20px] rounded-[2px] shrink-0",
        toneClass,
        bezelClass,
        className
      )}
    />
  )
}

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

interface ClonedOperationalProps
  extends Omit<React.ComponentProps<"button">, "children"> {
  polarity?: SurfacePolarity
  label?: string
  active?: boolean
  compact?: boolean
  ledTone?: "violet" | "amber"
}

/**
 * Control clonado Web + App: SOLICITAR SERVICIO →
 * Superficie neumórfica gris con Micro-LED semántico (#5A29E4 o #E9A100 en variante Campo).
 */
function SolicitarServicioButton({
  polarity = "dark",
  label = "SOLICITAR SERVICIO →",
  active = false,
  compact = false,
  ledTone = "violet",
  className,
  type = "button",
  ...props
}: ClonedOperationalProps) {
  const surfaceClass =
    polarity === "light"
      ? active
        ? "neu-inset-light text-[#0B0B0D]"
        : "neu-raised-light text-[#0B0B0D]"
      : active
        ? "neu-inset-dark text-[#E2E8F0]"
        : "neu-raised-dark text-[#E2E8F0]"

  const focusClass =
    polarity === "light"
      ? "focus-visible:outline-[#0B0B0D]"
      : "focus-visible:outline-[#E2E8F0]"

  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-between gap-3 rounded-[6px] font-mono font-bold uppercase tracking-[0.12em] cursor-pointer select-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] disabled:opacity-50 disabled:pointer-events-none",
        focusClass,
        compact ? "h-10 px-3.5 text-[11px]" : "h-12 px-4 text-xs",
        surfaceClass,
        className
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-2.5 min-w-0">
        <StatusLed tone={ledTone} polarity={polarity} />
        <span className="truncate">{label}</span>
      </span>
    </button>
  )
}

/**
 * Control clonado Web + App: CORTE 0 KM/H →
 * Superficie neumórfica gris con LED #D91E36 a la izquierda.
 */
function CorteMotorButton({
  polarity = "dark",
  label = "CORTE 0 KM/H →",
  active = false,
  compact = false,
  className,
  type = "button",
  ...props
}: ClonedOperationalProps) {
  const surfaceClass =
    polarity === "light"
      ? active
        ? "neu-inset-light text-[#0B0B0D]"
        : "neu-raised-light text-[#0B0B0D]"
      : active
        ? "neu-inset-dark text-[#E2E8F0]"
        : "neu-raised-dark text-[#E2E8F0]"

  const focusClass =
    polarity === "light"
      ? "focus-visible:outline-[#0B0B0D]"
      : "focus-visible:outline-[#E2E8F0]"

  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-between gap-3 rounded-[6px] font-mono font-bold uppercase tracking-[0.12em] cursor-pointer select-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] disabled:opacity-50 disabled:pointer-events-none",
        focusClass,
        compact ? "h-10 px-3.5 text-[11px]" : "h-12 px-4 text-xs",
        surfaceClass,
        className
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-2.5 min-w-0">
        <StatusLed tone="red" polarity={polarity} />
        <span className="truncate">{label}</span>
      </span>
    </button>
  )
}

/**
 * Control clonado Web + App: TOKEN 24H →
 * Superficie neumórfica gris con LED #D91E36 a la izquierda.
 */
function Token24hButton({
  polarity = "dark",
  label = "TOKEN 24H →",
  active = false,
  compact = false,
  className,
  type = "button",
  ...props
}: ClonedOperationalProps) {
  const surfaceClass =
    polarity === "light"
      ? active
        ? "neu-inset-light text-[#0B0B0D]"
        : "neu-raised-light text-[#0B0B0D]"
      : active
        ? "neu-inset-dark text-[#E2E8F0]"
        : "neu-raised-dark text-[#E2E8F0]"

  const focusClass =
    polarity === "light"
      ? "focus-visible:outline-[#0B0B0D]"
      : "focus-visible:outline-[#E2E8F0]"

  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-between gap-3 rounded-[6px] font-mono font-bold uppercase tracking-[0.12em] cursor-pointer select-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] disabled:opacity-50 disabled:pointer-events-none",
        focusClass,
        compact ? "h-10 px-3.5 text-[11px]" : "h-12 px-4 text-xs",
        surfaceClass,
        className
      )}
      {...props}
    >
      <span className="inline-flex items-center gap-2.5 min-w-0">
        <StatusLed tone="red" polarity={polarity} />
        <span className="truncate">{label}</span>
      </span>
    </button>
  )
}

export {
  Button,
  buttonVariants,
  StatusLed,
  SolicitarServicioButton,
  CorteMotorButton,
  Token24hButton,
}
