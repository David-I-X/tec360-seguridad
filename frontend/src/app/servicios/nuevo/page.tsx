"use client"

import { Suspense } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import { OnboardingForm } from "@/components/auth/onboarding-form"
import { ServiceRequestForm } from "@/components/services/service-request-form"
import { StatusLed } from "@/components/ui/button"

function ServiceRequestContent() {
  const { hasCompletedOnboarding, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div
        role="status"
        className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] p-10 flex items-center justify-center gap-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]"
      >
        <StatusLed tone="violet" className="border-[#0B0B0D] dark:border-[#E2E8F0]" />
        <span>CARGANDO CONSOLA OPERATIVA...</span>
      </div>
    )
  }

  if (!hasCompletedOnboarding) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#64748B] pb-5">
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
            01 / VALIDACIÓN DE TITULARIDAD
          </div>
          <h2 className="font-display font-black uppercase text-2xl sm:text-3xl tracking-[-0.03em] text-[#0B0B0D] dark:text-[#E2E8F0] mt-1">
            COMPLETA TU PERFIL OPERATIVO
          </h2>
          <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mt-1.5">
            Antes de despachar un técnico certificado, verifica tus datos básicos de contacto.
          </p>
        </div>
        <OnboardingForm />
      </div>
    )
  }

  return <ServiceRequestForm />
}

export default function NewServicePage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-16 px-4 md:px-8">
        <div className="max-w-6xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#64748B]">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                <StatusLed tone="violet" className="border-[#0B0B0D] dark:border-[#E2E8F0]" />
                <span>01 / SOLICITUD OPERATIVA · WEB + APP</span>
              </div>
              <h1 className="font-display font-black uppercase text-2xl sm:text-3xl tracking-[-0.03em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                SOLICITAR SERVICIO VEHICULAR
              </h1>
            </div>

            <Link
              href="/servicios"
              className="neu-raised-light dark:neu-raised-dark inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[6px] font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] w-fit focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>MIS SERVICIOS</span>
            </Link>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-4 sm:p-6 md:p-8">
            <Suspense
              fallback={
                <div
                  role="status"
                  className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] p-10 flex items-center justify-center gap-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  <StatusLed tone="violet" className="border-[#0B0B0D] dark:border-[#E2E8F0]" />
                  <span>CARGANDO CONSOLA OPERATIVA...</span>
                </div>
              }
            >
              <ServiceRequestContent />
            </Suspense>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  )
}
