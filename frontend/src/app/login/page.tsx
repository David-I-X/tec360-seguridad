"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { ArrowRight, Phone, ShieldCheck, Radio, ArrowLeft } from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"
import { useAuth } from "@/lib/auth-context"
import { consumePostAuthRedirect } from "@/lib/auth-redirect"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { StatusLed } from "@/components/ui/button"

export default function LoginPage() {
  const router = useRouter()
  const { isAuthenticated, user } = useAuth()
  const shouldReduceMotion = useReducedMotion()

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === "company_admin") {
        consumePostAuthRedirect()
        router.push("/taller/dashboard")
      } else if (user.role === "technician" || user.role === "reaction_team") {
        consumePostAuthRedirect()
        router.push("/tecnicos/dashboard")
      } else {
        const savedRedirect = consumePostAuthRedirect()
        if (savedRedirect) {
          router.push(savedRedirect)
        } else if (!user.full_name) {
          router.push("/servicios/nuevo")
        } else {
          router.push("/servicios")
        }
      }
    }
  }, [isAuthenticated, user, router])

  return (
    <div className="min-h-screen flex items-center justify-center px-4 pt-24 pb-12 bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0]">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
        className="w-full max-w-md"
      >
        <Link
          href="/"
          className="mb-5 inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>VOLVER AL PORTAL</span>
        </Link>

        <div className="border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] rounded-none p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3 pb-5 mb-6 border-b border-[#64748B]">
            <OrvaLogo size="sm" tone="adaptive" />
            <div className="flat-readout-light dark:flat-readout-dark inline-flex items-center gap-2 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              <span
                aria-hidden="true"
                className="inline-block w-2 h-2 rounded-[2px] bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0]"
              />
              <span>CANAL 24/7</span>
            </div>
          </div>

          <div className="mb-6">
            <h1 className="font-display text-2xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              Acceso a Consola KROVAL
            </h1>
            <p className="mt-2 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
              Inicia sesión o regístrate con verificación por SMS sin contraseñas.
            </p>
          </div>

          <div className="space-y-4">
            <Link
              href="/auth/phone"
              className="neu-raised-light dark:neu-raised-dark w-full group flex items-center justify-between px-4 h-12 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0] transition-all motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <span className="flex items-center gap-3">
                <StatusLed
                  tone="violet"
                  className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                />
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Continuar con Teléfono</span>
              </span>
              <ArrowRight
                className="h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>

            <div className="flex items-center gap-3 py-1">
              <div className="flex-1 h-px bg-[#64748B]" />
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                Respaldo Operativo
              </span>
              <div className="flex-1 h-px bg-[#64748B]" />
            </div>

            <div className="flat-readout-light dark:flat-readout-dark p-4 space-y-3 border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]">
              <div className="flex items-start gap-3">
                <Radio className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Validación Celular Inmediata
                  </p>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                    Código SMS de 6 dígitos para líneas móviles en Colombia y México.
                  </p>
                </div>
              </div>
              <div className="border-t border-[#64748B] pt-3 flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Red con Técnicos Certificados
                  </p>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                    Instalaciones GPS, mecánica express y reacción 24/7.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <p className="text-center text-xs text-[#334155] dark:text-[#CBD5E1] mt-6">
            Al continuar aceptas los{" "}
            <Link
              href="/terminos"
              className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              Términos de Servicio
            </Link>{" "}
            y{" "}
            <Link
              href="/privacidad"
              className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              Privacidad
            </Link>
            .
          </p>
        </div>

        <div className="mt-5 text-center">
          <span className="text-xs text-[#334155] dark:text-[#CBD5E1]">
            ¿Ya recibiste un código OTP?{" "}
          </span>
          <Link
            href="/auth/verify"
            className="text-xs font-mono font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            Verificar aquí →
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
