"use client"

import React from "react"
import { useRouter } from "next/navigation"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  GraduationCap,
  Clock,
  ShieldCheck,
  Award,
  ArrowRight,
  Info,
  Lock,
  X,
} from "lucide-react"

interface BasicCoursesModalProps {
  isOpen: boolean
  onClose: () => void
  onDismissForever: () => void
  mode?: "intro" | "gate"
  pendingCourseSlug?: string
  pendingCourseTitle?: string
}

export function BasicCoursesModal({
  isOpen,
  onClose,
  onDismissForever,
  mode = "intro",
  pendingCourseSlug = "fundamentos-instalacion-seguridad",
  pendingCourseTitle = "Fundamentos de Instalación y Seguridad KROVAL",
}: BasicCoursesModalProps) {
  const router = useRouter()
  const isGate = mode === "gate"

  const handleStartBasicCourse = () => {
    onDismissForever()
    router.push(`/escuela/${pendingCourseSlug || "fundamentos-instalacion-seguridad"}`)
  }

  const handleBrowseCatalog = () => {
    onDismissForever()
    router.push("/escuela")
  }

  const handleDismiss = () => {
    onDismissForever()
    onClose()
  }

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleDismiss()}>
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden"
      >
        <DialogHeader className="shrink-0 p-5 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex-row items-start justify-between gap-3 space-y-0 text-left">
          <div className="space-y-2.5 min-w-0">
            <Badge variant={isGate ? "amber" : "default"}>
              {isGate ? (
                <>
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>CURSO REQUERIDO PARA OPERAR</span>
                </>
              ) : (
                <>
                  <GraduationCap className="h-3 w-3" aria-hidden="true" />
                  <span>ESCUELA KROVAL · INDUCCIÓN OFICIAL</span>
                </>
              )}
            </Badge>

            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-none border border-[#64748B] border-l-[3px] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0 ${
                  isGate
                    ? "border-l-[#E9A100] dark:border-l-[#E9A100]"
                    : "border-l-[#5A29E4] dark:border-l-[#5A29E4]"
                }`}
              >
                <GraduationCap className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <DialogTitle className="font-display text-lg sm:text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  {isGate
                    ? "Debes completar el curso primero"
                    : "Bienvenido al Equipo Técnico KROVAL"}
                </DialogTitle>
                <DialogDescription className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
                  {isGate
                    ? "Para aceptar o cotizar un trabajo disponible, completa el curso obligatorio de certificación en Escuela KROVAL."
                    : "Realiza el curso oficial de inducción o explora los trabajos disponibles antes de comenzar."}
                </DialogDescription>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Cerrar modal de inducción"
            className="h-8 w-8 rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
          {/* Featured Course Card */}
          <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="secondary">CURSO OBLIGATORIO PARA OPERAR</Badge>
              <Badge variant="amber" className="tabular-telemetry">
                <Award className="h-3 w-3" aria-hidden="true" />
                <span>+25 pts rango</span>
              </Badge>
            </div>

            <div>
              <h3 className="font-display text-sm md:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                {pendingCourseTitle}
              </h3>
              <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-1 leading-relaxed">
                Protocolos técnicos, manipulación segura de ramales automotrices, herramientas clave y evidencias de garantía.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#64748B] text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
              <div className="flex items-center gap-1.5 tabular-telemetry">
                <Clock className="h-3.5 w-3.5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                <span>~2 horas (a tu ritmo)</span>
              </div>
              <div className="flex items-center gap-1.5 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                <span>Certificado Técnico KROVAL</span>
              </div>
            </div>
          </div>

          {/* Info Note */}
          <div
            className={`flex items-start gap-2.5 rounded-none border border-[#64748B] border-l-[3px] p-3 text-xs text-[#334155] dark:text-[#CBD5E1] bg-[#E8ECF4] dark:bg-[#121317] ${
              isGate
                ? "border-l-[#E9A100] dark:border-l-[#E9A100]"
                : "border-l-[#5A29E4] dark:border-l-[#5A29E4]"
            }`}
          >
            <Info
              className="h-4 w-4 shrink-0 mt-0.5 text-[#0B0B0D] dark:text-[#E2E8F0]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              {isGate ? (
                <>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                    ¿Por qué aparece este aviso?
                  </strong>{" "}
                  Puedes consultar los trabajos disponibles en tu radar, pero por seguridad debes completar el curso antes de tomar o cotizar un servicio.
                </>
              ) : (
                <>
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Explora libremente el radar:
                  </strong>{" "}
                  Pulsa «Omitir por ahora» para revisar los trabajos disponibles; cuando vayas a aceptar o cotizar uno, te recordaremos completar el curso.
                </>
              )}
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="shrink-0 p-5 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col gap-2.5">
          <Button onClick={handleStartBasicCourse} className="w-full" size="lg">
            <span>
              {isGate ? "Ir a Realizar el Curso Ahora" : "Comenzar Curso de Inducción"}
            </span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>

          <Button variant="outline" onClick={handleDismiss} className="w-full">
            Omitir por ahora
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleBrowseCatalog}
            className="w-full text-xs"
          >
            Ver catálogo completo de Escuela KROVAL
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
