"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  Loader2,
  MapPin,
  Calendar,
  CheckCircle,
  Briefcase,
  FileText,
  Star,
  Wrench,
  ArrowLeft,
  User,
  Clock,
  Car,
  Filter,
  Shield,
  Radio,
  ChevronRight,
  Navigation,
  Lock,
  Camera,
  Eye,
  MessageSquare,
  Truck,
  Package,
} from "lucide-react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import Link from "next/link"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import { Progress } from "@/components/ui/progress"
import { useToast } from "@/components/ui/use-toast"
import { getImageUrl } from "@/lib/utils"
import { getClientObservations } from "@/lib/service-utils"
import {
  getAvailableServices,
  getUserServices,
  acceptService,
  getMyDispatchOffers,
  acceptDispatchOffer,
  rejectDispatchOffer,
  getDemandHotspots,
  getCourseOnboardingStatus,
  CourseOnboardingStatus,
  DispatchOffer,
  DemandHotspot,
} from "@/lib/api"
import { DispatchOffersBanner } from "@/components/technician/dispatch-offers-banner"
import { DemandHotspotsWidget } from "@/components/technician/demand-hotspots-widget"
import { useAuth } from "@/lib/auth-context"
import { BasicCoursesModal } from "@/components/technician/BasicCoursesModal"

export interface DashboardService {
  id: string
  title?: string
  service_type?: string
  status?: string
  estimated_price?: number | null
  scheduled_date?: string | null
  scheduled_time?: string | null
  service_address?: string | null
  service_city?: string | null
  vehicle_model?: string | null
  vehicle_plate?: string | null
  vehicle_photo_url?: string | null
  description?: string | null
  service_description?: string | null
  client_notes?: string | null
  client_name?: string | null
  client?: {
    full_name?: string | null
  } | null
  warranty_status?: string | null
  warranty_days_left?: number | null
  service_metadata?: {
    service_category?: string
    supplies_provider?: string
    supplies_notes?: string
    [key: string]: unknown
  } | null
}

type StatusBadgeVariant = "default" | "amber" | "secondary" | "destructive" | "outline"

const statusBadgeMap: Record<string, { label: string; variant: StatusBadgeVariant }> = {
  pending: { label: "PENDIENTE", variant: "amber" },
  available: { label: "DISPONIBLE", variant: "amber" },
  quoted: { label: "COTIZADO", variant: "default" },
  assigned: { label: "ASIGNADO", variant: "default" },
  en_route: { label: "EN CAMINO", variant: "default" },
  arrived: { label: "EN SITIO", variant: "amber" },
  in_progress: { label: "EN CURSO", variant: "default" },
  completed: { label: "COMPLETADO", variant: "secondary" },
  confirmed: { label: "COMPLETADO", variant: "secondary" },
  cancelled: { label: "CANCELADO", variant: "destructive" },
}

interface PillarTheme {
  pillar: "reaction" | "mechanics" | "installations"
  label: string
  railClass: string
  badgeVariant: StatusBadgeVariant
  acceptLabel: string
}

function getPillarTheme(service: DashboardService): PillarTheme {
  const type = (service.service_type || "").toLowerCase()
  const category = (service.service_metadata?.service_category || "").toLowerCase()
  const title = (service.title || "").toLowerCase()

  const isReaction =
    type.includes("reaction") ||
    type.includes("reaccion") ||
    category.includes("reaction") ||
    title.includes("reacción") ||
    title.includes("reaccion") ||
    title.includes("escolta")

  const isMechanics =
    [
      "oil_change",
      "tire_change",
      "battery_service",
      "brake_service",
      "chain_kit_service",
      "spark_bulbs_wipers",
    ].includes(type) ||
    category.includes("mechanic") ||
    category === "quick_mechanics" ||
    title.includes("mecánica") ||
    title.includes("mecanica") ||
    title.includes("batería") ||
    title.includes("bateria") ||
    title.includes("obd2")

  if (isReaction) {
    return {
      pillar: "reaction",
      label: "REACCIÓN 24/7",
      railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      badgeVariant: "destructive",
      acceptLabel: "Despachar Reacción",
    }
  }

  if (isMechanics) {
    return {
      pillar: "mechanics",
      label: "MECÁNICA EXP.",
      railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      badgeVariant: "amber",
      acceptLabel: "Tomar Servicio",
    }
  }

  return {
    pillar: "installations",
    label: "INSTALACIONES",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
    badgeVariant: "default",
    acceptLabel: "Aceptar Servicio",
  }
}

function SuppliesNotice({
  pillar,
  provider,
  notes,
  compact = false,
}: {
  pillar: PillarTheme["pillar"]
  provider: string
  notes?: string
  compact?: boolean
}) {
  const isClient = provider === "client"
  const IconComponent = isClient ? Wrench : pillar === "mechanics" ? Truck : Package
  const text =
    pillar === "mechanics"
      ? isClient
        ? "Cliente aporta el repuesto"
        : "Técnico suministra repuesto"
      : isClient
        ? "Cliente aporta el dispositivo"
        : "Técnico suministra dispositivo"

  return (
    <div
      className={`${compact ? "p-2 text-[11px]" : "p-3 text-xs"} rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-0.5 text-[#0B0B0D] dark:text-[#E2E8F0]`}
    >
      <p className="font-mono font-bold flex items-center gap-1.5">
        <IconComponent className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{text}</span>
      </p>
      {notes && (
        <p
          className={`${compact ? "text-[10px] truncate" : "text-[11px]"} font-mono text-[#334155] dark:text-[#CBD5E1]`}
        >
          Ref: {notes}
        </p>
      )}
    </div>
  )
}

type MyServicesFilter = "all" | "active" | "completed" | "warranty_active" | "warranty_expired"
type CategoryFilter = "all" | "installations" | "reaction" | "mechanics"

export function TechnicianDashboard() {
  const { user } = useAuth()
  const { toast } = useToast()
  const router = useRouter()
  const searchParams = useSearchParams()
  const shouldReduceMotion = useReducedMotion()

  const [availableServices, setAvailableServices] = useState<DashboardService[]>([])
  const [myServices, setMyServices] = useState<DashboardService[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)
  const [myServicesFilter, setMyServicesFilter] = useState<MyServicesFilter>("all")
  const [availableCategory, setAvailableCategory] = useState<CategoryFilter>("all")
  const [showBasicCoursesModal, setShowBasicCoursesModal] = useState(false)
  const [coursesModalMode, setCoursesModalMode] = useState<"intro" | "gate">("intro")
  const [courseStatus, setCourseStatus] = useState<CourseOnboardingStatus | null>(null)

  const [dispatchOffers, setDispatchOffers] = useState<DispatchOffer[]>([])
  const [demandHotspots, setDemandHotspots] = useState<DemandHotspot[]>([])
  const [isDispatchProcessing, setIsDispatchProcessing] = useState(false)
  const [detailService, setDetailService] = useState<DashboardService | null>(null)
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null)

  const fetchCourseOnboarding = useCallback(async () => {
    try {
      const status = await getCourseOnboardingStatus()
      setCourseStatus(status)
    } catch {
      // No bloquear la carga si falla esta consulta auxiliar
    }
  }, [])

  const fetchDispatchData = useCallback(async () => {
    try {
      const [offersRes, hotspotsRes] = await Promise.all([
        getMyDispatchOffers().catch(() => ({ offers: [], total: 0 })),
        getDemandHotspots().catch(() => ({ hotspots: [], total: 0 })),
      ])
      setDispatchOffers(offersRes.offers || [])
      setDemandHotspots(hotspotsRes.hotspots || [])
    } catch (err) {
      console.error("Error fetching dispatch data:", err)
    }
  }, [])

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true)
      const [available, mine] = await Promise.all([getAvailableServices(), getUserServices()])
      const availableData = available.items || available.services || available || []
      const myData = mine.items || mine.services || mine || []

      setAvailableServices(Array.isArray(availableData) ? availableData : [])
      setMyServices(Array.isArray(myData) ? myData : [])
    } catch (error) {
      console.error("Error fetching services:", error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const requireCourseCompleted = (): boolean => {
    if (user?.role === "reaction_team") return true
    if (courseStatus && !courseStatus.can_operate) {
      setCoursesModalMode("gate")
      setShowBasicCoursesModal(true)
      return false
    }
    return true
  }

  const handleAcceptOffer = async (offerId: string) => {
    if (!requireCourseCompleted()) return
    try {
      setIsDispatchProcessing(true)
      const res = await acceptDispatchOffer(offerId)
      toast({
        title: "¡Misión Técnica Aceptada!",
        description: "Despacho confirmado. Redirigiendo a consola de misión...",
      })
      await fetchData()
      await fetchDispatchData()
      setTimeout(() => {
        router.push(`/tecnicos/servicio/${res.service_id}`)
      }, 800)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : ""
      if (message.includes("COURSE_REQUIRED")) {
        setCoursesModalMode("gate")
        setShowBasicCoursesModal(true)
        return
      }
      const isCreditError =
        /cr[eé]ditos insuficientes|saldo insuficiente|cupo individual insuficiente/i.test(message)
      toast({
        title: isCreditError ? "Créditos insuficientes" : "Error al aceptar oferta",
        description:
          message || "La oferta pudo haber expirado o fue asignada a otro especialista.",
        variant: "destructive",
      })
      await fetchDispatchData()
    } finally {
      setIsDispatchProcessing(false)
    }
  }

  const handleRejectOffer = async (offerId: string) => {
    try {
      setIsDispatchProcessing(true)
      await rejectDispatchOffer(offerId)
      setDispatchOffers((prev) => prev.filter((o) => o.id !== offerId))
      toast({
        title: "Oferta declinada",
        description: "El sistema reasignará la misión al siguiente especialista.",
      })
    } catch (err: unknown) {
      console.error("Error rejecting offer:", err)
    } finally {
      setIsDispatchProcessing(false)
    }
  }

  useEffect(() => {
    if (!user?.id) return
    const isNewParam = searchParams.get("isNewTech") === "1"
    const seenStorage = localStorage.getItem(`tec360_basic_courses_seen_${user.id}`)
    if (isNewParam || !seenStorage) {
      setShowBasicCoursesModal(true)
    }
  }, [user?.id, searchParams])

  const handleDismissIntroModal = () => {
    setShowBasicCoursesModal(false)
    if (user?.id) {
      localStorage.setItem(`tec360_basic_courses_seen_${user.id}`, "true")
    }
  }

  useEffect(() => {
    fetchData()
    fetchDispatchData()
    fetchCourseOnboarding()

    const dispatchInterval = setInterval(() => {
      fetchDispatchData()
    }, 7000)

    return () => clearInterval(dispatchInterval)
  }, [fetchData, fetchDispatchData, fetchCourseOnboarding])

  const handleQuote = (serviceId: string) => {
    if (!requireCourseCompleted()) return
    router.push(`/tecnicos/cotizar/${serviceId}`)
  }

  const handleAccept = async (serviceId: string) => {
    if (!requireCourseCompleted()) return
    try {
      setProcessingId(serviceId)
      await acceptService(serviceId)
      await fetchData()

      toast({
        title: "¡Servicio Aceptado!",
        description: "Redirigiendo a la consola de misión en tiempo real...",
        variant: "default",
      })

      setTimeout(() => {
        router.push(`/tecnicos/servicio/${serviceId}`)
      }, 1000)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : ""
      if (message.includes("COURSE_REQUIRED")) {
        setCoursesModalMode("gate")
        setShowBasicCoursesModal(true)
        return
      }
      const isCreditError =
        /cr[eé]ditos insuficientes|saldo insuficiente|cupo individual insuficiente/i.test(message)
      toast({
        title: isCreditError ? "Créditos insuficientes" : "Error",
        description: message || "No se pudo aceptar el servicio",
        variant: "destructive",
      })
    } finally {
      setProcessingId(null)
    }
  }

  const calculateProfileProgress = () => {
    if (!user) return 0
    let score = 0
    if (user.full_name) score += 20
    if (user.email) score += 20
    if (user.phone) score += 20
    if (user.avatar_url) score += 40
    return score
  }

  const profileProgress = calculateProfileProgress()

  const activeServices = myServices.filter((s) =>
    ["assigned", "en_route", "arrived", "in_progress"].includes(s.status || "")
  )
  const activeMission = activeServices[0] || null
  const activeCount = activeServices.length
  const completedCount = myServices.filter((s) =>
    ["completed", "confirmed"].includes(s.status || "")
  ).length

  const QUICK_MECHANICS_TYPES = [
    "oil_change",
    "tire_change",
    "battery_service",
    "brake_service",
    "chain_kit_service",
    "spark_bulbs_wipers",
  ]

  const filteredAvailableServices = availableServices.filter((s) => {
    const type = (s.service_type || "").toLowerCase()
    const cat = (s.service_metadata?.service_category || "").toLowerCase()
    const title = (s.title || "").toLowerCase()

    const isReaction =
      type.includes("reaction") ||
      type.includes("reaccion") ||
      cat.includes("reaction") ||
      title.includes("reacción") ||
      title.includes("reaccion") ||
      title.includes("escolta")
    const isMechanics =
      QUICK_MECHANICS_TYPES.includes(type) ||
      cat.includes("mechanic") ||
      cat === "quick_mechanics" ||
      title.includes("mecánica") ||
      title.includes("batería") ||
      title.includes("obd2")

    if (availableCategory === "reaction") return isReaction
    if (availableCategory === "mechanics") return isMechanics
    if (availableCategory === "installations") return !isReaction && !isMechanics
    return true
  })

  const filteredMyServices = myServices.filter((service) => {
    if (myServicesFilter === "active") {
      return ["assigned", "en_route", "arrived", "in_progress"].includes(service.status || "")
    }
    if (myServicesFilter === "completed") {
      return ["completed", "confirmed"].includes(service.status || "")
    }
    if (myServicesFilter === "warranty_active") {
      return service.warranty_status === "active"
    }
    if (myServicesFilter === "warranty_expired") {
      return service.warranty_status === "expired"
    }
    return true
  })

  const myFilterButtons: { key: MyServicesFilter; label: string }[] = [
    { key: "all", label: "Todos" },
    { key: "active", label: "Activos" },
    { key: "completed", label: "Completados" },
    { key: "warranty_active", label: "Garantía (30d)" },
    { key: "warranty_expired", label: "Garantía Vencida" },
  ]

  const categoryFilterButtons: { key: CategoryFilter; label: string }[] = [
    { key: "all", label: `Todos (${availableServices.length})` },
    { key: "installations", label: "Instalaciones" },
    { key: "reaction", label: "Reacción 24/7" },
    { key: "mechanics", label: "Mecánica Express" },
  ]

  if (isLoading && availableServices.length === 0 && myServices.length === 0) {
    return (
      <div className="space-y-6 max-w-7xl mx-auto w-full" role="status" aria-label="Cargando consola de especialistas">
        <h1 className="sr-only">Consola de Especialistas</h1>
        <div className="flex justify-between items-center mb-6">
          <div className="space-y-2">
            <Skeleton className="h-8 w-64 rounded-none" />
            <Skeleton className="h-4 w-40 rounded-none" />
          </div>
          <Skeleton className="h-9 w-36 rounded-none" />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-24 w-full rounded-none" />
          ))}
        </div>
        <div className="mt-8 space-y-4">
          <Skeleton className="h-10 w-full max-w-sm rounded-none" />
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-80 w-full rounded-none" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto w-full">
      {/* Header: Consola de Especialistas KROVAL */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : undefined}
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-[#64748B]"
      >
        <div>
          <Link
            href="/"
            className="inline-flex items-center text-xs font-mono text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] hover:underline transition-colors motion-reduce:transition-none mb-2 gap-1.5 min-h-6 py-0.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Volver al Inicio</span>
          </Link>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#334155] dark:text-[#CBD5E1]">
            KROVAL // CONSOLA DE ESPECIALISTAS
          </p>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
              Consola de Especialistas
            </h1>
            <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-[10px] font-mono font-bold tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              <StatusLed tone="violet" polarity="light" className="h-3.5 w-[4px] dark:border-[#E2E8F0]" />
              <span>EN SERVICIO</span>
            </span>
          </div>
          <p className="text-xs sm:text-sm font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
            Centro de asignación operativa y control de servicios en tiempo real
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <Button asChild variant="outline" size="sm" className="rounded-none font-mono text-xs">
            <Link href="/tecnicos/mis-cotizaciones">
              <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Mis Cotizaciones</span>
            </Link>
          </Button>
        </div>
      </motion.div>

      {/* Ofertas de despacho prioritario */}
      <DispatchOffersBanner
        offers={dispatchOffers}
        onAccept={handleAcceptOffer}
        onReject={handleRejectOffer}
        isProcessing={isDispatchProcessing}
      />

      {/* Zonas de alta demanda */}
      <DemandHotspotsWidget hotspots={demandHotspots} />

      {/* Banner de Perfil Técnico Certificado */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { delay: 0.05 }}
      >
        <Link
          href="/configuracion"
          className="block rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] p-4 hover:bg-[#E8ECF4] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            <div className="space-y-1 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Shield className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  Perfil Técnico Certificado Verificado ({profileProgress || 100}%)
                </h2>
                <Badge variant="secondary">CERTIFICACIÓN ACTIVA</Badge>
              </div>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                Documentación DIAN, antecedentes y matrícula técnica vigentes ante KROVAL.
              </p>
            </div>
            <div className="w-full sm:w-48 flex items-center gap-3 shrink-0">
              <Progress
                value={profileProgress || 100}
                aria-label="Progreso del perfil técnico certificado"
                className="flex-1"
              />
              <span className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                {profileProgress || 100}%
              </span>
            </div>
          </div>
        </Link>
      </motion.div>

      {/* 4-Column Operational HUD */}
      <motion.div
        initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={shouldReduceMotion ? { duration: 0 } : { delay: 0.1 }}
        className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4"
      >
        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
              Solicitudes en Radar
            </span>
            <Radio className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {availableServices.length}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Disponibles para aceptar
          </p>
        </div>

        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
              Misiones en Curso
            </span>
            <Wrench className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {activeCount}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Operaciones activas
          </p>
        </div>

        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
              Historial Cerrado
            </span>
            <CheckCircle className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {completedCount}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Servicios concluidos
          </p>
        </div>

        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
              Calificación Clientes
            </span>
            <Star className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry flex items-center gap-1.5">
            <Star className="h-5 w-5 fill-[#E9A100] text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
            <span>4.96</span>
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Especialista Certificado KROVAL
          </p>
        </div>
      </motion.div>

      {/* Tabs: Radar vs Mis Trabajos */}
      <Tabs defaultValue="available" className="space-y-4 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#64748B] pb-3">
          <TabsList className="w-full sm:w-auto grid grid-cols-2 sm:flex rounded-none">
            <TabsTrigger value="available" className="rounded-none justify-center tabular-telemetry">
              <Radio className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                <span className="hidden sm:inline">Solicitudes en </span>Radar ({availableServices.length})
              </span>
            </TabsTrigger>
            <TabsTrigger value="mine" className="rounded-none justify-center tabular-telemetry">
              <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Mis Trabajos <span className="hidden sm:inline">Asignados </span>({myServices.length})
              </span>
            </TabsTrigger>
          </TabsList>

          {/* Sub-filters for Available Services */}
          <div
            role="group"
            aria-label="Filtrar solicitudes disponibles por pilar"
            className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto font-mono"
          >
            {categoryFilterButtons.map((btn) => {
              const isSelected = availableCategory === btn.key
              return (
                <button
                  key={btn.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setAvailableCategory(btn.key)}
                  className={`min-h-8 px-3 py-1.5 rounded-none border text-xs font-semibold transition-colors motion-reduce:transition-none cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                    isSelected
                      ? "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[#E2E8F0]"
                      : "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] border-[#64748B]"
                  }`}
                >
                  {isSelected && <StatusLed tone="violet" />}
                  {btn.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Tab Content: Available Services */}
        <TabsContent value="available" className="space-y-4 pt-2">
          {filteredAvailableServices.length === 0 ? (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={shouldReduceMotion ? { duration: 0 } : undefined}
            >
              <div className="p-12 text-center rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
                <div className="h-14 w-14 mx-auto mb-4 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <Radio className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mb-1">
                  Radar en Búsqueda Activa
                </h2>
                <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] max-w-md mx-auto">
                  No hay solicitudes pendientes en este pilar en tu zona. Mantén abierta la consola
                  para recibir alertas de despacho en vivo.
                </p>
              </div>
            </motion.div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence>
                {filteredAvailableServices.map((service, i) => (
                  <motion.div
                    key={service.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={shouldReduceMotion ? { duration: 0 } : { delay: i * 0.04 }}
                  >
                    <ServiceCard
                      service={service}
                      onAction={() => handleAccept(service.id)}
                      onQuote={() => handleQuote(service.id)}
                      onViewDetail={() => setDetailService(service)}
                      onPreviewPhoto={(url: string) => setZoomPhotoUrl(url)}
                      isProcessing={processingId === service.id}
                      variant="available"
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>

        {/* Tab Content: My Services */}
        <TabsContent value="mine" className="space-y-4 pt-2">
          <div
            role="group"
            aria-label="Filtrar mis trabajos asignados"
            className="flex flex-wrap items-center gap-1.5 pb-2 font-mono"
          >
            <Filter className="h-3.5 w-3.5 text-[#334155] dark:text-[#CBD5E1] shrink-0 mr-1" aria-hidden="true" />
            {myFilterButtons.map((btn) => {
              const isSelected = myServicesFilter === btn.key
              return (
                <button
                  key={btn.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setMyServicesFilter(btn.key)}
                  className={`min-h-8 px-3 py-1.5 rounded-none border text-xs font-semibold transition-colors motion-reduce:transition-none cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                    isSelected
                      ? "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[#E2E8F0]"
                      : "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] border-[#64748B]"
                  }`}
                >
                  {isSelected && <StatusLed tone="violet" />}
                  {btn.label}
                </button>
              )
            })}
          </div>

          {filteredMyServices.length === 0 ? (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={shouldReduceMotion ? { duration: 0 } : undefined}
            >
              <div className="p-12 text-center rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
                <div className="h-14 w-14 mx-auto mb-4 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <Briefcase className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mb-1">
                  {myServicesFilter !== "all"
                    ? "Sin resultados para este filtro"
                    : "Agenda sin misiones asignadas"}
                </h2>
                <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] max-w-md mx-auto">
                  {myServicesFilter !== "all"
                    ? "No hay misiones registradas bajo el filtro seleccionado."
                    : 'Revisa la pestaña "Solicitudes en Radar" para tomar un nuevo servicio y comenzar a operar.'}
                </p>
              </div>
            </motion.div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence>
                {filteredMyServices.map((service, i) => (
                  <motion.div
                    key={service.id}
                    initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={shouldReduceMotion ? { duration: 0 } : { delay: i * 0.04 }}
                  >
                    <ServiceCard
                      service={service}
                      onAction={() => router.push(`/tecnicos/servicio/${service.id}`)}
                      variant="mine"
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Active Mission Banner (Bottom Persistent Bar) */}
      {activeMission && (
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : undefined}
          className="p-4 sm:p-5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <StatusLed tone="violet" polarity="light" className="h-3.5 w-[4px] dark:border-[#E2E8F0]" />
                <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                  MISIÓN ASIGNADA EN CURSO · {activeMission.title?.toUpperCase()}
                </span>
              </div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex flex-wrap items-center gap-2">
                <Car className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{activeMission.vehicle_model || "Vehículo"}</span>
                {activeMission.vehicle_plate && (
                  <span className="font-mono">[{activeMission.vehicle_plate.toUpperCase()}]</span>
                )}
                <span className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] font-normal">
                  ·{" "}
                  {activeMission.client?.full_name ||
                    activeMission.client_name ||
                    "Cliente Particular"}
                </span>
              </h2>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {activeMission.service_address || "Ubicación en radar"}
                </span>
              </p>
            </div>

            <Button asChild className="shrink-0 font-mono text-xs font-bold">
              <Link href={`/tecnicos/servicio/${activeMission.id}`}>
                <Navigation className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Abrir Consola de Misión en Vivo →</span>
              </Link>
            </Button>
          </div>
        </motion.div>
      )}

      <BasicCoursesModal
        isOpen={showBasicCoursesModal}
        onClose={() => setShowBasicCoursesModal(false)}
        onDismissForever={handleDismissIntroModal}
        mode={coursesModalMode}
        pendingCourseSlug={courseStatus?.pending_courses?.[0]?.slug}
        pendingCourseTitle={courseStatus?.pending_courses?.[0]?.title}
      />

      {/* Modal Detalle Completo de Servicio antes de Aceptar / Cotizar */}
      <Dialog
        open={Boolean(detailService)}
        onOpenChange={(open) => {
          if (!open) setDetailService(null)
        }}
      >
        <DialogContent className="sm:max-w-xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          {detailService &&
            (() => {
              const detailTheme = getPillarTheme(detailService)
              const detailObs = getClientObservations(detailService)
              const detailPhoto = detailService.vehicle_photo_url
                ? getImageUrl(detailService.vehicle_photo_url)
                : ""
              const detailDate = detailService.scheduled_date
                ? new Date(detailService.scheduled_date)
                : null
              const detailPrice = detailService.estimated_price
                ? new Intl.NumberFormat("es-CO", {
                    style: "currency",
                    currency: "COP",
                    minimumFractionDigits: 0,
                  }).format(detailService.estimated_price)
                : null

              return (
                <>
                  <DialogHeader className="shrink-0 p-5 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left space-y-2">
                    <Badge variant={detailTheme.badgeVariant}>{detailTheme.label}</Badge>
                    <DialogTitle className="font-display text-lg font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] leading-snug">
                      {detailService.title || "Detalle del Servicio"}
                    </DialogTitle>
                    <DialogDescription className="sr-only">
                      Información detallada del vehículo, ubicación, observaciones y tarifa del
                      servicio.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
                    {(detailService.vehicle_model || detailService.vehicle_plate || detailPrice) && (
                      <div className="flex flex-wrap items-center gap-2 font-mono">
                        {(detailService.vehicle_model || detailService.vehicle_plate) && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-none text-xs font-bold bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0]">
                            <Car className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>
                              {detailService.vehicle_model
                                ? `${detailService.vehicle_model.toUpperCase()} · `
                                : ""}
                              {detailService.vehicle_plate
                                ? detailService.vehicle_plate.toUpperCase()
                                : "VEHÍCULO REGISTRADO"}
                            </span>
                          </span>
                        )}
                        {detailPrice && (
                          <span className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] px-3 py-1 rounded-none tabular-telemetry">
                            {detailPrice}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Ubicación + Fecha y Hora */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] space-y-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                          <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Lugar del servicio</span>
                        </span>
                        <p className="text-[#0B0B0D] dark:text-[#E2E8F0] font-medium">
                          {detailService.service_address}
                          {detailService.service_city ? `, ${detailService.service_city}` : ""}
                        </p>
                      </div>
                      <div className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] space-y-1">
                        <span className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                          <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Fecha y hora</span>
                        </span>
                        <p className="text-[#0B0B0D] dark:text-[#E2E8F0] font-medium capitalize tabular-telemetry">
                          {detailDate
                            ? format(detailDate, "EEEE d 'de' MMMM · h:mm a", { locale: es })
                            : detailService.scheduled_time || "Coordinación inmediata"}
                        </p>
                      </div>
                    </div>

                    {/* Observaciones */}
                    <div className="p-4 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-1.5">
                      <span className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                        <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Observaciones y falla reportada por el cliente</span>
                      </span>
                      <p className="text-sm text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed font-medium whitespace-pre-wrap">
                        {detailObs.primary || "El cliente no registró observaciones adicionales."}
                      </p>
                      {detailObs.notes && (
                        <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] pt-1.5 border-t border-[#64748B]">
                          Nota adicional: {detailObs.notes}
                        </p>
                      )}
                    </div>

                    {detailService.service_metadata?.supplies_provider && (
                      <SuppliesNotice
                        pillar={detailTheme.pillar}
                        provider={detailService.service_metadata.supplies_provider}
                        notes={detailService.service_metadata.supplies_notes}
                      />
                    )}

                    {/* Foto enviada por el cliente */}
                    {detailPhoto && (
                      <div className="space-y-1.5">
                        <span className="flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1]">
                          <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Foto subida por el cliente (toca para ampliar)</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setZoomPhotoUrl(detailPhoto)}
                          className="group w-full h-56 rounded-none overflow-hidden border border-[#64748B] bg-[#0B0B0D] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                          aria-label="Ampliar fotografía enviada por el cliente"
                        >
                          <img
                            src={detailPhoto}
                            alt="Foto enviada por el cliente"
                            width={640}
                            height={224}
                            className="w-full h-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-[1.02] motion-reduce:group-hover:scale-100"
                          />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="shrink-0 p-5 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col sm:flex-row gap-2.5">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        const sid = detailService.id
                        setDetailService(null)
                        handleQuote(sid)
                      }}
                      disabled={processingId === detailService.id}
                      className="sm:w-36 rounded-none font-mono text-xs"
                    >
                      Cotizar
                    </Button>
                    <Button
                      type="button"
                      onClick={() => {
                        const sid = detailService.id
                        setDetailService(null)
                        handleAccept(sid)
                      }}
                      disabled={processingId === detailService.id}
                      className="flex-1 text-xs"
                    >
                      <CheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{detailTheme.acceptLabel}</span>
                    </Button>
                  </div>
                </>
              )
            })()}
        </DialogContent>
      </Dialog>

      {/* Lightbox de Foto Ampliada */}
      <Dialog
        open={Boolean(zoomPhotoUrl)}
        onOpenChange={(open) => {
          if (!open) setZoomPhotoUrl(null)
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="shrink-0 p-4 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left">
            <DialogTitle className="font-display text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
              Foto del vehículo enviada por el cliente
            </DialogTitle>
            <DialogDescription className="sr-only">
              Vista ampliada de la fotografía enviada por el cliente.
            </DialogDescription>
          </DialogHeader>
          {zoomPhotoUrl && (
            <div className="flex-1 overflow-y-auto overscroll-contain bg-[#0B0B0D]">
              <div className="aspect-[4/3] w-full bg-[#0B0B0D] flex items-center justify-center p-2">
                <img
                  src={zoomPhotoUrl}
                  alt="Foto del vehículo enviada por el cliente"
                  width={960}
                  height={720}
                  className="max-h-[70vh] w-auto h-auto max-w-full object-contain"
                />
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

interface ServiceCardProps {
  service: DashboardService
  onAction: () => void
  onQuote?: () => void
  onViewDetail?: () => void
  onPreviewPhoto?: (url: string) => void
  isProcessing?: boolean
  variant: "available" | "mine"
}

function ServiceCard({
  service,
  onAction,
  onQuote,
  onViewDetail,
  onPreviewPhoto,
  isProcessing,
  variant,
}: ServiceCardProps) {
  const pillarTheme = getPillarTheme(service)
  const clientObservations = getClientObservations(service)
  const clientPhotoUrl = service.vehicle_photo_url ? getImageUrl(service.vehicle_photo_url) : ""

  const currentStatus = variant === "available" ? "available" : service.status || "assigned"
  const statusConfig = statusBadgeMap[currentStatus] || {
    label: "EN REVISIÓN",
    variant: "secondary" as StatusBadgeVariant,
  }

  const formattedPrice = service.estimated_price
    ? new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        minimumFractionDigits: 0,
      }).format(service.estimated_price)
    : null

  const dateObj = service.scheduled_date ? new Date(service.scheduled_date) : null
  const formattedDate = dateObj ? format(dateObj, "EEEE, d 'de' MMMM", { locale: es }) : "Hoy coordinado"
  const formattedTime = service.scheduled_time || (dateObj ? format(dateObj, "h:mm a") : null)

  return (
    <Card
      className={`overflow-hidden bg-[#FFFFFF] dark:bg-[#16181D] relative rounded-none border border-[#64748B] ${pillarTheme.railClass} py-0 gap-0`}
    >
      <CardHeader className="pb-3 pt-4 px-5 gap-2">
        <div className="flex justify-between items-start gap-2">
          <Badge variant={pillarTheme.badgeVariant}>{pillarTheme.label}</Badge>
          <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
        </div>

        <CardTitle className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] line-clamp-2 leading-snug pt-0.5">
          {service.title}
        </CardTitle>

        {(service.vehicle_plate || service.vehicle_model) && (
          <div className="pt-0.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-xs font-mono font-bold bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0]">
              <Car className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {service.vehicle_model ? `${service.vehicle_model.toUpperCase()} · ` : ""}
                {service.vehicle_plate ? service.vehicle_plate.toUpperCase() : "REGISTRADO"}
              </span>
            </span>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-2.5 text-xs pb-4 px-5">
        {/* Client & Address */}
        <div className="space-y-1 p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
          <div className="flex items-center gap-2 text-[#0B0B0D] dark:text-[#E2E8F0] font-medium">
            <User className="h-3.5 w-3.5 text-[#334155] dark:text-[#CBD5E1] shrink-0" aria-hidden="true" />
            <span className="truncate">
              {service.client?.full_name || service.client_name || "Cliente Particular"}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[#334155] dark:text-[#CBD5E1] text-[11px] font-mono">
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {service.service_address}
              {service.service_city ? `, ${service.service_city}` : ""}
            </span>
          </div>
        </div>

        {/* Schedule & Timing */}
        <div className="flex items-center justify-between gap-2 p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
          <div className="flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0] capitalize text-[11px] min-w-0">
            <Calendar className="h-3.5 w-3.5 text-[#334155] dark:text-[#CBD5E1] shrink-0" aria-hidden="true" />
            <span className="truncate">{formattedDate}</span>
          </div>
          {formattedTime && (
            <div className="flex items-center gap-1 text-[#0B0B0D] dark:text-[#E2E8F0] font-mono font-bold text-[11px] bg-[#FFFFFF] dark:bg-[#16181D] px-2 py-0.5 rounded-none border border-[#64748B] shrink-0 tabular-telemetry">
              <Clock className="h-3 w-3 text-[#334155] dark:text-[#CBD5E1]" aria-hidden="true" />
              <span>{formattedTime}</span>
            </div>
          )}
        </div>

        {service.service_metadata?.supplies_provider && (
          <SuppliesNotice
            pillar={pillarTheme.pillar}
            provider={service.service_metadata.supplies_provider}
            notes={service.service_metadata.supplies_notes}
            compact
          />
        )}

        {/* Client Observations Callout */}
        {clientObservations.primary && (
          <div className="p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-1">
            <span className="flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              <MessageSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Observaciones del cliente</span>
            </span>
            <p className="text-[#0B0B0D] dark:text-[#E2E8F0] text-xs leading-snug line-clamp-3 font-medium">
              {clientObservations.primary}
            </p>
            {clientObservations.notes && (
              <p className="text-[#334155] dark:text-[#CBD5E1] font-mono text-[11px] line-clamp-2">
                Nota: {clientObservations.notes}
              </p>
            )}
          </div>
        )}

        {/* Client Creation Photo */}
        {clientPhotoUrl && (
          <button
            type="button"
            onClick={() => (onPreviewPhoto ? onPreviewPhoto(clientPhotoUrl) : onViewDetail?.())}
            className="group relative w-full h-28 rounded-none overflow-hidden border border-[#64748B] bg-[#0B0B0D] cursor-pointer block focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            title="Ampliar foto enviada por el cliente"
            aria-label="Ampliar foto del vehículo enviada por el cliente"
          >
            <img
              src={clientPhotoUrl}
              alt="Foto enviada por el cliente"
              width={480}
              height={112}
              className="w-full h-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-105 motion-reduce:group-hover:scale-100"
            />
            <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-none bg-[#0B0B0D] border border-[#64748B] text-[10px] font-mono text-[#E2E8F0]">
              <Camera className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Foto cliente</span>
            </span>
          </button>
        )}

        {/* Price Display */}
        {formattedPrice && (
          <div className="pt-1 flex items-baseline justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] block">
                Tarifa Acordada
              </span>
              <span className="text-xl font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight tabular-telemetry">
                {formattedPrice}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] text-[#334155] dark:text-[#CBD5E1] font-mono">
              <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>Escrow KROVAL</span>
            </span>
          </div>
        )}

        {/* Guarantee info for mine variant */}
        {variant === "mine" && service.warranty_status === "active" && (
          <div className="flex items-center justify-between p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-[11px] text-[#0B0B0D] dark:text-[#E2E8F0] font-mono">
            <span className="flex items-center gap-1">
              <Shield className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Garantía KROVAL Activa</span>
            </span>
            <span className="font-bold tabular-telemetry">{service.warranty_days_left}d restantes</span>
          </div>
        )}
      </CardContent>

      <CardFooter className="flex flex-col gap-2 pt-0 pb-4 px-5">
        {variant === "available" ? (
          <>
            <div className="flex gap-2 w-full">
              <Button
                type="button"
                className="flex-1 text-xs"
                onClick={onAction}
                disabled={isProcessing}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 motion-safe:animate-spin shrink-0" aria-hidden="true" />
                    <span>Procesando...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{pillarTheme.acceptLabel}</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="w-24 rounded-none text-xs font-mono"
                onClick={onQuote}
                disabled={isProcessing}
              >
                Cotizar
              </Button>
            </div>
            {onViewDetail && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full text-[11px] font-mono"
                onClick={onViewDetail}
              >
                <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Ver detalle completo y foto</span>
              </Button>
            )}
          </>
        ) : (
          <Button
            type="button"
            className="w-full rounded-none font-mono text-xs"
            onClick={onAction}
            variant="outline"
          >
            <span>Ver Detalles del Trabajo</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
