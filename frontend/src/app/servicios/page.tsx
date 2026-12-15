"use client"

import { useEffect, useState, useMemo } from "react"
import Link from "next/link"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  Plus, MapPin, ChevronRight,
  ClipboardList, CheckCircle2, XCircle, ArrowLeft, Search,
  LayoutGrid, List, Map as MapIcon, Radio, Video, BellRing,
  ShieldAlert, Wrench, Clock, FileText, Activity,
  Navigation, User, X, Car, Download
} from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"

import { ProtectedRoute } from "@/lib/auth-context"
import { getApiBaseUrl } from "@/lib/api"
import { Button, StatusLed, type LedTone } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { getAvatarUrl } from "@/lib/utils"
import { FleetOverviewMap } from "@/components/services/fleet-overview-map"

type BadgeVariant = "default" | "amber" | "secondary" | "destructive" | "outline"

interface StatusMeta {
  label: string
  variant: BadgeVariant
  led: LedTone
}

const statusLabels: Record<string, StatusMeta> = {
  pending: { label: "Pendiente", variant: "amber", led: "amber" },
  quoted: { label: "Con Cotizaciones", variant: "default", led: "violet" },
  assigned: { label: "Asignado", variant: "default", led: "violet" },
  en_route: { label: "En camino", variant: "default", led: "violet" },
  arrived: { label: "Llegó al sitio", variant: "default", led: "violet" },
  in_progress: { label: "En Progreso", variant: "default", led: "violet" },
  completed: { label: "Completado", variant: "secondary", led: "violet" },
  confirmed: { label: "Terminado", variant: "secondary", led: "violet" },
  cancelled: { label: "Cancelado", variant: "destructive", led: "red" },
}

interface ServiceTypeConfig {
  label: string
  icon: React.ComponentType<{ className?: string }>
}

interface PillarConfig {
  pillar: "installation" | "reaction" | "mechanics"
  label: string
  badgeVariant: BadgeVariant
  railClass: string
  led: LedTone
  ctaLabel: string
}

function getPillarConfig(serviceType: string): PillarConfig {
  if (serviceType.startsWith("vehicle_recovery")) {
    return {
      pillar: "reaction",
      label: "REACCIÓN INMEDIATA 24/7",
      badgeVariant: "destructive",
      railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      led: "red",
      ctaLabel: "Ver Seguimiento →",
    }
  }

  if (
    [
      "oil_change",
      "tire_change",
      "battery_service",
      "brake_service",
      "chain_kit_service",
      "spark_bulbs_wipers",
    ].includes(serviceType)
  ) {
    return {
      pillar: "mechanics",
      label: "MECÁNICA BÁSICA EXPRESS",
      badgeVariant: "amber",
      railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      led: "amber",
      ctaLabel: "Ver Acta →",
    }
  }

  return {
    pillar: "installation",
    label: "INSTALACIONES VEHICULARES",
    badgeVariant: "default",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
    led: "violet",
    ctaLabel: "Telemetría →",
  }
}

const serviceTypeConfigs: Record<string, ServiceTypeConfig> = {
  gps_installation: { label: "Instalación GPS Satelital", icon: Radio },
  gps_maintenance: { label: "Mantenimiento GPS", icon: Radio },
  camera_installation: { label: "Instalación Dashcam HD", icon: Video },
  camera_maintenance: { label: "Mantenimiento Dashcam", icon: Video },
  alarm_installation: { label: "Instalación de Alarma", icon: BellRing },
  alarm_maintenance: { label: "Mantenimiento de Alarma", icon: BellRing },
  oil_change: { label: "Cambio de Aceite y Filtro", icon: Wrench },
  tire_change: { label: "Cambio / Desvare de Llantas", icon: Wrench },
  battery_service: { label: "Batería (Inicio / Cambio)", icon: Wrench },
  brake_service: { label: "Pastillas y Ajuste de Frenos", icon: Wrench },
  chain_kit_service: { label: "Kit de Arrastre / Cadena", icon: Wrench },
  spark_bulbs_wipers: { label: "Vehículo no enciende", icon: Wrench },
  vehicle_recovery: { label: "Equipo de Reacción 24/7", icon: ShieldAlert },
  other: { label: "Servicio Técnico", icon: Wrench },
}

type StatusFilter = "all" | "active" | "quoted" | "completed"
type ViewMode = "grid" | "list" | "map"

const ACTIVE_STATUSES = ["assigned", "en_route", "arrived", "in_progress"]

interface ServiceItem {
  id: string
  title: string
  service_type: string
  status: string
  service_city?: string
  service_address?: string
  description?: string
  scheduled_date?: string
  created_at?: string
  vehicle_plate?: string
  vehicle_model?: string
  pdf_url?: string
  invoice_number?: string
  final_price?: number
  estimated_price?: number
  technician?: {
    full_name?: string
    avatar_url?: string
  }
}

function formatPriceLabel(service: ServiceItem): string {
  if (service.final_price) return `$${Number(service.final_price).toLocaleString("es-CO")}`
  if (service.estimated_price) return `$${Number(service.estimated_price).toLocaleString("es-CO")}`
  return "Por cotizar"
}

function MyServicesContent() {
  const shouldReduceMotion = useReducedMotion()
  const [services, setServices] = useState<ServiceItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [viewMode, setViewMode] = useState<ViewMode>("grid")
  const [searchQuery, setSearchQuery] = useState("")

  useEffect(() => {
    async function fetchServices() {
      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null
      if (!token) return

      setIsLoading(true)
      try {
        const apiUrl = getApiBaseUrl()
        const response = await fetch(`${apiUrl}/services?page_size=100`, {
          headers: { Authorization: `Bearer ${token}` },
        })

        if (!response.ok) {
          throw new Error("Error al cargar servicios")
        }

        const data = await response.json()
        const servicesList = data.services || data.items || []
        setServices(Array.isArray(servicesList) ? servicesList : [])
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Error al conectar con el servidor"
        setError(message)
      } finally {
        setIsLoading(false)
      }
    }

    fetchServices()
  }, [])

  const filteredServices = useMemo(() => {
    return services.filter((service) => {
      if (statusFilter === "active" && !ACTIVE_STATUSES.includes(service.status)) {
        return false
      }
      if (statusFilter === "quoted" && service.status !== "quoted" && service.status !== "pending") {
        return false
      }
      if (statusFilter === "completed" && service.status !== "completed" && service.status !== "confirmed") {
        return false
      }

      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase()
        const titleMatch = (service.title || "").toLowerCase().includes(query)
        const typeMatch = (service.service_type || "").toLowerCase().includes(query)
        const cityMatch = (service.service_city || "").toLowerCase().includes(query)
        const addressMatch = (service.service_address || "").toLowerCase().includes(query)
        const descMatch = (service.description || "").toLowerCase().includes(query)
        const techMatch = service.technician?.full_name?.toLowerCase().includes(query)

        return Boolean(titleMatch || typeMatch || cityMatch || addressMatch || descMatch || techMatch)
      }

      return true
    })
  }, [services, statusFilter, searchQuery])

  const activeCount = useMemo(() => services.filter((s) => ACTIVE_STATUSES.includes(s.status)).length, [services])
  const quotedCount = useMemo(() => services.filter((s) => ["quoted", "pending"].includes(s.status)).length, [services])
  const completedCount = useMemo(() => services.filter((s) => ["completed", "confirmed"].includes(s.status)).length, [services])

  const liveMissionService = useMemo(() => {
    return services.find((s) => ACTIVE_STATUSES.includes(s.status))
  }, [services])

  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Cargando servicios">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="space-y-2">
            <Skeleton className="h-8 w-60 rounded-none motion-reduce:animate-none bg-[#C8D0DF] dark:bg-[#232429] border border-[#64748B]" />
            <Skeleton className="h-4 w-80 rounded-none motion-reduce:animate-none bg-[#C8D0DF] dark:bg-[#232429] border border-[#64748B]" />
          </div>
          <Skeleton className="h-11 w-48 rounded-none motion-reduce:animate-none bg-[#C8D0DF] dark:bg-[#232429] border border-[#64748B]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <Skeleton
              key={i}
              className="h-24 w-full rounded-none motion-reduce:animate-none bg-[#C8D0DF] dark:bg-[#232429] border border-[#64748B]"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 mt-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton
              key={i}
              className="h-64 w-full rounded-none motion-reduce:animate-none bg-[#C8D0DF] dark:bg-[#232429] border border-[#64748B]"
            />
          ))}
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-none p-8 text-center bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] max-w-md mx-auto">
        <XCircle className="w-12 h-12 text-[#D91E36] mx-auto mb-3" aria-hidden="true" />
        <h2 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mb-2">
          Error al cargar servicios
        </h2>
        <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mb-6">{error}</p>
        <Button onClick={() => window.location.reload()}>Reintentar conexión</Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header & Primary Action */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none mb-2 gap-1.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Volver al Inicio</span>
          </Link>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#334155] dark:text-[#CBD5E1]">
            KROVAL // CENTRO DE CONTROL
          </p>
          <h1 className="text-2xl sm:text-3xl font-display font-extrabold tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0] mt-0.5">
            Mis Servicios
          </h1>
          <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
            Instalaciones Vehiculares • Reacción 24/7 • Mecánica Básica Express
          </p>
        </div>

        <Button asChild size="lg" className="shrink-0">
          <Link href="/servicios/nuevo">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Solicitar Nuevo Servicio</span>
          </Link>
        </Button>
      </div>

      {/* Live Mission Banner */}
      {liveMissionService && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
          className="rounded-none p-5 sm:p-6 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusLed tone="amber" />
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Servicio en curso
                </span>
                <Badge variant="default">
                  {statusLabels[liveMissionService.status]?.label || liveMissionService.status}
                </Badge>
              </div>

              <h2 className="text-lg sm:text-xl font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                {liveMissionService.title}
              </h2>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#334155] dark:text-[#CBD5E1]">
                <span className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="h-3.5 w-3.5 text-[#D91E36] shrink-0" aria-hidden="true" />
                  <span className="truncate">{liveMissionService.service_address || "Medellín, Colombia"}</span>
                </span>
                {liveMissionService.scheduled_date && (
                  <span className="flex items-center gap-1.5 font-mono tabular-telemetry">
                    <Clock className="h-3.5 w-3.5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    <span>{format(new Date(liveMissionService.scheduled_date), "PPP 'a las' p", { locale: es })}</span>
                  </span>
                )}
                {liveMissionService.technician?.full_name && (
                  <span className="flex items-center gap-1.5 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Técnico Certificado KROVAL: {liveMissionService.technician.full_name}</span>
                  </span>
                )}
              </div>
            </div>

            <Button asChild className="shrink-0">
              <Link href={`/servicios/${liveMissionService.id}`}>
                <Navigation className="h-4 w-4" aria-hidden="true" />
                <span>Rastrear en Vivo</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </motion.div>
      )}

      {/* HUD Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]">
          <div className="flex items-center justify-between text-[#334155] dark:text-[#CBD5E1] mb-1">
            <span className="text-[10px] font-mono uppercase font-bold tracking-[0.14em]">
              SERVICIOS EN CURSO
            </span>
            <Activity className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {activeCount.toString().padStart(2, "0")}
          </p>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Instalaciones y asistencias en vivo
          </p>
        </div>

        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]">
          <div className="flex items-center justify-between text-[#334155] dark:text-[#CBD5E1] mb-1">
            <span className="text-[10px] font-mono uppercase font-bold tracking-[0.14em]">
              SOLICITUDES EN COTIZACIÓN
            </span>
            <FileText className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {quotedCount.toString().padStart(2, "0")}
          </p>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Propuestas pendientes de revisión
          </p>
        </div>

        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]">
          <div className="flex items-center justify-between text-[#334155] dark:text-[#CBD5E1] mb-1">
            <span className="text-[10px] font-mono uppercase font-bold tracking-[0.14em]">
              HISTORIAL FINALIZADO
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {completedCount.toString().padStart(2, "0")}
          </p>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Completados con acta y factura DIAN
          </p>
        </div>
      </div>

      {/* Toolbar (Search, Filters & View Switcher) */}
      <div className="p-3 sm:p-4 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div role="group" aria-label="Filtrar servicios por estado" className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "all", label: `Todos (${services.length})`, led: false },
              { id: "active", label: `En Operación (${activeCount})`, led: true },
              { id: "quoted", label: `Cotizaciones (${quotedCount})`, led: false },
              { id: "completed", label: `Completados (${completedCount})`, led: false },
            ] as const
          ).map((item) => {
            const isSelected = statusFilter === item.id
            return (
              <button
                key={item.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setStatusFilter(item.id)}
                className={`px-3 py-1.5 rounded-none border text-xs font-mono font-semibold uppercase tracking-[0.06em] whitespace-nowrap transition-colors motion-reduce:transition-none cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] tabular-telemetry ${
                  isSelected
                    ? "bg-[#16181D] text-[#FFFFFF] border-[#0B0B0D] border-l-[3px] border-l-[#5A29E4] dark:bg-[#232429] dark:text-[#E2E8F0] dark:border-[#E2E8F0] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                    : "bg-[#FFFFFF] text-[#0B0B0D] border-[#64748B] hover:bg-[#D8DEE9] dark:bg-[#16181D] dark:text-[#E2E8F0] dark:hover:bg-[#232429]"
                }`}
              >
                {item.led && (
                  <StatusLed
                    tone="amber"
                    polarity={isSelected ? "dark" : "light"}
                    className="h-3.5 w-[4px]"
                  />
                )}
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#334155] dark:text-[#CBD5E1]"
              aria-hidden="true"
            />
            <Input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar servicio, técnico..."
              aria-label="Buscar servicio o técnico"
              className="h-9 rounded-none pl-9 pr-9 text-xs"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => setSearchQuery("")}
                className="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Modo de visualización"
            className="flex items-center p-1 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] gap-1"
          >
            {(
              [
                { id: "grid", label: "Vista en Cuadrícula", Icon: LayoutGrid },
                { id: "list", label: "Vista en Lista Compacta", Icon: List },
                { id: "map", label: "Mapa de Cobertura", Icon: MapIcon },
              ] as const
            ).map(({ id, label, Icon }) => {
              const isSelected = viewMode === id
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={label}
                  title={label}
                  onClick={() => setViewMode(id)}
                  className={`p-1.5 rounded-none border transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                    isSelected
                      ? "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-b-[3px] border-b-[#5A29E4] dark:border-b-[#E2E8F0]"
                      : "bg-transparent border-transparent text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E8ECF4] dark:hover:bg-[#232429] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Content Views */}
      {filteredServices.length === 0 ? (
        <div className="rounded-none p-12 text-center bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
          <div className="w-14 h-14 rounded-none bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center mx-auto mb-4 border border-[#64748B]">
            <ClipboardList className="w-7 h-7" aria-hidden="true" />
          </div>
          <h2 className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mb-1">
            {searchQuery ? "Sin resultados para tu búsqueda" : "No tienes servicios en esta categoría"}
          </h2>
          <p className="text-xs text-[#334155] dark:text-[#CBD5E1] max-w-sm mx-auto mb-6">
            {searchQuery
              ? `No encontramos coincidencias para "${searchQuery}". Prueba con otros términos.`
              : "Solicita instalación de GPS satelital 4G, cámaras de seguridad o asistencia mecánica certificada."}
          </p>
          {searchQuery ? (
            <Button variant="outline" size="sm" onClick={() => setSearchQuery("")}>
              Limpiar búsqueda
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link href="/servicios/nuevo">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Solicitar mi primer servicio</span>
              </Link>
            </Button>
          )}
        </div>
      ) : viewMode === "map" ? (
        <FleetOverviewMap services={filteredServices} className="h-[580px]" />
      ) : viewMode === "list" ? (
        <div className="rounded-none overflow-hidden bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
          <div className="divide-y divide-[#64748B]">
            {filteredServices.map((service) => {
              const statusInfo: StatusMeta = statusLabels[service.status] || {
                label: "En revisión",
                variant: "outline",
                led: "neutral",
              }
              const typeConfig = serviceTypeConfigs[service.service_type] || serviceTypeConfigs.other
              const pillarConfig = getPillarConfig(service.service_type)
              const TypeIcon = typeConfig.icon
              const isLive = ACTIVE_STATUSES.includes(service.status)

              return (
                <article
                  key={service.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-[#E8ECF4] dark:hover:bg-[#121317] transition-colors motion-reduce:transition-none"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-10 h-10 rounded-none flex items-center justify-center shrink-0 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] ${pillarConfig.railClass}`}
                    >
                      <TypeIcon className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <Badge variant={pillarConfig.badgeVariant}>{pillarConfig.label}</Badge>
                        <h3 className="text-sm font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                          <Link
                            href={`/servicios/${service.id}`}
                            className="hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                          >
                            {service.title}
                          </Link>
                        </h3>
                        {isLive && <Badge variant="default">EN VIVO</Badge>}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#334155] dark:text-[#CBD5E1]">
                        <span className="flex items-center gap-1 truncate max-w-[220px]">
                          <MapPin className="w-3 h-3 text-[#D91E36] shrink-0" aria-hidden="true" />
                          <span className="truncate">{service.service_address || service.service_city || "Sin ubicación"}</span>
                        </span>
                        {(service.vehicle_plate || service.vehicle_model) && (
                          <span className="flex items-center gap-1 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            <Car className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>
                              {service.vehicle_model || "Vehículo"}{" "}
                              {service.vehicle_plate ? `• ${service.vehicle_plate.toUpperCase()}` : ""}
                            </span>
                          </span>
                        )}
                        <span className="flex items-center gap-1 font-mono text-[11px] tabular-telemetry">
                          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>
                            {service.scheduled_date
                              ? format(new Date(service.scheduled_date), "dd/MM/yyyy · p", { locale: es })
                              : service.created_at
                                ? format(new Date(service.created_at), "dd/MM/yyyy", { locale: es })
                                : "Reciente"}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0 w-full sm:w-auto justify-between sm:justify-end">
                    {service.pdf_url && (
                      <a
                        href={service.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-none text-[11px] font-mono font-bold uppercase tracking-[0.06em] bg-[#E8ECF4] hover:bg-[#D8DEE9] dark:bg-[#121317] dark:hover:bg-[#232429] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                        title="Ver / Descargar Factura Electrónica DIAN"
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Factura {service.invoice_number || "DIAN"}</span>
                        <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                    )}

                    <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>

                    <span className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                      {formatPriceLabel(service)}
                    </span>

                    <Button asChild size="sm">
                      <Link href={`/servicios/${service.id}`}>{pillarConfig.ctaLabel}</Link>
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredServices.map((service, index) => {
            const statusInfo: StatusMeta = statusLabels[service.status] || {
              label: "En revisión",
              variant: "outline",
              led: "neutral",
            }
            const typeConfig = serviceTypeConfigs[service.service_type] || serviceTypeConfigs.other
            const pillarConfig = getPillarConfig(service.service_type)
            const isLive = ACTIVE_STATUSES.includes(service.status)

            return (
              <motion.article
                key={service.id}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : { delay: Math.min(index, 8) * 0.03 }}
                className="h-full"
              >
                <div
                  className={`h-full rounded-none p-5 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] ${pillarConfig.railClass} flex flex-col justify-between`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <Badge variant={pillarConfig.badgeVariant}>{pillarConfig.label}</Badge>

                      <div className="flex items-center gap-1.5">
                        {isLive && <Badge variant="default">EN VIVO</Badge>}
                        <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                      </div>
                    </div>

                    <h3 className="text-base font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0] line-clamp-1 mb-1">
                      <Link
                        href={`/servicios/${service.id}`}
                        className="hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      >
                        {service.title}
                      </Link>
                    </h3>
                    <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] font-medium line-clamp-1 mb-3">
                      {typeConfig.label}
                    </p>

                    {(service.vehicle_plate || service.vehicle_model) && (
                      <div className="flex items-center gap-1.5 mb-2.5 px-2 py-1 rounded-none bg-[#E8ECF4] dark:bg-[#121317] text-[11px] text-[#0B0B0D] dark:text-[#E2E8F0] w-fit border border-[#64748B]">
                        <Car className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span className="font-semibold">{service.vehicle_model || "Vehículo"}</span>
                        {service.vehicle_plate && (
                          <span className="font-mono uppercase font-bold tabular-telemetry">
                            • {service.vehicle_plate}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1] mb-4">
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#D91E36] shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {service.service_address
                            ? service.service_city &&
                              !service.service_address.toLowerCase().includes(service.service_city.toLowerCase())
                              ? `${service.service_address}, ${service.service_city}`
                              : service.service_address
                            : "Ubicación por definir"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {service.scheduled_date
                            ? format(new Date(service.scheduled_date), "dd/MM/yyyy · p", { locale: es })
                            : service.created_at
                              ? `Creado ${format(new Date(service.created_at), "dd/MM/yyyy", { locale: es })}`
                              : "Reciente"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="pt-3 border-t border-[#64748B] mb-4">
                      {service.technician ? (
                        <div className="flex items-center gap-2.5">
                          {service.technician.avatar_url ? (
                            <img
                              src={getAvatarUrl(service.technician.avatar_url)}
                              alt={service.technician.full_name || "Técnico"}
                              width={28}
                              height={28}
                              className="w-7 h-7 rounded-none object-cover border border-[#64748B]"
                            />
                          ) : (
                            <div className="w-7 h-7 rounded-none flex items-center justify-center font-bold text-xs bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B]">
                              {(service.technician.full_name || "T").charAt(0)}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                              {service.technician.full_name}
                            </p>
                            <p className="text-[10px] font-mono font-medium truncate text-[#334155] dark:text-[#CBD5E1]">
                              Técnico Certificado KROVAL
                            </p>
                          </div>
                        </div>
                      ) : service.status === "quoted" ? (
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                          <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="truncate">Cotizaciones disponibles</span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 text-[#334155] dark:text-[#CBD5E1] text-xs">
                          <StatusLed tone="amber" className="h-3.5 w-[4px]" />
                          <span className="text-[11px] truncate">Buscando técnicos certificados</span>
                        </div>
                      )}
                    </div>

                    {service.pdf_url && (
                      <div className="mb-3">
                        <a
                          href={service.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-between w-full px-2.5 py-1.5 rounded-none text-xs font-mono font-bold uppercase tracking-[0.06em] bg-[#E8ECF4] hover:bg-[#D8DEE9] dark:bg-[#121317] dark:hover:bg-[#232429] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                          title="Ver / Descargar Factura Electrónica DIAN"
                        >
                          <span className="inline-flex items-center gap-1.5 truncate">
                            <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">Factura {service.invoice_number || "DIAN"}</span>
                          </span>
                          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </a>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#64748B]">
                      <div>
                        <span className="block text-[9px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                          {service.final_price
                            ? "PRECIO FINAL"
                            : service.estimated_price
                              ? "PRECIO ESTIMADO"
                              : "COTIZACIÓN"}
                        </span>
                        <span className="text-sm font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                          {formatPriceLabel(service)}
                        </span>
                      </div>

                      <Button asChild size="sm">
                        <Link href={`/servicios/${service.id}`}>{pillarConfig.ctaLabel}</Link>
                      </Button>
                    </div>
                  </div>
                </div>
              </motion.article>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function MyServicesPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <MyServicesContent />
        </div>
      </div>
    </ProtectedRoute>
  )
}
