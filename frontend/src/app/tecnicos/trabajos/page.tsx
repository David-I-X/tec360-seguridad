"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  Loader2,
  Filter,
  MapPin,
  Calendar,
  ChevronRight,
  Star,
  Briefcase,
  ArrowLeft,
  ShieldCheck,
  Radio,
  Wrench,
  Video,
  Bell,
  ShieldAlert,
  Battery,
  CircleAlert,
  Car,
} from "lucide-react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"

import { ProtectedRoute } from "@/lib/auth-context"
import { Badge } from "@/components/ui/badge"
import { StatusLed } from "@/components/ui/button"

type BadgeVariant = "default" | "amber" | "secondary" | "destructive" | "outline"

const statusLabels: Record<string, { label: string; variant: BadgeVariant }> = {
  pending: { label: "Pendiente", variant: "amber" },
  assigned: { label: "Asignado", variant: "default" },
  en_route: { label: "En camino", variant: "default" },
  arrived: { label: "En sitio", variant: "default" },
  in_progress: { label: "En Progreso", variant: "default" },
  completed: { label: "Completado", variant: "secondary" },
  confirmed: { label: "Completado", variant: "secondary" },
  cancelled: { label: "Cancelado", variant: "destructive" },
}

interface TypeConfigItem {
  label: string
  pillar: "instalaciones" | "mecanica" | "reaccion" | "general"
  badgeVariant: BadgeVariant
  railClass: string
  icon: React.ComponentType<{ className?: string }>
}

const INSTALL_RAIL = "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
const MECH_RAIL = "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]"
const REACT_RAIL = "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]"

const typeConfig: Record<string, TypeConfigItem> = {
  gps_installation: {
    label: "GPS 4G + Corte",
    pillar: "instalaciones",
    badgeVariant: "default",
    railClass: INSTALL_RAIL,
    icon: Radio,
  },
  gps_maintenance: {
    label: "Mtto. GPS",
    pillar: "instalaciones",
    badgeVariant: "default",
    railClass: INSTALL_RAIL,
    icon: Wrench,
  },
  camera_installation: {
    label: "Dashcam HD",
    pillar: "instalaciones",
    badgeVariant: "default",
    railClass: INSTALL_RAIL,
    icon: Video,
  },
  alarm_installation: {
    label: "Alarma Perimétrica",
    pillar: "instalaciones",
    badgeVariant: "default",
    railClass: INSTALL_RAIL,
    icon: Bell,
  },
  oil_change: {
    label: "Aceite Sintético",
    pillar: "mecanica",
    badgeVariant: "amber",
    railClass: MECH_RAIL,
    icon: Wrench,
  },
  tire_change: {
    label: "Llantas / Desvare",
    pillar: "mecanica",
    badgeVariant: "amber",
    railClass: MECH_RAIL,
    icon: Car,
  },
  battery_service: {
    label: "Batería 12V",
    pillar: "mecanica",
    badgeVariant: "amber",
    railClass: MECH_RAIL,
    icon: Battery,
  },
  brake_service: {
    label: "Pastillas de Freno",
    pillar: "mecanica",
    badgeVariant: "amber",
    railClass: MECH_RAIL,
    icon: CircleAlert,
  },
  vehicle_recovery: {
    label: "Reacción Inmediata 24/7",
    pillar: "reaccion",
    badgeVariant: "destructive",
    railClass: REACT_RAIL,
    icon: ShieldAlert,
  },
}

type StatusFilter = "all" | "active" | "completed" | "warranty_active" | "warranty_expired"
type Radius = 5 | 10 | 20 | 50

interface ServiceItem {
  id: string
  title: string
  service_type: string
  status: string
  service_address: string
  service_city: string
  estimated_price?: number
  commission_amount?: number
  warranty_status?: string
  warranty_days_left?: number
  vehicle_plate?: string
  created_at: string
  service_lat?: number
  service_lon?: number
  tech_invoice_number?: string
  tech_pdf_url?: string
  invoice_number?: string
  pdf_url?: string
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

function TechnicianJobsContent() {
  const shouldReduceMotion = useReducedMotion()
  const [services, setServices] = useState<ServiceItem[]>([])
  const [stats, setStats] = useState({ total: 0, completed: 0, avgRating: 0 })
  const [isLoading, setIsLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [radius, setRadius] = useState<Radius>(20)
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null)

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {}
      )
    }
  }, [])

  useEffect(() => {
    async function fetchData() {
      const token = localStorage.getItem("access_token")
      setIsLoading(true)
      try {
        const response = await fetch(`${API_URL}/services?page_size=50`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })

        if (response.ok) {
          const data = await response.json()
          const items = data.items || []
          setServices(items)
          setStats({
            total: items.length,
            completed: items.filter((s: ServiceItem) =>
              ["completed", "confirmed"].includes(s.status)
            ).length,
            avgRating: 0,
          })
        } else {
          setServices([])
          setStats({ total: 0, completed: 0, avgRating: 0 })
        }
      } catch {
        setServices([])
        setStats({ total: 0, completed: 0, avgRating: 0 })
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()
  }, [API_URL])

  const filteredServices = services.filter((service) => {
    if (statusFilter === "active") {
      if (!["assigned", "en_route", "arrived", "in_progress"].includes(service.status)) return false
    } else if (statusFilter === "completed") {
      if (!["completed", "confirmed"].includes(service.status)) return false
    } else if (statusFilter === "warranty_active") {
      if (service.warranty_status !== "active") return false
    } else if (statusFilter === "warranty_expired") {
      if (service.warranty_status !== "expired") return false
    }
    if (userLocation && service.service_lat && service.service_lon) {
      const dist = haversineKm(
        userLocation.lat,
        userLocation.lng,
        service.service_lat,
        service.service_lon
      )
      if (dist > radius) return false
    }
    return true
  })

  const filterButtons: { key: StatusFilter; label: string }[] = [
    { key: "all", label: "Todos los Trabajos" },
    { key: "active", label: "Misiones Activas" },
    { key: "completed", label: "Completados" },
    { key: "warranty_active", label: "Garantía Activa (30d)" },
  ]

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
        <div className="flex items-start gap-3">
          <Link
            href="/tecnicos/dashboard"
            aria-label="Volver al panel técnico"
            className="mt-0.5 w-10 h-10 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#E8ECF4] dark:hover:bg-[#232429] flex items-center justify-center shrink-0 transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#334155] dark:text-[#CBD5E1]">
              KROVAL // RED TÉCNICA
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight flex items-center gap-2 mt-0.5">
              <Briefcase className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>Mis Trabajos y Misiones</span>
            </h1>
            <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
              Historial operativo de servicios ejecutados por Técnico Certificado KROVAL
            </p>
          </div>
        </div>

        <div className="self-start sm:self-auto inline-flex items-center gap-2 px-3 py-1.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-[#0B0B0D] dark:text-[#E2E8F0] text-xs font-mono font-bold">
          <StatusLed tone="amber" polarity="light" className="h-3.5 w-[4px] dark:border-[#E2E8F0]" />
          <span>Técnico Certificado KROVAL</span>
        </div>
      </div>

      {/* Top 3 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 font-mono">
        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-4 sm:p-5 text-center">
          <span className="text-[10px] sm:text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1] tracking-[0.12em]">
            Total Trabajos
          </span>
          <p className="text-3xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] mt-1 tabular-telemetry">
            {stats.total}
          </p>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Misiones asignadas
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-4 sm:p-5 text-center">
          <span className="text-[10px] sm:text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1] tracking-[0.12em]">
            Completados con Éxito
          </span>
          <p className="text-3xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] mt-1 tabular-telemetry">
            {stats.completed}
          </p>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Liquidación directa
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-none p-4 sm:p-5 text-center">
          <span className="text-[10px] sm:text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1] tracking-[0.12em] block">
            Calificación Promedio
          </span>
          <div className="flex items-center justify-center mt-2">
            <Badge variant="amber" className="text-sm px-3 py-1 tabular-telemetry">
              <Star className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{stats.avgRating > 0 ? stats.avgRating.toFixed(2) : "—"}</span>
            </Badge>
          </div>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-1.5">
            Nivel Operativo KROVAL
          </p>
        </div>
      </div>

      {/* Filters Bar */}
      <search
        aria-label="Filtrar trabajos"
        className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3.5 flex flex-wrap items-center justify-between gap-3 font-mono text-xs"
      >
        <div
          role="group"
          aria-label="Filtrar por estado"
          className="flex flex-wrap items-center gap-1.5"
        >
          <Filter className="h-3.5 w-3.5 text-[#334155] dark:text-[#CBD5E1] mr-1" aria-hidden="true" />
          {filterButtons.map((btn) => {
            const isSelected = statusFilter === btn.key
            return (
              <button
                key={btn.key}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setStatusFilter(btn.key)}
                className={`px-3 py-1.5 rounded-none border text-xs font-semibold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                  isSelected
                    ? "bg-[#5A29E4] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0]"
                    : "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] border-[#64748B]"
                }`}
              >
                {btn.label}
              </button>
            )
          })}
        </div>

        {userLocation && (
          <div
            role="group"
            aria-label="Radio de búsqueda en kilómetros"
            className="flex items-center gap-1.5 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none px-2.5 py-1"
          >
            <MapPin className="h-3.5 w-3.5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
            <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1]">Radio:</span>
            {([5, 10, 20, 50] as Radius[]).map((r) => {
              const isSelected = radius === r
              return (
                <button
                  key={r}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setRadius(r)}
                  className={`text-[10px] px-2 py-1 min-h-6 rounded-none border transition-colors motion-reduce:transition-none cursor-pointer tabular-telemetry focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                    isSelected
                      ? "bg-[#5A29E4] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0] font-bold"
                      : "border-transparent text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E8ECF4] dark:hover:bg-[#232429] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                  }`}
                >
                  {r}km
                </button>
              )
            })}
          </div>
        )}
      </search>

      {/* Service Jobs List */}
      <div className="space-y-3 font-mono">
        {isLoading ? (
          <div
            className="flex flex-col items-center justify-center py-16 text-[#334155] dark:text-[#CBD5E1] text-xs"
            role="status"
            aria-live="polite"
          >
            <Loader2
              className="h-8 w-8 motion-safe:animate-spin text-[#0B0B0D] dark:text-[#E2E8F0] mb-2"
              aria-hidden="true"
            />
            <p>Cargando tus misiones operativas...</p>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {filteredServices.length === 0 ? (
              <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-12 text-center text-[#334155] dark:text-[#CBD5E1] text-xs">
                <Briefcase
                  className="w-10 h-10 mx-auto mb-3 text-[#0B0B0D] dark:text-[#E2E8F0]"
                  aria-hidden="true"
                />
                <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  No se encontraron trabajos con los filtros seleccionados
                </p>
              </div>
            ) : (
              filteredServices.map((service, index) => {
                const stBadge = statusLabels[service.status] || {
                  label: service.status,
                  variant: "outline" as const,
                }
                const typeCfg = typeConfig[service.service_type] || {
                  label: service.service_type,
                  pillar: "general" as const,
                  badgeVariant: "secondary" as const,
                  railClass: INSTALL_RAIL,
                  icon: Wrench,
                }
                const TypeIcon = typeCfg.icon

                return (
                  <motion.div
                    key={service.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                    transition={
                      shouldReduceMotion ? { duration: 0 } : { delay: Math.min(index, 8) * 0.03 }
                    }
                  >
                    <Link
                      href={`/tecnicos/servicio/${service.id}`}
                      className={`block p-4 sm:p-5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] ${typeCfg.railClass} hover:bg-[#E8ECF4] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none group space-y-3 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="secondary" className="tabular-telemetry">
                            {service.vehicle_plate || "VEH-360"}
                          </Badge>
                          <Badge variant={typeCfg.badgeVariant}>
                            <TypeIcon className="w-3 h-3" aria-hidden="true" />
                            <span>{typeCfg.label}</span>
                          </Badge>
                          {service.warranty_status === "active" && (
                            <Badge variant="default" className="tabular-telemetry">
                              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                              <span>Garantía ({service.warranty_days_left}d)</span>
                            </Badge>
                          )}
                        </div>

                        <Badge variant={stBadge.variant} className="self-start sm:self-auto">
                          {stBadge.label}
                        </Badge>
                      </div>

                      <div>
                        <h2 className="font-display font-bold text-sm text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {service.title}
                        </h2>
                        <p className="text-xs font-sans text-[#334155] dark:text-[#CBD5E1] mt-1 flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-[#D91E36] shrink-0" aria-hidden="true" />
                          <span>
                            {service.service_address}, {service.service_city}
                          </span>
                        </p>
                      </div>

                      <div className="pt-2.5 border-t border-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="flex flex-wrap items-center gap-4 text-[#334155] dark:text-[#CBD5E1] text-[11px] tabular-telemetry">
                          <span className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                            <span>
                              {format(new Date(service.created_at), "dd MMM yyyy, HH:mm", {
                                locale: es,
                              })}
                            </span>
                          </span>
                          {service.estimated_price && (
                            <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              Cobro: ${service.estimated_price.toLocaleString("es-CO")} COP
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto">
                          {service.tech_invoice_number && (
                            <Badge variant="secondary" className="tabular-telemetry">
                              {service.tech_invoice_number}
                            </Badge>
                          )}
                          <span className="text-[#0B0B0D] dark:text-[#E2E8F0] transition-transform motion-reduce:transition-none group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0 flex items-center gap-1 text-[11px] font-bold">
                            <span>Ver Misión</span>
                            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </motion.div>
                )
              })
            )}
          </AnimatePresence>
        )}
      </div>
    </div>
  )
}

export default function TechnicianJobsPage() {
  return (
    <ProtectedRoute>
      <div className="pt-24 pb-12 px-4 md:px-6 lg:px-8 min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D]">
        <main className="max-w-4xl mx-auto">
          <TechnicianJobsContent />
        </main>
      </div>
    </ProtectedRoute>
  )
}
