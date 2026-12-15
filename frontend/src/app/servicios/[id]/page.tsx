"use client"

import { useEffect, useState, useCallback, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import dynamic from "next/dynamic"
import Link from "next/link"
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  MessageSquare,
  Navigation,
  Package,
  PanelRightOpen,
  Phone,
  Shield,
  ShieldCheck,
  Star,
  Truck,
  Wrench,
  X,
  XCircle,
} from "lucide-react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"

import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import { getServiceById, cancelService, confirmService, getApiBaseUrl } from "@/lib/api"
import { Button, StatusLed, type LedTone } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RatingModal } from "@/components/ratings/rating-modal"
import PaymentModal from "@/components/PaymentModal"
import { ServiceConfirmationModal } from "@/components/services/service-confirmation-modal"
import { TrackingSimulator } from "@/components/services/tracking-simulator"
import { DispatchRadarCard } from "@/components/services/dispatch-radar-card"
import { getAvatarUrl } from "@/lib/utils"
import { requiresVehicleInspection } from "@/lib/service-utils"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { ServiceChat } from "@/components/chat/ServiceChat"
import { serviceWebSocket, type WebSocketMessage } from "@/lib/websocket"

const FullScreenServiceMap = dynamic(
  () => import("@/components/services/service-map"),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full h-full flex flex-col items-center justify-center bg-[#0B0B0D] text-[#CBD5E1] gap-3"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-8 w-8 motion-safe:animate-spin text-[#E2E8F0]" aria-hidden="true" />
        <span className="text-xs font-mono uppercase tracking-[0.14em]">
          Iniciando Enlace Satelital...
        </span>
      </div>
    ),
  }
)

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
  confirmed: { label: "Completado", variant: "secondary", led: "violet" },
  cancelled: { label: "Cancelado", variant: "destructive", led: "red" },
}

const API_URL = getApiBaseUrl()

type PillarType = "instalacion" | "reaccion" | "mecanica"

interface PillarConfig {
  type: PillarType
  name: string
  badgeVariant: BadgeVariant
  railClass: string
}

function getPillarConfig(serviceType?: string): PillarConfig {
  switch (serviceType) {
    case "vehicle_recovery":
      return {
        type: "reaccion",
        name: "Equipo de Reacción 24/7",
        badgeVariant: "destructive",
        railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      }
    case "oil_change":
    case "tire_change":
    case "battery_service":
    case "brake_service":
    case "chain_kit_service":
    case "spark_bulbs_wipers":
      return {
        type: "mecanica",
        name: "Mecánica Básica Express",
        badgeVariant: "amber",
        railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      }
    case "camera_installation":
    case "alarm_installation":
    case "gps_installation":
    case "camera_maintenance":
    case "alarm_maintenance":
    case "gps_maintenance":
    default:
      return {
        type: "instalacion",
        name: "Instalaciones Vehiculares",
        badgeVariant: "default",
        railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
      }
  }
}

interface ServiceDetailData {
  id: string
  title?: string
  service_type?: string
  status: string
  description?: string
  service_address?: string
  service_city?: string
  service_lat?: number
  service_lon?: number
  scheduled_date?: string
  created_at?: string
  estimated_price?: number
  payment_method?: string
  pdf_url?: string
  qr_url?: string
  invoice_number?: string
  dian_status?: string
  cufe?: string
  warranty_status?: string
  warranty_days_left?: number
  warranty_expires_at?: string
  service_metadata?: {
    vehicle_plate?: string
    supplies_provider?: string
    supplies_notes?: string
    service_category?: string
    vehicle_inspection?: {
      client_confirmed?: boolean
      client_confirmed_at?: string
      vehicle_km?: number | string
      general_notes?: string
      categories?: Record<string, Record<string, { status?: string; notes?: string }>>
    }
    [key: string]: unknown
  }
  client?: {
    full_name?: string
    phone?: string
  }
  technician?: {
    user_id?: string
    full_name?: string
    avatar_url?: string
    email?: string
    average_rating?: number
  }
}

function ServiceDetailContent() {
  const params = useParams()
  const router = useRouter()
  const { user } = useAuth()
  const shouldReduceMotion = useReducedMotion()
  const [service, setService] = useState<ServiceDetailData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  const [isSlideOpen, setIsSlideOpen] = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const [copiedCoord, setCopiedCoord] = useState(false)
  const [isChatOpen, setIsChatOpen] = useState(false)

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640)
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  const [showRatingModal, setShowRatingModal] = useState(false)
  const [hasRated, setHasRated] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [confirmModalMode, setConfirmModalMode] = useState<"inspection" | "completion" | null>(null)

  const [token, setToken] = useState<string | null>(null)
  const [technicianLocation, setTechnicianLocation] = useState<{ lat: number; lng: number } | null>(null)
  const wsLocationReceived = useRef(false)
  const pollingRef = useRef<NodeJS.Timeout | null>(null)

  useEffect(() => {
    async function fetchService() {
      try {
        const data = await getServiceById(params.id as string)
        setService(data)
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Error al cargar servicio"
        setError(message)
      } finally {
        setIsLoading(false)
      }
    }
    fetchService()

    if (typeof window !== "undefined") {
      setToken(localStorage.getItem("access_token"))
    }
  }, [params.id])

  const fetchLocationViaREST = useCallback(async () => {
    if (!params.id || !token) return
    try {
      const response = await fetch(`${API_URL}/location/${params.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (response.ok) {
        const data = await response.json()
        if (data.technician_location) {
          setTechnicianLocation({
            lat: data.technician_location.lat,
            lng: data.technician_location.lng,
          })
        }
      }
    } catch (err) {
      console.warn("[LiveTracking] REST location fetch failed:", err)
    }
  }, [params.id, token])

  useEffect(() => {
    if (!service?.id || !token) return

    const activeTracking = ["assigned", "en_route", "arrived", "in_progress", "completed"].includes(
      service.status
    )
    if (!activeTracking) return

    serviceWebSocket.connect(service.id, token)

    const unsubscribe = serviceWebSocket.onMessage((message: WebSocketMessage) => {
      if (message.type === "inspection_submitted") {
        const inspectionData = message.data?.inspection
        setService((prev) => {
          if (!prev) return prev
          const meta = { ...(prev.service_metadata || {}) }
          meta.vehicle_inspection = inspectionData
          return { ...prev, service_metadata: meta }
        })
        setConfirmModalMode("inspection")
      } else if (message.type === "status_update") {
        const { status: newStatus, technician: techData } = message.data
        setService((prev) =>
          prev
            ? {
                ...prev,
                status: newStatus,
                technician: techData || prev.technician,
              }
            : prev
        )
        if (newStatus === "completed") {
          setConfirmModalMode("completion")
        }
      } else if (message.type === "location_update") {
        const { lat, lng } = message.data
        setTechnicianLocation({ lat, lng })
        wsLocationReceived.current = true
      }
    })

    fetchLocationViaREST()
    pollingRef.current = setInterval(() => {
      if (!wsLocationReceived.current) {
        fetchLocationViaREST()
      }
    }, 8000)

    return () => {
      unsubscribe()
      serviceWebSocket.disconnect()
      if (pollingRef.current) clearInterval(pollingRef.current)
    }
  }, [service?.id, service?.status, token, fetchLocationViaREST])

  const handleCancel = async () => {
    setIsCancelling(true)
    try {
      await cancelService(params.id as string)
      setService((prev) => (prev ? { ...prev, status: "cancelled" } : prev))
    } catch (err: unknown) {
      console.error("Cancel error:", err)
    } finally {
      setIsCancelling(false)
    }
  }

  const handleConfirm = async (method: string) => {
    try {
      await confirmService(params.id as string, method)
      setService((prev) =>
        prev ? { ...prev, status: "confirmed", payment_method: method } : prev
      )
    } catch (err: unknown) {
      console.error("Confirm error:", err)
    }
  }

  const copyCoordinates = () => {
    const lat = service?.service_lat || 6.2442
    const lon = service?.service_lon || -75.5636
    const coordsText = `${lat.toFixed(6)}, ${lon.toFixed(6)}`
    navigator.clipboard.writeText(coordsText)
    setCopiedCoord(true)
    setTimeout(() => setCopiedCoord(false), 2000)
  }

  if (isLoading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B0B0D] text-[#CBD5E1]">
        <h1 className="sr-only">Consola de Servicio</h1>
        <div
          className="flex flex-col items-center justify-center gap-4"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-10 w-10 motion-safe:animate-spin text-[#E2E8F0]" aria-hidden="true" />
          <p className="text-sm font-mono uppercase tracking-[0.14em] text-[#CBD5E1]">
            Cargando consola de servicio...
          </p>
        </div>
      </div>
    )
  }

  if (error || !service) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B0B0D] p-6 text-center">
        <div className="p-8 rounded-none bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] max-w-md w-full">
          <XCircle className="w-12 h-12 text-[#D91E36] mx-auto mb-4" aria-hidden="true" />
          <h1 className="font-display text-lg font-bold text-[#E2E8F0] mb-2">
            Error al cargar servicio
          </h1>
          <p className="text-sm text-[#CBD5E1] mb-6">{error || "Servicio no encontrado"}</p>
          <Button onClick={() => router.push("/servicios")} className="w-full">
            Volver a Servicios
          </Button>
        </div>
      </div>
    )
  }

  const statusInfo: StatusMeta = statusLabels[service.status] || {
    label: service.status,
    variant: "outline",
    led: "neutral",
  }

  const pillar = getPillarConfig(service.service_type)
  const isTechnician = user?.role === "technician" || user?.role === "reaction_team"
  const showQuotationsCard = user?.role === "client" && ["pending", "quoted"].includes(service.status)
  const latValue = service.service_lat || 6.2442
  const lonValue = service.service_lon || -75.5636
  const inspectionPending =
    requiresVehicleInspection(service) &&
    Boolean(service.service_metadata?.vehicle_inspection) &&
    !service.service_metadata?.vehicle_inspection?.client_confirmed &&
    user?.role === "client"

  return (
    <div className="relative w-full h-full overflow-hidden flex">
      {!isSlideOpen && (
        <h1 className="sr-only">{service.title || "Servicio Técnico"}</h1>
      )}
      {/* 1. Fullscreen Map Background */}
      <div className="absolute inset-0 w-full h-full z-0">
        <FullScreenServiceMap
          lat={latValue}
          lng={lonValue}
          address={service.service_address}
          technicianLat={technicianLocation?.lat}
          technicianLng={technicianLocation?.lng}
          className="w-full h-full"
          legendClassName={!isSlideOpen ? "bottom-24 sm:bottom-4" : undefined}
        />
      </div>

      {/* 2. Floating Overlays on Map (Forced Dark) */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => router.push("/servicios")}
          className="rounded-none bg-[#16181D] hover:bg-[#232429] border border-[#64748B] text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E2E8F0] flex items-center gap-2 px-3.5 py-1.5 h-9 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2E8F0]"
        >
          <ArrowLeft className="w-4 h-4 text-[#E2E8F0]" aria-hidden="true" />
          <span className="hidden sm:inline">Volver a Servicios</span>
          <span className="sm:hidden">Volver</span>
        </button>
      </div>

      <AnimatePresence>
        {!isSlideOpen && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={shouldReduceMotion ? { duration: 0 } : undefined}
            className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20"
          >
            <Button
              onClick={() => setIsSlideOpen(true)}
              className="rounded-none border-[#64748B] px-3.5 h-9"
            >
              <PanelRightOpen className="w-4 h-4" aria-hidden="true" />
              <span>Ver Detalles</span>
              <Badge
                variant="secondary"
                className="hidden sm:inline-flex bg-[#232429] text-[#E2E8F0] border-[#64748B]"
              >
                {statusInfo.label}
              </Badge>
            </Button>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!isSlideOpen && isMobile && (
          <motion.div
            initial={shouldReduceMotion ? false : { y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { y: 80, opacity: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : undefined}
            className="fixed bottom-3 inset-x-3 z-20 sm:hidden"
          >
            <button
              type="button"
              onClick={() => setIsSlideOpen(true)}
              className={`w-full flex items-center justify-between p-3 rounded-none bg-[#16181D] hover:bg-[#232429] border border-[#64748B] ${pillar.railClass} text-[#E2E8F0] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2E8F0]`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <StatusLed tone={statusInfo.led} polarity="dark" className="h-5 w-[4px]" />
                <div className="text-left truncate">
                  <p className="text-xs font-bold text-[#E2E8F0] font-display truncate">
                    {service.title || "Servicio Técnico"}
                  </p>
                  <p className="text-[10px] text-[#CBD5E1] font-mono tabular-telemetry">
                    {statusInfo.label}
                    {service.estimated_price
                      ? ` · $${service.estimated_price.toLocaleString("es-CO")}`
                      : ""}
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1 text-xs font-mono font-semibold text-[#E2E8F0] shrink-0 bg-[#232429] border border-[#64748B] px-2.5 py-1">
                <span>Detalles</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {process.env.NODE_ENV === "development" && (
        <div className="hidden sm:block absolute bottom-14 left-4 z-20 max-w-xs">
          <TrackingSimulator
            serviceId={service.id}
            destLat={latValue}
            destLng={lonValue}
          />
        </div>
      )}

      <AnimatePresence>
        {isSlideOpen && isMobile && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : undefined}
            onClick={() => setIsSlideOpen(false)}
            className="fixed inset-0 bg-[#0B0B0D]/70 z-25 sm:hidden"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* 3. Slide-Out Lateral Telemetry Drawer */}
      <AnimatePresence>
        {isSlideOpen && (
          <motion.aside
            key="telemetry-slide"
            variants={{
              hidden: isMobile ? { y: "100%", opacity: 0 } : { x: "100%", opacity: 0 },
              visible: isMobile ? { y: 0, opacity: 1 } : { x: 0, opacity: 1 },
            }}
            initial={shouldReduceMotion ? false : "hidden"}
            animate="visible"
            exit={shouldReduceMotion ? { opacity: 0 } : "hidden"}
            transition={
              shouldReduceMotion
                ? { duration: 0 }
                : { type: "spring", damping: 28, stiffness: 280 }
            }
            aria-label="Panel lateral de detalles del servicio"
            className="fixed sm:absolute bottom-0 left-0 right-0 sm:top-0 sm:left-auto sm:right-0 sm:bottom-0 w-full sm:w-[440px] md:w-[470px] max-h-[78dvh] sm:max-h-full h-auto sm:h-full z-30 flex flex-col bg-[#E8ECF4] dark:bg-[#121317] border-t sm:border-t-0 sm:border-l border-[#64748B] rounded-none shadow-none overflow-hidden"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-2 pb-1 flex justify-center bg-[#FFFFFF] dark:bg-[#16181D] border-b border-[#64748B]">
              <button
                type="button"
                onClick={() => setIsSlideOpen(false)}
                aria-label="Cerrar panel de detalles"
                className="w-16 py-2.5 flex justify-center cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <span aria-hidden="true" className="w-12 h-1.5 bg-[#64748B] block" />
              </button>
            </div>

            {/* Slide Header */}
            <div className="p-3.5 sm:p-5 border-b border-[#64748B] flex items-center justify-between gap-3 bg-[#FFFFFF] dark:bg-[#16181D]">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-none border border-[#64748B] ${pillar.railClass} bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0`}
                >
                  <Shield className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-sm sm:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] font-display tracking-tight truncate">
                    {service.title || "Servicio Técnico"}
                  </h1>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className="text-[10px] sm:text-[11px] font-mono font-semibold text-[#334155] dark:text-[#CBD5E1] truncate">
                      {pillar.name}
                    </span>
                    {service.service_metadata?.vehicle_plate && (
                      <Badge variant={pillar.badgeVariant} className="tabular-telemetry">
                        [{String(service.service_metadata.vehicle_plate).toUpperCase()}]
                      </Badge>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                <button
                  type="button"
                  onClick={() => setIsSlideOpen(false)}
                  className="p-1.5 rounded-none border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#E8ECF4] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  aria-label="Cerrar panel lateral"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Slide Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 overscroll-contain">
              {/* 1. Timestamp & Location */}
              <div className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1] pb-1">
                <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-telemetry">
                  <Clock className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  <span>
                    {service.scheduled_date ? (
                      <>
                        <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] font-sans">
                          Hora del servicio:
                        </strong>{" "}
                        {format(new Date(service.scheduled_date), "PPP 'a las' p", { locale: es })}
                      </>
                    ) : service.created_at ? (
                      `Creado: ${format(new Date(service.created_at), "PPP p", { locale: es })}`
                    ) : (
                      "Programación inmediata"
                    )}
                  </span>
                </div>
                <div className="flex items-start gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <MapPin className="w-3.5 h-3.5 text-[#D91E36] shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-snug">
                    {service.service_address}
                    {service.service_city ? `, ${service.service_city}` : ""}
                  </span>
                </div>
              </div>

              {/* 2. Navigation / Coordinates */}
              {isTechnician ? (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                      DESTINO // NAVEGACIÓN
                    </span>
                    <span className="text-[11px] font-mono text-[#0B0B0D] dark:text-[#E2E8F0] font-semibold tabular-telemetry">
                      {latValue.toFixed(4)}, {lonValue.toFixed(4)}
                    </span>
                  </div>
                  <Button asChild className="w-full">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${latValue},${lonValue}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Navigation className="w-4 h-4" aria-hidden="true" />
                      <span>Ir a Google Maps</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  </Button>
                </div>
              ) : (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                      COORDENADAS GPS
                    </span>
                    <button
                      type="button"
                      onClick={copyCoordinates}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-[11px] font-mono font-semibold uppercase tracking-[0.06em] bg-[#E8ECF4] hover:bg-[#D8DEE9] dark:bg-[#121317] dark:hover:bg-[#232429] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    >
                      {copiedCoord ? (
                        <>
                          <Check className="w-3 h-3 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                          <span>¡Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" aria-hidden="true" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                      <p className="text-[9px] font-mono uppercase tracking-[0.12em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                        Latitud
                      </p>
                      <p className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                        {latValue.toFixed(6)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                      <p className="text-[9px] font-mono uppercase tracking-[0.12em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                        Longitud
                      </p>
                      <p className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                        {lonValue.toFixed(6)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. Current Status HUD */}
              <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
                <span className="block text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] mb-2.5">
                  CONSOLA OPERATIVA // ESTADO
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#64748B] border border-[#64748B] text-center">
                  <div className="bg-[#FFFFFF] dark:bg-[#16181D] p-2 min-w-0">
                    <p className="text-[9px] uppercase tracking-[0.08em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5 font-mono">
                      Estado
                    </p>
                    <p className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate font-mono">
                      {statusInfo.label}
                    </p>
                  </div>
                  <div className="bg-[#FFFFFF] dark:bg-[#16181D] p-2 min-w-0">
                    <p className="text-[9px] uppercase tracking-[0.08em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5 font-mono">
                      Precio Est.
                    </p>
                    <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate tabular-telemetry">
                      {service.estimated_price
                        ? `$${service.estimated_price.toLocaleString("es-CO")}`
                        : "Por cotizar"}
                    </p>
                  </div>
                  <div className="bg-[#FFFFFF] dark:bg-[#16181D] p-2 min-w-0">
                    <p className="text-[9px] uppercase tracking-[0.08em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5 font-mono">
                      Fecha
                    </p>
                    <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate tabular-telemetry">
                      {service.scheduled_date
                        ? format(new Date(service.scheduled_date), "dd/MM/yyyy", { locale: es })
                        : "Inmediata"}
                    </p>
                  </div>
                  <div className="bg-[#FFFFFF] dark:bg-[#16181D] p-2 min-w-0">
                    <p className="text-[9px] uppercase tracking-[0.08em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5 font-mono">
                      Hora
                    </p>
                    <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate tabular-telemetry">
                      {service.scheduled_date
                        ? format(new Date(service.scheduled_date), "hh:mm a", { locale: es })
                        : "Por definir"}
                    </p>
                  </div>
                </div>
              </div>

              {/* Dispatch Radar Card */}
              {user?.role === "client" && ["pending", "quoted"].includes(service.status) && (
                <DispatchRadarCard service={service} />
              )}

              {/* 4. Quotations Card */}
              {showQuotationsCard && (
                <div
                  className={`rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] ${pillar.railClass}`}
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h2 className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] font-display">
                          {service.status === "quoted"
                            ? "¡Tienes cotizaciones disponibles!"
                            : "Esperando cotizaciones"}
                        </h2>
                        <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                          {service.status === "quoted"
                            ? "Revisa las propuestas de los técnicos"
                            : "Los técnicos pronto enviarán propuestas"}
                        </p>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => router.push(`/servicios/${params.id}/cotizaciones`)}
                      className="w-full sm:w-auto shrink-0"
                    >
                      Ver Cotizaciones
                    </Button>
                  </div>
                </div>
              )}

              {/* 5. Client Info or Assigned Technician */}
              {isTechnician && service.client ? (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-3">
                  <span className="block text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                    DATOS DEL CLIENTE
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="w-12 h-12 rounded-none bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center text-lg font-bold text-[#FFFFFF] shrink-0">
                      {(service.client.full_name || "C").charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                        {service.client.full_name || "Cliente"}
                      </p>
                      {service.client.phone && (
                        <a
                          href={`tel:${service.client.phone}`}
                          className="text-xs text-[#0B0B0D] dark:text-[#E2E8F0] hover:underline inline-flex items-center gap-1 mt-0.5 min-h-6 py-0.5 font-mono font-medium tabular-telemetry focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                        >
                          <Phone className="w-3 h-3" aria-hidden="true" />
                          <span>{service.client.phone}</span>
                        </a>
                      )}
                    </div>
                    {service.client.phone && (
                      <Button asChild size="sm" variant="outline">
                        <a
                          href={`https://wa.me/57${service.client.phone.replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          WhatsApp
                        </a>
                      </Button>
                    )}
                    {token && (
                      <Button size="sm" onClick={() => setIsChatOpen(true)}>
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Chat</span>
                      </Button>
                    )}
                  </div>
                </div>
              ) : service.technician ? (
                <div
                  className={`rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] ${pillar.railClass} space-y-3`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                      {service.service_type === "vehicle_recovery"
                        ? "EQUIPO DE REACCIÓN CERTIFICADO"
                        : "ESPECIALISTA CERTIFICADO KROVAL"}
                    </span>
                    {service.technician.user_id && (
                      <Link
                        href={`/tecnicos/perfil/${service.technician.user_id}`}
                        className="text-[11px] font-mono font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] hover:underline inline-flex items-center gap-1 min-h-6 py-0.5 shrink-0 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      >
                        <span>Ver perfil</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </Link>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {service.technician.avatar_url ? (
                      <img
                        src={getAvatarUrl(service.technician.avatar_url)}
                        alt={service.technician.full_name || "Técnico"}
                        width={48}
                        height={48}
                        className="w-12 h-12 rounded-none object-cover border border-[#64748B] shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-none bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center text-lg font-bold text-[#FFFFFF] shrink-0">
                        {(service.technician.full_name || "T").charAt(0)}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate font-display">
                        {service.technician.full_name || "Técnico Certificado"}
                      </p>
                      {service.technician.average_rating && service.technician.average_rating > 0 ? (
                        <Badge variant="amber" className="mt-1 tabular-telemetry">
                          <Star className="w-3 h-3 fill-current" aria-hidden="true" />
                          <span>{Number(service.technician.average_rating).toFixed(1)}</span>
                        </Badge>
                      ) : null}
                      <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] truncate mt-1">
                        {service.technician.email || "Técnico Certificado Oficial"}
                      </p>
                    </div>

                    {token && (
                      <Button size="sm" onClick={() => setIsChatOpen(true)} className="shrink-0">
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Chat</span>
                      </Button>
                    )}
                  </div>
                </div>
              ) : null}

              {/* 6. Service Description & Details */}
              <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-2">
                <span className="block text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                  DETALLES DEL SERVICIO
                </span>
                <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                  {service.description || "Sin descripción proporcionada por el usuario."}
                </p>
                {service.service_metadata?.supplies_provider && (
                  <div className="mt-2 pt-2 border-t border-[#64748B] space-y-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      {service.service_metadata.supplies_provider === "client" ? (
                        <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : service.service_metadata?.service_category === "installations" ? (
                        <Package className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {service.service_metadata?.service_category === "installations"
                          ? service.service_metadata.supplies_provider === "client"
                            ? "El cliente suministra el dispositivo (Solo mano de obra e instalación)"
                            : "El técnico suministra y cotiza el equipo homologado"
                          : service.service_metadata.supplies_provider === "client"
                            ? "El cliente suministra el repuesto / insumo (Solo mano de obra)"
                            : "El técnico suministra y cotiza el repuesto / insumo"}
                      </span>
                    </span>
                    {service.service_metadata.supplies_notes && (
                      <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                        <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {service.service_metadata?.service_category === "installations"
                            ? "Referencia dispositivo:"
                            : "Referencia insumo:"}
                        </strong>{" "}
                        {service.service_metadata.supplies_notes}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Pre-service Inspection Card */}
              {inspectionPending && (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
                      <Shield className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                        Inspección Inicial del Vehículo
                      </h2>
                      <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                        El técnico documentó el estado actual de tu auto antes de intervenirlo. Revisa el acta y confirma para iniciar.
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => setConfirmModalMode("inspection")}
                    className="w-full whitespace-normal text-center h-auto min-h-10 py-2"
                  >
                    <ClipboardCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Revisar y Confirmar Inspección</span>
                  </Button>
                </div>
              )}

              {/* 7. Confirmation of Service Completion */}
              {service.status === "completed" && user?.role === "client" && (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
                      <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex-1">
                      <h2 className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                        Servicio Terminado por el Técnico
                      </h2>
                      <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                        El técnico concluyó el trabajo. Confirma tu conformidad y califica la atención para cerrar el servicio.
                      </p>
                    </div>
                  </div>
                  <Button
                    onClick={() => setConfirmModalMode("completion")}
                    className="w-full whitespace-normal text-center h-auto min-h-10 py-2"
                  >
                    <Star className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Confirmar Conformidad y Calificar</span>
                  </Button>
                </div>
              )}

              {/* 8. Rating Prompt */}
              {["completed", "confirmed"].includes(service.status) &&
                user?.role === "client" &&
                !hasRated && (
                  <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-3">
                    <div className="space-y-1.5">
                      <Badge variant="amber">EVALUACIÓN TÉCNICA</Badge>
                      <h2 className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                        Califica tu Servicio
                      </h2>
                      <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                        Tu calificación respalda la calidad de nuestros técnicos certificados.
                      </p>
                    </div>
                    <Button onClick={() => setShowRatingModal(true)} className="w-full">
                      <Star className="w-4 h-4" aria-hidden="true" />
                      <span>Calificar Técnico</span>
                    </Button>
                  </div>
                )}

              {hasRated && (
                <div className="rounded-none p-3 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                  <p className="text-xs text-[#0B0B0D] dark:text-[#E2E8F0] font-bold">
                    Gracias por tu calificación
                  </p>
                </div>
              )}

              {/* Facturación Electrónica DIAN */}
              {(service.pdf_url || service.invoice_number) && (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h2 className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            Factura Electrónica
                          </h2>
                          <Badge variant="amber">DIAN</Badge>
                        </div>
                        <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry">
                          {service.invoice_number
                            ? `N° ${service.invoice_number}`
                            : "Documento Oficial DIAN"}
                        </p>
                      </div>
                    </div>
                    {service.dian_status && (
                      <Badge variant="secondary" className="shrink-0">
                        {service.dian_status === "accepted"
                          ? "Aprobada DIAN"
                          : service.dian_status}
                      </Badge>
                    )}
                  </div>

                  {service.cufe && (
                    <div className="p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[10px] space-y-0.5">
                      <span className="font-mono uppercase font-bold text-[#334155] dark:text-[#CBD5E1]">
                        CUFE (Código Único):
                      </span>
                      <p className="font-mono text-[#0B0B0D] dark:text-[#E2E8F0] break-all select-all leading-tight tabular-telemetry">
                        {service.cufe}
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {service.pdf_url && (
                      <Button
                        asChild
                        size="sm"
                        className="w-full whitespace-normal text-center h-auto min-h-8 py-1.5"
                      >
                        <a
                          href={service.pdf_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Descargar PDF</span>
                        </a>
                      </Button>
                    )}
                    {service.qr_url && (
                      <Button
                        asChild
                        size="sm"
                        variant="outline"
                        className="w-full whitespace-normal text-center h-auto min-h-8 py-1.5"
                      >
                        <a
                          href={service.qr_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Validar DIAN</span>
                        </a>
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Garantía de Servicio (30 Días) */}
              {["completed", "confirmed"].includes(service.status) && (
                <div
                  className={`rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-2.5 ${
                    service.warranty_status === "active"
                      ? "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                      : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldCheck
                        className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <h2 className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                          Garantía KROVAL (30 Días)
                        </h2>
                        <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1]">
                          Cobertura completa en mano de obra e instalación
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={service.warranty_status === "active" ? "default" : "secondary"}
                      className="tabular-telemetry shrink-0"
                    >
                      {service.warranty_status === "active"
                        ? `Activa (${service.warranty_days_left ?? 30} días)`
                        : "Garantía Vencida"}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                    {service.warranty_status === "active"
                      ? `Tu servicio cuenta con garantía técnica oficial hasta el ${
                          service.warranty_expires_at
                            ? format(new Date(service.warranty_expires_at), "dd 'de' MMMM, yyyy", {
                                locale: es,
                              })
                            : "30 días después de finalizado"
                        }. Si notas cualquier desajuste, contáctanos y un técnico certificado lo solucionará sin costo adicional.`
                      : "El periodo de garantía de 30 días posteriores al servicio ha finalizado."}
                  </p>
                </div>
              )}

              {/* 9. Cancel Service */}
              {user?.role === "client" && ["pending", "quoted"].includes(service.status) && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="destructive" className="w-full" disabled={isCancelling}>
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      <span>{isCancelling ? "Cancelando..." : "Cancelar servicio"}</span>
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent className="rounded-none">
                    <AlertDialogHeader>
                      <AlertDialogTitle>¿Cancelar este servicio?</AlertDialogTitle>
                      <AlertDialogDescription>
                        Esta acción no se puede deshacer. El servicio pasará a estado cancelado
                        y los técnicos ya no podrán cotizarlo ni aceptarlo.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel className="rounded-none">No, mantener</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={handleCancel}
                        variant="ghost"
                        className="rounded-none shadow-none bg-[#D91E36] hover:bg-[#D91E36] dark:hover:bg-[#D91E36] text-[#FFFFFF] dark:text-[#FFFFFF] hover:text-[#FFFFFF] dark:hover:text-[#FFFFFF] hover:underline border-[1.5px] border-[#0B0B0D] dark:border-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      >
                        Sí, cancelar servicio
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}

              {/* 10. Support Button (WhatsApp) */}
              <a
                href={`https://wa.me/573052156601?text=${encodeURIComponent(
                  `Hola, necesito ayuda con mi servicio #${params.id}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-none p-3 bg-[#FFFFFF] hover:bg-[#E8ECF4] dark:bg-[#16181D] dark:hover:bg-[#232429] border border-[#64748B] transition-colors motion-reduce:transition-none group focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                      ¿Necesitas asistencia?
                    </p>
                    <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] truncate">
                      Contacta soporte 24/7 por WhatsApp
                    </p>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-[#334155] dark:text-[#CBD5E1] transition-transform motion-reduce:transition-none group-hover:translate-x-0.5 motion-reduce:group-hover:translate-x-0"
                    aria-hidden="true"
                  />
                </div>
              </a>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* 4. Chat Sheet / Drawer */}
      {service.technician && token && (
        <Sheet open={isChatOpen} onOpenChange={setIsChatOpen}>
          <SheetContent className="w-full sm:!max-w-md p-0 gap-0 flex flex-col z-50 rounded-none">
            <SheetHeader className="shrink-0 p-4 pr-14 border-b border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D]">
              <SheetTitle className="flex items-center gap-2 text-sm font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                <MessageSquare className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                <span>Chat del Servicio #{service.id?.slice(0, 8)}</span>
              </SheetTitle>
              <SheetDescription className="sr-only">
                Mensajes en tiempo real con el especialista asignado al servicio.
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-hidden">
              <ServiceChat serviceId={service.id} />
            </div>
          </SheetContent>
        </Sheet>
      )}

      {/* 5. Modals */}
      <RatingModal
        serviceId={params.id as string}
        technicianName={service.technician?.full_name}
        isOpen={showRatingModal}
        onClose={() => setShowRatingModal(false)}
        onSuccess={() => setHasRated(true)}
      />

      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        service_id={service.id}
        amount={service?.estimated_price || 0}
        onConfirm={handleConfirm}
      />

      {confirmModalMode && (
        <ServiceConfirmationModal
          isOpen={!!confirmModalMode}
          mode={confirmModalMode}
          onClose={() => setConfirmModalMode(null)}
          service={service}
          token={token || ""}
          onSuccess={(updated) => {
            if (updated) {
              setService(updated)
              setHasRated(true)
            } else if (confirmModalMode === "inspection") {
              setService((prev) => {
                if (!prev) return prev
                const meta = { ...(prev.service_metadata || {}) }
                if (meta.vehicle_inspection) {
                  meta.vehicle_inspection.client_confirmed = true
                  meta.vehicle_inspection.client_confirmed_at = new Date().toISOString()
                }
                return { ...prev, service_metadata: meta }
              })
            }
          }}
        />
      )}
    </div>
  )
}

export default function ServiceDetailPage() {
  return (
    <ProtectedRoute>
      <main className="fixed inset-x-0 top-14 lg:top-16 bottom-0 w-full h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-4rem)] overflow-hidden bg-[#D8DEE9] dark:bg-[#0B0B0D]">
        <ServiceDetailContent />
      </main>
    </ProtectedRoute>
  )
}
