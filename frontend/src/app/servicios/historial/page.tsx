"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { motion, useReducedMotion } from "framer-motion"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  ArrowLeft,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  ChevronRight,
  Shield,
  Wrench,
  MapPin,
  CalendarIcon,
  FileText,
  Download,
} from "lucide-react"
import { ProtectedRoute } from "@/lib/auth-context"
import { getUserServices } from "@/lib/api"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { GlassCard } from "@/components/ui/glass-card"

const STATUS_CONFIG: Record<
  string,
  {
    label: string
    rail: string
    icon: React.ElementType
    badge: "default" | "amber" | "secondary" | "destructive" | "outline"
  }
> = {
  pending: {
    label: "Pendiente",
    rail: "border-l-[3px] border-l-[#E9A100]",
    icon: Clock,
    badge: "amber",
  },
  quoted: {
    label: "Con cotizaciones",
    rail: "border-l-[3px] border-l-[#5A29E4]",
    icon: Clock,
    badge: "default",
  },
  assigned: {
    label: "Asignado",
    rail: "border-l-[3px] border-l-[#5A29E4]",
    icon: Shield,
    badge: "default",
  },
  en_route: {
    label: "En camino",
    rail: "border-l-[3px] border-l-[#5A29E4]",
    icon: Shield,
    badge: "default",
  },
  arrived: {
    label: "Llegó",
    rail: "border-l-[3px] border-l-[#5A29E4]",
    icon: Shield,
    badge: "default",
  },
  in_progress: {
    label: "En progreso",
    rail: "border-l-[3px] border-l-[#5A29E4]",
    icon: Wrench,
    badge: "default",
  },
  completed: {
    label: "Completado",
    rail: "border-l-[3px] border-l-[#0B0B0D] dark:border-l-[3px] dark:border-l-[#E2E8F0]",
    icon: CheckCircle,
    badge: "outline",
  },
  confirmed: {
    label: "Completado",
    rail: "border-l-[3px] border-l-[#0B0B0D] dark:border-l-[3px] dark:border-l-[#E2E8F0]",
    icon: CheckCircle,
    badge: "outline",
  },
  cancelled: {
    label: "Cancelado",
    rail: "border-l-[3px] border-l-[#D91E36]",
    icon: XCircle,
    badge: "destructive",
  },
}

const TYPE_LABELS: Record<string, string> = {
  camera_installation: "Dashcam HD",
  alarm_installation: "Alarma",
  gps_installation: "GPS Tracker",
  camera_maintenance: "Mant. Dashcam",
  alarm_maintenance: "Mant. Alarma",
  gps_maintenance: "Mant. GPS",
  oil_change: "Cambio de Aceite",
  tire_change: "Cambio de Llantas",
  battery_service: "Batería / Corriente",
  brake_service: "Pastillas de Freno",
  chain_kit_service: "Kit de Arrastre",
  spark_bulbs_wipers: "Vehículo no enciende",
  vehicle_recovery: "Reacción",
  other: "Servicio Técnico",
}

const FILTERS = ["Todos", "Activos", "Completados", "Con Garantía", "Cancelados"] as const
type Filter = (typeof FILTERS)[number]

function matchesFilter(service: any, filter: Filter): boolean {
  if (filter === "Todos") return true
  if (filter === "Activos") {
    return ["pending", "quoted", "assigned", "en_route", "arrived", "in_progress"].includes(service.status)
  }
  if (filter === "Completados") return ["completed", "confirmed"].includes(service.status)
  if (filter === "Con Garantía") return service.warranty_status === "active"
  if (filter === "Cancelados") return service.status === "cancelled"
  return true
}

function ServiceCard({
  service,
  index,
  shouldReduceMotion,
}: {
  service: any
  index: number
  shouldReduceMotion: boolean | null
}) {
  const cfg = STATUS_CONFIG[service.status] || STATUS_CONFIG.pending
  const Icon = cfg.icon

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : { delay: index * 0.04, duration: 0.25 }}
    >
      <GlassCard className={`p-5 ${cfg.rail} hover:border-[#0B0B0D] dark:hover:border-[#E2E8F0]`}>
        <Link
          href={`/servicios/${service.id}`}
          className="block group focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-[4px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display font-bold text-sm leading-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
                      {TYPE_LABELS[service.service_type] || "Servicio"}
                    </p>
                    {service.warranty_status === "active" && (
                      <Badge variant="default">Garantía ({service.warranty_days_left}d)</Badge>
                    )}
                    {service.warranty_status === "expired" && (
                      <Badge variant="secondary">Garantía Vencida</Badge>
                    )}
                  </div>
                  {service.vehicle_model && (
                    <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-1">
                      {service.vehicle_model}
                    </p>
                  )}
                </div>
                <Badge variant={cfg.badge} className="shrink-0">
                  {cfg.label}
                </Badge>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                {service.scheduled_date && (
                  <span className="flex items-center gap-1">
                    <CalendarIcon className="w-3 h-3" aria-hidden="true" />
                    {format(new Date(service.scheduled_date), "dd MMM yyyy", { locale: es })}
                  </span>
                )}
                {service.service_address && (
                  <span className="flex items-center gap-1 truncate max-w-[200px]">
                    <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                    {service.service_address}
                  </span>
                )}
                {service.estimated_price && (
                  <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] ml-auto">
                    ${Number(service.estimated_price).toLocaleString()}
                  </span>
                )}
              </div>

              {service.technician?.full_name && (
                <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-2 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{service.technician.full_name}</span>
                </p>
              )}
            </div>

            <ChevronRight
              className="w-4 h-4 text-[#334155] dark:text-[#CBD5E1] group-hover:text-[#0B0B0D] dark:group-hover:text-[#E2E8F0] shrink-0 mt-1 transition-colors motion-reduce:transition-none"
              aria-hidden="true"
            />
          </div>
        </Link>

        {service.pdf_url && (
          <div className="mt-3 pt-3 border-t border-[#64748B] flex items-center justify-between">
            <a
              href={service.pdf_url}
              target="_blank"
              rel="noopener noreferrer"
              className="neu-raised-light dark:neu-raised-dark inline-flex items-center gap-2 px-3 py-1.5 rounded-[4px] font-mono text-xs font-bold uppercase tracking-[0.06em] text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              title="Ver Factura Electrónica DIAN"
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Factura {service.invoice_number || "Electrónica DIAN"}</span>
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
      </GlassCard>
    </motion.div>
  )
}

function HistorialContent() {
  const router = useRouter()
  const shouldReduceMotion = useReducedMotion()
  const [services, setServices] = useState<any[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [filter, setFilter] = useState<Filter>("Todos")

  useEffect(() => {
    getUserServices()
      .then((data) => {
        const list = Array.isArray(data) ? data : data.services || data.items || []
        list.sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
        setServices(list)
      })
      .catch(console.error)
      .finally(() => setIsLoading(false))
  }, [])

  const filtered = services.filter((s) => matchesFilter(s, filter))

  const active = services.filter((s) => matchesFilter(s, "Activos")).length
  const completed = services.filter((s) => ["completed", "confirmed"].includes(s.status)).length
  const warrantyCount = services.filter((s) => s.warranty_status === "active").length

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-4 pb-5 border-b border-[#64748B]">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Volver"
          onClick={() => router.back()}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Button>
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
            KROVAL LIVE · TRAZABILIDAD
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
            Mis Servicios
          </h1>
          <p className="text-[#334155] dark:text-[#CBD5E1] text-sm">
            Historial completo de solicitudes y facturación DIAN
          </p>
        </div>
      </div>

      {!isLoading && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] p-4 text-center">
            <p className="text-2xl font-display font-black text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {active}
            </p>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1] mt-1">
              Activos
            </p>
          </div>
          <div className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-4 text-center">
            <p className="text-2xl font-display font-black text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {completed}
            </p>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1] mt-1">
              Completados
            </p>
          </div>
          <div className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] p-4 text-center">
            <p className="text-2xl font-display font-black text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {warrantyCount}
            </p>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1] mt-1">
              En Garantía
            </p>
          </div>
          <div className="flat-readout-light dark:flat-readout-dark p-4 text-center">
            <p className="text-2xl font-display font-black text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {services.length}
            </p>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1] mt-1">
              Total
            </p>
          </div>
        </div>
      )}

      <div
        role="group"
        aria-label="Filtrar historial de servicios"
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {FILTERS.map((f) => {
          const isSelected = filter === f
          return (
            <button
              key={f}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setFilter(f)}
              className={`shrink-0 px-3.5 py-2 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.08em] transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                isSelected
                  ? "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                  : "border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
              }`}
            >
              {f}
            </button>
          )
        })}
      </div>

      {isLoading ? (
        <div
          role="status"
          className="flat-readout-light dark:flat-readout-dark p-12 flex items-center justify-center gap-3 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]"
        >
          <Loader2 className="w-5 h-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <span>CARGANDO HISTORIAL...</span>
        </div>
      ) : filtered.length === 0 ? (
        <GlassCard className="p-10 text-center space-y-4">
          <div className="mx-auto w-12 h-12 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0]">
            <Shield className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <p className="font-display font-bold text-lg text-[#0B0B0D] dark:text-[#E2E8F0]">
              {filter === "Todos" ? "Sin servicios registrados" : `Sin servicios ${filter.toLowerCase()}`}
            </p>
            <p className="text-[#334155] dark:text-[#CBD5E1] text-sm mt-1">
              {filter === "Todos" ? "Solicita tu primer servicio de protección vehicular." : "Prueba otro filtro operativo."}
            </p>
          </div>
          {filter === "Todos" && (
            <Button type="button" size="lg" onClick={() => router.push("/servicios/nuevo")}>
              <StatusLed tone="violet" polarity="dark" />
              <span>Solicitar servicio →</span>
            </Button>
          )}
        </GlassCard>
      ) : (
        <div className="space-y-3">
          {filtered.map((svc, i) => (
            <ServiceCard
              key={svc.id}
              service={svc}
              index={i}
              shouldReduceMotion={shouldReduceMotion}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default function HistorialPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-16 px-4">
        <HistorialContent />
      </div>
    </ProtectedRoute>
  )
}
