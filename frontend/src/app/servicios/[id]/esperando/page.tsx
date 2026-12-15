"use client"

import { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import {
  MapPin,
  Star,
  CheckCircle,
  Phone,
  Clock,
  ChevronDown,
  Radio,
  ShieldAlert,
  Bell,
  Car,
  Wrench,
} from "lucide-react"
import { ProtectedRoute } from "@/lib/auth-context"
import { getServiceById } from "@/lib/api"
import { getAvatarUrl } from "@/lib/utils"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import dynamic from "next/dynamic"

const WaitingMap = dynamic(() => import("@/components/services/service-map"), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-[#121317]" />,
})

function RadarPulse({
  isRecovery,
  shouldReduceMotion,
}: {
  isRecovery?: boolean
  shouldReduceMotion: boolean | null
}) {
  return (
    <div className="relative flex items-center justify-center w-28 h-28" aria-hidden="true">
      {!shouldReduceMotion &&
        [1, 2].map((i) => (
          <motion.div
            key={i}
            className="absolute w-[52px] h-[52px] border border-[#64748B]"
            initial={{ scale: 1, opacity: 0.8 }}
            animate={{ scale: (52 + i * 28) / 52, opacity: 0 }}
            transition={{ duration: 2.2, delay: i * 0.7, repeat: Infinity, ease: "easeOut" }}
          />
        ))}
      <div
        className={`relative z-10 w-14 h-14 border border-[#64748B] border-l-[3px] flex items-center justify-center bg-[#121317] text-[#E2E8F0] ${
          isRecovery ? "border-l-[#D91E36]" : "border-l-[#5A29E4]"
        }`}
      >
        {isRecovery ? <ShieldAlert className="w-7 h-7" /> : <Radio className="w-7 h-7" />}
      </div>
    </div>
  )
}

function DotsLoader({
  isRecovery,
  shouldReduceMotion,
}: {
  isRecovery?: boolean
  shouldReduceMotion: boolean | null
}) {
  const toneColor = isRecovery ? "bg-[#D91E36]" : "bg-[#5A29E4]"
  return (
    <div className="flex gap-2" aria-hidden="true">
      {[0, 1, 2].map((i) =>
        shouldReduceMotion ? (
          <div key={i} className={`w-2 h-2 border border-[#E2E8F0] ${toneColor}`} />
        ) : (
          <motion.div
            key={i}
            className={`w-2 h-2 border border-[#E2E8F0] ${toneColor}`}
            animate={{ y: [0, -4, 0], opacity: [0.45, 1, 0.45] }}
            transition={{ duration: 0.9, delay: i * 0.15, repeat: Infinity }}
          />
        )
      )}
    </div>
  )
}

function StatusStepper({
  status,
  isRecovery,
}: {
  status: string
  isRecovery?: boolean
}) {
  const steps = [
    {
      key: "assigned",
      label: isRecovery ? "Equipo asignado" : "Técnico asignado",
      icon: Bell,
      detail: isRecovery ? "Tu equipo aceptó la alerta" : "Especialista Certificado KROVAL asignado",
    },
    {
      key: "en_route",
      label: "En camino",
      icon: Car,
      detail: isRecovery ? "El equipo de reacción está en ruta" : "El técnico se desplaza a tu ubicación",
    },
    {
      key: "arrived",
      label: "En sitio",
      icon: MapPin,
      detail: isRecovery ? "Equipo presente en coordenadas" : "El especialista llegó a tu vehículo",
    },
    {
      key: "in_progress",
      label: isRecovery ? "Operando" : "En ejecución",
      icon: isRecovery ? ShieldAlert : Wrench,
      detail: isRecovery ? "Asegurando el vehículo" : "Instalación y pruebas de telemetría",
    },
    {
      key: "completed",
      label: "Completado",
      icon: CheckCircle,
      detail: isRecovery ? "Vehículo asegurado" : "Servicio verificado y completado",
    },
  ]

  const current = steps.findIndex((s) => s.key === status)
  const activeStep = steps[current] || steps[0]
  const ActiveIcon = activeStep.icon

  return (
    <div className="w-full space-y-4">
      <div
        className={`flex items-center gap-3 p-3.5 bg-[#121317] border border-[#64748B] border-l-[3px] ${
          isRecovery ? "border-l-[#D91E36]" : "border-l-[#5A29E4]"
        }`}
      >
        <div className="w-9 h-9 border border-[#64748B] bg-[#16181D] flex items-center justify-center shrink-0 text-[#E2E8F0]">
          <ActiveIcon className="w-4 h-4" aria-hidden="true" />
        </div>
        <div>
          <p className="font-display font-bold text-sm uppercase text-[#E2E8F0]">{activeStep.label}</p>
          <p className="text-xs text-[#CBD5E1] mt-0.5">{activeStep.detail}</p>
        </div>
      </div>

      <div className="space-y-2">
        {steps.map((step, i) => {
          const done = i < current
          const active = i === current
          const upcoming = i > current
          const StepIcon = step.icon

          return (
            <div
              key={step.key}
              className="flex items-center gap-3 px-2 py-1"
            >
              <div
                className={`w-7 h-7 rounded-none flex items-center justify-center border shrink-0 ${
                  done
                    ? "bg-[#5A29E4] border-[#E2E8F0] text-[#FFFFFF]"
                    : active
                      ? "bg-[#232429] border-[#E2E8F0] text-[#E2E8F0]"
                      : "bg-[#121317] border-[#64748B] text-[#CBD5E1]"
                }`}
              >
                {done ? (
                  <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <StepIcon className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </div>
              <div className="flex-1">
                <p
                  className={`font-mono text-xs uppercase tracking-[0.06em] ${
                    done || active
                      ? "text-[#E2E8F0] font-bold"
                      : upcoming
                        ? "text-[#CBD5E1]"
                        : "text-[#CBD5E1]"
                  }`}
                >
                  {step.label}
                </p>
              </div>
              {active && (
                <StatusLed tone={isRecovery ? "red" : "violet"} polarity="dark" />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TechnicianCard({
  technician,
  serviceId,
  isRecovery,
  shouldReduceMotion,
}: {
  technician: any
  serviceId: string
  isRecovery?: boolean
  shouldReduceMotion: boolean | null
}) {
  const router = useRouter()
  const [imgError, setImgError] = useState(false)

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
      className={`w-full bg-[#121317] border border-[#64748B] border-l-[3px] rounded-none p-5 ${
        isRecovery ? "border-l-[#D91E36]" : "border-l-[#5A29E4]"
      }`}
    >
      <h3 className="text-[11px] font-mono font-bold text-[#CBD5E1] uppercase tracking-[0.12em] mb-4">
        {isRecovery ? "Unidad de Reacción Asignada" : "Especialista Certificado Asignado"}
      </h3>

      <div className="flex items-center gap-4 mb-4">
        {technician.avatar_url && !imgError ? (
          <div className="w-14 h-14 rounded-none overflow-hidden shrink-0 border border-[#64748B] bg-[#16181D]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getAvatarUrl(technician.avatar_url)}
              alt={technician.full_name || (isRecovery ? "Agente" : "Técnico")}
              width={56}
              height={56}
              className="w-full h-full object-cover"
              onError={() => setImgError(true)}
            />
          </div>
        ) : (
          <div className="w-14 h-14 rounded-none flex items-center justify-center bg-[#16181D] border border-[#64748B] text-[#E2E8F0] text-xl font-bold font-mono shrink-0">
            {(technician.full_name || "T").charAt(0).toUpperCase()}
          </div>
        )}

        <div className="flex-1 min-w-0">
          <p className="font-display font-bold text-base text-[#E2E8F0] leading-tight truncate">
            {technician.full_name || "Técnico asignado"}
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-1.5">
            <Badge variant="amber" className="tabular-telemetry">
              <Star className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>{technician.average_rating ? technician.average_rating.toFixed(1) : "—"}</span>
            </Badge>
            <Badge variant="secondary" className="bg-[#232429] text-[#E2E8F0]">
              Técnico Certificado KROVAL
            </Badge>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mt-2">
        <Button
          type="button"
          variant="outline"
          disabled={!(technician.id || technician.user_id)}
          className="w-full h-11 text-xs bg-[#16181D] text-[#E2E8F0] hover:bg-[#232429] hover:text-[#E2E8F0] focus-visible:outline-[#E2E8F0]"
          onClick={() => {
            const techProfileId = technician.id || technician.user_id
            if (techProfileId) router.push(`/tecnicos/perfil/${techProfileId}`)
          }}
        >
          Ver Hoja de Vida
        </Button>

        {technician.phone ? (
          <a
            href={`tel:${technician.phone}`}
            className="neu-raised-dark rounded-[6px] w-full h-11 px-4 inline-flex items-center justify-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#E2E8F0] transition-all motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#E2E8F0]"
          >
            <StatusLed tone="violet" polarity="dark" />
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Llamar</span>
          </a>
        ) : (
          <Button
            type="button"
            className="w-full h-11 text-xs"
            onClick={() => router.push(`/servicios/${serviceId}`)}
          >
            <StatusLed tone="violet" polarity="dark" />
            <Phone className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Contactar</span>
          </Button>
        )}
      </div>
    </motion.div>
  )
}

const normalSearchMessages = [
  "Contactando técnicos certificados en un radio de 15 km...",
  "Analizando telemetría y tiempos de arribo por tráfico...",
  "Evaluando competencias para tu tipo de vehículo...",
  "Transmitiendo expediente a especialistas disponibles...",
]

const recoverySearchMessages = [
  "Alerta prioritaria: contactando patrullas de reacción...",
  "Localizando unidad motorizada a menos de 5 km...",
  "Coordinando canal radial de telemetría y geolocalización...",
  "Activando protocolo de protección y escolta inmediata...",
]

function WaitingContent() {
  const params = useParams()
  const router = useRouter()
  const shouldReduceMotion = useReducedMotion()
  const serviceId = (params?.id as string) || ""
  const [service, setService] = useState<any>(null)
  const [msgIndex, setMsgIndex] = useState(0)
  const [technicianFound, setTechnicianFound] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const startTime = useRef(Date.now())
  const isMounted = useRef(true)

  const isRecovery = service?.service_type === "vehicle_recovery"
  const currentMessages = isRecovery ? recoverySearchMessages : normalSearchMessages

  useEffect(() => {
    isMounted.current = true
    return () => {
      isMounted.current = false
    }
  }, [])

  useEffect(() => {
    const t = setInterval(() => setMsgIndex((i) => (i + 1) % currentMessages.length), 3200)
    return () => clearInterval(t)
  }, [currentMessages.length])

  useEffect(() => {
    const t = setInterval(() => {
      if (isMounted.current) {
        setElapsedSeconds(Math.floor((Date.now() - startTime.current) / 1000))
      }
    }, 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (!serviceId) return
    async function fetchService() {
      try {
        const data = await getServiceById(serviceId)
        if (data && isMounted.current) {
          setService(data)
          if (
            data.technician_id ||
            ["assigned", "en_route", "arrived", "in_progress", "completed"].includes(data.status)
          ) {
            setTechnicianFound(true)
          }
        }
      } catch (e) {
        console.error("Error fetching waiting service:", e)
      }
    }

    fetchService()
    const interval = setInterval(fetchService, 5000)
    return () => clearInterval(interval)
  }, [serviceId])

  return (
    <div className="fixed inset-0 flex flex-col bg-[#0B0B0D] text-[#E2E8F0] pt-24 overflow-hidden">
      <div className="absolute inset-0 z-0">
        <WaitingMap
          lat={service?.service_lat || 4.6852}
          lng={service?.service_lon || -74.0538}
          address={service?.service_address || "Bogotá, Colombia"}
          className="w-full h-full"
        />
        <div className="absolute inset-0 bg-[#0B0B0D]/80" />
      </div>

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 pb-4">
        <div
          className={`flex items-center gap-2.5 bg-[#16181D] border border-[#64748B] border-l-[3px] px-3.5 py-2 rounded-none ${
            isRecovery ? "border-l-[#D91E36]" : "border-l-[#5A29E4]"
          }`}
        >
          <StatusLed tone={isRecovery ? "red" : "violet"} polarity="dark" />
          <span className="text-xs font-mono font-bold uppercase tracking-[0.1em] text-[#E2E8F0]">
            {isRecovery ? "DESPACHO EMERGENCIA 24/7" : "RADAR DE DESPACHO ACTIVO"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {elapsedSeconds > 0 && (
            <div className="flex items-center gap-1.5 bg-[#16181D] border border-[#64748B] rounded-none px-3 py-2 text-xs text-[#CBD5E1] font-mono tabular-telemetry">
              <Clock className="w-3.5 h-3.5 text-[#E2E8F0]" aria-hidden="true" />
              <span>
                {elapsedSeconds < 60
                  ? "Justo ahora"
                  : `${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s`}
              </span>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Ver detalles del servicio"
            className="bg-[#16181D] text-[#E2E8F0] hover:bg-[#232429] hover:text-[#E2E8F0] focus-visible:outline-[#E2E8F0]"
            onClick={() => router.push(`/servicios/${serviceId}`)}
          >
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      <div className="relative z-10 mt-auto w-full px-0 sm:px-4">
        <motion.div
          initial={shouldReduceMotion ? false : { y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
          className="bg-[#16181D] border-t border-x border-[#64748B] rounded-none px-5 pb-8 pt-5 max-h-[72dvh] overflow-y-auto overscroll-contain max-w-xl mx-auto"
        >
          <div className="w-12 h-[2px] bg-[#64748B] mx-auto mb-5" aria-hidden="true" />

          <AnimatePresence mode="wait">
            {!technicianFound ? (
              <motion.div
                key="searching"
                initial={shouldReduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
                className="flex flex-col items-center text-center gap-4 py-2"
              >
                <RadarPulse isRecovery={isRecovery} shouldReduceMotion={shouldReduceMotion} />
                <div>
                  <h1 className="font-display text-xl font-extrabold uppercase tracking-[-0.02em] text-[#E2E8F0] mb-1.5">
                    {isRecovery ? "Coordinando Escuadrón de Reacción" : "Buscando al Especialista Óptimo"}
                  </h1>
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={msgIndex}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
                      role="status"
                      className="text-xs text-[#CBD5E1] min-h-5 max-w-md mx-auto"
                    >
                      {currentMessages[msgIndex]}
                    </motion.p>
                  </AnimatePresence>
                </div>

                <DotsLoader isRecovery={isRecovery} shouldReduceMotion={shouldReduceMotion} />

                <div className="w-full pt-4 border-t border-[#64748B] flex flex-col gap-2.5">
                  <Button
                    type="button"
                    onClick={() => router.push(`/servicios/${serviceId}/cotizaciones`)}
                    variant="outline"
                    className="w-full h-11 bg-[#121317] text-[#E2E8F0] hover:bg-[#232429] hover:text-[#E2E8F0] focus-visible:outline-[#E2E8F0]"
                  >
                    Ver Cotizaciones Técnicas Recibidas
                  </Button>
                  <Button
                    type="button"
                    onClick={() => router.push(`/servicios/${serviceId}`)}
                    size="lg"
                    className="w-full justify-between"
                  >
                    <span className="flex items-center gap-2.5">
                      <StatusLed tone={isRecovery ? "red" : "violet"} polarity="dark" />
                      <span>Ir a la Consola de Misión</span>
                    </span>
                    <span aria-hidden="true">→</span>
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="assigned"
                initial={shouldReduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
                className="space-y-5"
              >
                {service?.technician && (
                  <TechnicianCard
                    technician={service.technician}
                    serviceId={service.id}
                    isRecovery={isRecovery}
                    shouldReduceMotion={shouldReduceMotion}
                  />
                )}

                {service?.status && service.status !== "pending" && (
                  <StatusStepper status={service.status} isRecovery={isRecovery} />
                )}

                <Button
                  type="button"
                  size="lg"
                  onClick={() => router.push(`/servicios/${serviceId}`)}
                  className="w-full justify-between"
                >
                  <span className="flex items-center gap-2.5">
                    <StatusLed tone={isRecovery ? "red" : "violet"} polarity="dark" />
                    <span>Ver Misión Completa</span>
                  </span>
                  <span aria-hidden="true">→</span>
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  )
}

export default function EsperandoPage() {
  return (
    <ProtectedRoute>
      <WaitingContent />
    </ProtectedRoute>
  )
}
