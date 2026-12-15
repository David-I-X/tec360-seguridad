"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  ArrowRight,
  Phone,
  Users,
  Wrench,
  Camera,
  ShieldAlert,
  Star,
  CheckCircle2,
  FileCheck,
  ArrowLeft,
  Radio,
} from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"
import { useAuth } from "@/lib/auth-context"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

export default function RegisterPage() {
  const router = useRouter()
  const { isAuthenticated, user } = useAuth()
  const shouldReduceMotion = useReducedMotion()

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.role === "company_admin") {
        router.push("/taller/dashboard")
      } else if (user.role === "technician" || user.role === "reaction_team") {
        router.push("/tecnicos/dashboard")
      } else {
        router.push("/servicios")
      }
    }
  }, [isAuthenticated, user, router])

  const handleSelectRoleAndContinue = (
    role: "client" | "technician" | "company_admin"
  ) => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("preferred_onboarding_role", role)
    }
    router.push("/auth/phone")
  }

  return (
    <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center px-4 pt-24 pb-12">
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
        className="w-full max-w-lg"
      >
        <div className="mb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>VOLVER AL INICIO</span>
          </Link>
        </div>

        <div className="border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] rounded-none p-6 sm:p-8">
          <div className="mb-7 text-center border-b border-[#64748B] pb-6">
            <div className="flex justify-center mb-4">
              <OrvaLogo size="md" tone="adaptive" />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              Registro de Cuenta KROVAL
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] max-w-md mx-auto">
              Selecciona tu perfil operativo para protección vehicular, telemetría GPS y asistencia en campo.
            </p>
          </div>

          <div className="space-y-3.5 mb-7">
            <button
              type="button"
              onClick={() => handleSelectRoleAndContinue("client")}
              className="neu-raised-light dark:neu-raised-dark group w-full text-left rounded-[8px] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] p-4 sm:p-5 transition-all motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] cursor-pointer"
            >
              <div className="flex items-start gap-4">
                <div className="shrink-0 flex h-11 w-11 items-center justify-center rounded-[4px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#232429] text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <h2 className="text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] font-display">
                      Soy Cliente / Propietario
                    </h2>
                    <Badge variant="default">USUARIO</Badge>
                  </div>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mb-3 leading-relaxed">
                    Instalación de dispositivos, monitoreo GPS y auxilio mecánico para vehículos o flotas.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-2 border-l-[#5A29E4] px-2 py-0.5">
                      <Camera className="h-3 w-3" aria-hidden="true" /> Instalaciones
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-2 border-l-[#D91E36] px-2 py-0.5">
                      <ShieldAlert className="h-3 w-3" aria-hidden="true" /> Reacción 24/7
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-2 border-l-[#E9A100] px-2 py-0.5">
                      <Wrench className="h-3 w-3" aria-hidden="true" /> Mecánica Express
                    </span>
                  </div>
                </div>
              </div>
            </button>

            <div className="flex items-center gap-3 py-0.5">
              <div className="flex-1 h-px bg-[#64748B]" />
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                o bien
              </span>
              <div className="flex-1 h-px bg-[#64748B]" />
            </div>

            <button
              type="button"
              onClick={() => handleSelectRoleAndContinue("technician")}
              className="neu-raised-light dark:neu-raised-dark group w-full text-left rounded-[8px] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-4 sm:p-5 transition-all motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] cursor-pointer"
            >
              <div className="flex items-start gap-4">
                <div className="shrink-0 flex h-11 w-11 items-center justify-center rounded-[4px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#232429] text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <Wrench className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <h2 className="text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] font-display">
                      Soy Técnico Certificado
                    </h2>
                    <Badge variant="amber">KROVAL PRO</Badge>
                  </div>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mb-3 leading-relaxed">
                    Acepta órdenes de instalación, auxilio mecánico y despliegues con telemetría en vivo.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] px-2 py-0.5">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Idoneidad Validada
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-2 border-l-[#E9A100] px-2 py-0.5">
                      <Star className="h-3 w-3" aria-hidden="true" /> Calificación 360°
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] px-2 py-0.5">
                      <FileCheck className="h-3 w-3" aria-hidden="true" /> Despacho en Ruta
                    </span>
                  </div>
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelectRoleAndContinue("company_admin")}
              className="neu-raised-light dark:neu-raised-dark group w-full text-left rounded-[8px] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] p-4 sm:p-5 transition-all motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] cursor-pointer"
            >
              <div className="flex items-start gap-4">
                <div className="shrink-0 flex h-11 w-11 items-center justify-center rounded-[4px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#232429] text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <h2 className="text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] font-display">
                      Soy Taller / Cuenta Empresa
                    </h2>
                    <Badge variant="secondary">MULTI-TÉCNICO</Badge>
                  </div>
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mb-3 leading-relaxed">
                    Administra tu equipo técnico con billetera única, asignación de cupos individuales, validación de cursos y despacho centralizado.
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-2 border-l-[#E9A100] px-2 py-0.5">
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Bono $200.000 por Taller
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] px-2 py-0.5">
                      <Users className="h-3 w-3" aria-hidden="true" /> Subcuentas y Cupos
                    </span>
                  </div>
                </div>
              </div>
            </button>
          </div>

          <div className="space-y-3">
            <Link
              href="/auth/phone"
              className="neu-raised-light dark:neu-raised-dark w-full flex items-center justify-between gap-2.5 h-12 px-5 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0] transition-all motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <span className="flex items-center gap-2.5">
                <StatusLed
                  tone="violet"
                  className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                />
                <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Continuar con Teléfono Móvil</span>
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
            </Link>

            <div className="flex items-center justify-center gap-2 text-[11px] text-[#334155] dark:text-[#CBD5E1] font-mono pt-1">
              <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Autenticación SMS OTP · Selección de rol en onboarding</span>
            </div>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-[#334155] dark:text-[#CBD5E1]">
          ¿Ya tienes una cuenta activa?{" "}
          <Link
            href="/login"
            className="font-mono font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            Ingresa a la consola →
          </Link>
        </p>
      </motion.div>
    </div>
  )
}
