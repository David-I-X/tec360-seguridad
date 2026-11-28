"use client"

import { motion, useReducedMotion } from "framer-motion"
import { Radio, ShieldAlert, Zap, Navigation } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { StatusLed } from "@/components/ui/button"

interface DispatchRadarCardProps {
  service: {
    service_type?: string
  }
}

export function DispatchRadarCard({ service }: DispatchRadarCardProps) {
  const shouldReduceMotion = useReducedMotion()
  const isRecovery = service?.service_type === "vehicle_recovery"

  return (
    <div
      className={`rounded-none p-5 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] ${
        isRecovery
          ? "border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]"
          : "border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
      }`}
    >
      <div className="flex flex-col sm:flex-row items-center gap-5">
        {/* Square Concentric Radar Indicator */}
        <div className="relative flex items-center justify-center w-20 h-20 shrink-0" aria-hidden="true">
          {!shouldReduceMotion &&
            [1, 2].map((i) => (
              <motion.div
                key={i}
                className="absolute w-12 h-12 rounded-none border border-[#64748B]"
                initial={{ scale: 1, opacity: 0.8 }}
                animate={{ scale: 1 + i * 0.35, opacity: 0 }}
                transition={{ duration: 2.2, delay: i * 0.7, repeat: Infinity, ease: "easeOut" }}
              />
            ))}
          <div
            className={`relative z-10 flex items-center justify-center w-12 h-12 rounded-none bg-[#121317] border border-[#64748B] border-l-[3px] text-[#E2E8F0] ${
              isRecovery ? "border-l-[#D91E36]" : "border-l-[#5A29E4]"
            }`}
          >
            {isRecovery ? (
              <ShieldAlert className="w-6 h-6" aria-hidden="true" />
            ) : (
              <Radio className="w-6 h-6" aria-hidden="true" />
            )}
          </div>
        </div>

        {/* Dispatch Telemetry Copy */}
        <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <StatusLed
              tone={isRecovery ? "red" : "violet"}
              polarity="light"
              className="dark:border-[#E2E8F0]"
            />
            <Badge variant={isRecovery ? "destructive" : "default"}>
              {isRecovery ? "DESPACHO DE EMERGENCIA 24/7" : "DESPACHADOR INTELIGENTE ACTIVO"}
            </Badge>
            <Badge variant="secondary">OLAS DE ASIGNACIÓN V2</Badge>
          </div>

          <h2 className="text-sm sm:text-base font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
            {isRecovery
              ? "Localizando Unidad de Reacción Más Cercana"
              : "Buscando al Especialista Óptimo en tu Zona"}
          </h2>

          <p className="text-xs text-[#334155] dark:text-[#CBD5E1] max-w-xl leading-relaxed">
            {isRecovery
              ? "Prioridad máxima activada. El sistema contacta motorizados tácticos a menos de 5 km para respuesta inmediata."
              : "El motor de despacho evalúa proximidad satelital, calificación de clientes y congestión vial para asignar técnico."}
          </p>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-1 text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
            <span className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
              <span>Notificación prioritaria en curso</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Navigation className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
              <span>Valle de Aburrá</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
