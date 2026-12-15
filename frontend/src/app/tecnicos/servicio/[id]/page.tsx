"use client"

import { cn, getImageUrl } from "@/lib/utils"
import { useEffect, useState, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import dynamic from "next/dynamic"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import type { LucideIcon } from "lucide-react"
import {
  ArrowLeft,
  MapPin,
  Clock,
  Phone,
  Navigation,
  Loader2,
  CheckCircle,
  Camera,
  ImagePlus,
  X,
  AlertCircle,
  AlertTriangle,
  Car,
  ReceiptText,
  MessageSquare,
  PanelRightOpen,
  Shield,
  ExternalLink,
  ChevronRight,
  Check,
  Wrench,
  ShieldCheck,
  ShieldAlert,
  Download,
  FileText,
  ClipboardCheck,
  Package,
  Truck,
  Banknote,
} from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { ServiceChat } from "@/components/chat/ServiceChat"
import {
  VehicleInspectionModal,
  type VehicleInspectionPayload,
} from "@/components/technician/vehicle-inspection-modal"

import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import { getServiceById, getApiBaseUrl, fetchWithAuth } from "@/lib/api"
import { requiresVehicleInspection, getClientObservations } from "@/lib/service-utils"
import { useLocationTracking } from "@/lib/use-location-tracking"
import { serviceWebSocket, type WebSocketMessage } from "@/lib/websocket"
import { Button, StatusLed, type LedTone } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"

const FullScreenServiceMap = dynamic(() => import("@/components/services/service-map"), {
  ssr: false,
  loading: () => (
    <div
      className="w-full h-full flex flex-col items-center justify-center bg-[#0B0B0D] text-[#CBD5E1] gap-3"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-8 w-8 motion-safe:animate-spin text-[#E2E8F0]" aria-hidden="true" />
      <span className="text-xs font-mono tracking-[0.14em] uppercase">
        Iniciando Enlace Satelital...
      </span>
    </div>
  ),
})

type BadgeVariant = "default" | "amber" | "secondary" | "destructive" | "outline"

interface StatusMeta {
  label: string
  variant: BadgeVariant
  led: LedTone
}

const statusLabels: Record<string, StatusMeta> = {
  pending: { label: "Pendiente", variant: "amber", led: "amber" },
  quoted: { label: "Con Cotizaciones", variant: "secondary", led: "neutral" },
  assigned: { label: "Asignado", variant: "default", led: "violet" },
  en_route: { label: "En camino", variant: "default", led: "violet" },
  arrived: { label: "Llegó al sitio", variant: "amber", led: "amber" },
  in_progress: { label: "En Progreso", variant: "default", led: "violet" },
  completed: { label: "Completado", variant: "secondary", led: "neutral" },
  confirmed: { label: "Completado", variant: "secondary", led: "neutral" },
  cancelled: { label: "Cancelado", variant: "destructive", led: "red" },
}

interface TechnicianServiceData {
  id: string
  title?: string
  service_type: string
  status: string
  created_at: string
  scheduled_date?: string | null
  service_address?: string
  service_city?: string
  service_lat?: number
  service_lon?: number
  estimated_price?: number | null
  final_price?: number | null
  commission_amount?: number | null
  payment_status?: string
  payment_method?: string
  tech_pdf_url?: string
  tech_invoice_number?: string
  tech_qr_url?: string
  pdf_url?: string
  invoice_number?: string
  qr_url?: string
  vehicle_type?: string
  vehicle_model?: string
  vehicle_plate?: string
  vehicle_photo_url?: string
  warranty_status?: string
  warranty_days_left?: number | null
  warranty_expires_at?: string | null
  service_metadata?: {
    service_category?: string
    supplies_provider?: string
    supplies_notes?: string
    vehicle_color?: string
    has_gps?: string
    gps_brand?: string
    police_report_number?: string
    vehicle_plate?: string
    vehicle_inspection?: VehicleInspectionPayload
    [key: string]: unknown
  } | null
  client?: {
    full_name?: string
    phone?: string
  } | null
}

interface PaymentInfoData {
  id?: string
  status?: string
  payment_method?: string
  amount?: number
  commission_amount?: number
  created_at?: string
  tech_pdf_url?: string
  tech_invoice_number?: string
  tech_qr_url?: string
  pdf_url?: string
  invoice_number?: string
  qr_url?: string
}

interface PillarTheme {
  name: string
  railClass: string
  badgeVariant: BadgeVariant
}

function getPillarTheme(service: TechnicianServiceData): PillarTheme {
  const type = (service?.service_type || "").toLowerCase()
  const category = (service?.service_metadata?.service_category || "").toLowerCase()
  const title = (service?.title || "").toLowerCase()

  const isReaction =
    type.includes("recovery") ||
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
    title.includes("mecanica") ||
    title.includes("mecánica") ||
    title.includes("taller") ||
    title.includes("desvare")

  if (isReaction) {
    return {
      name: "REACCIÓN 24/7",
      railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      badgeVariant: "destructive",
    }
  }

  if (isMechanics) {
    return {
      name: "MECÁNICA EXPRESS",
      railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      badgeVariant: "amber",
    }
  }

  return {
    name: "INSTALACIONES VEHICULARES",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
    badgeVariant: "default",
  }
}

/* ─── Photo modal ─────────────────────────────────── */
type PhotoStage = "before" | "during" | "after"

interface StageMeta {
  label: string
  hint: string
  icon: LucideIcon
}

const STAGE_META: Record<PhotoStage, StageMeta> = {
  before: {
    label: "Foto de inicio",
    hint: "Toma una foto del vehículo ANTES de comenzar",
    icon: Camera,
  },
  during: {
    label: "Foto del proceso",
    hint: "Captura el trabajo en progreso",
    icon: Wrench,
  },
  after: {
    label: "Foto final",
    hint: "Foto del resultado completado",
    icon: CheckCircle,
  },
}

function PhotoRequiredModal({
  stage,
  onCapture,
  onCancel,
}: {
  stage: PhotoStage | null
  onCapture: (file: File) => Promise<void>
  onCancel: () => void
}) {
  const cameraInputRef = useRef<HTMLInputElement>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return URL.createObjectURL(file)
    })
    setSelectedFile(file)
  }

  const handleConfirm = async () => {
    if (!selectedFile) return
    setIsUploading(true)
    try {
      await onCapture(selectedFile)
      setPreview(null)
      setSelectedFile(null)
    } finally {
      setIsUploading(false)
    }
  }

  const handleClose = () => {
    if (isUploading) return
    setPreview(null)
    setSelectedFile(null)
    onCancel()
  }

  const activeStage = stage || "before"
  const meta = STAGE_META[activeStage]
  const StageIcon = meta.icon

  return (
    <Dialog
      open={Boolean(stage)}
      onOpenChange={(open) => {
        if (!open) handleClose()
      }}
    >
      <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="shrink-0 p-5 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
              <StageIcon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <DialogTitle className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                {meta.label}
              </DialogTitle>
              <DialogDescription className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                {meta.hint}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
          <div className="flex justify-center">
            <Badge variant="amber">
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Foto obligatoria para continuar</span>
            </Badge>
          </div>

          {preview && (
            <div className="relative w-full aspect-video max-h-52 rounded-none overflow-hidden border border-[#64748B] bg-[#0B0B0D]">
              <img
                src={preview}
                alt="Vista previa de evidencia fotográfica"
                width={640}
                height={360}
                className="w-full h-full object-contain"
              />
              {isUploading && (
                <div className="absolute inset-0 bg-[#0B0B0D]/70 flex items-center justify-center">
                  <Loader2
                    className="w-8 h-8 motion-safe:animate-spin text-[#E2E8F0]"
                    aria-hidden="true"
                  />
                </div>
              )}
            </div>
          )}

          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            tabIndex={-1}
            className="hidden"
            onChange={handleFile}
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            tabIndex={-1}
            className="hidden"
            onChange={handleFile}
          />
        </div>

        <div className="shrink-0 p-5 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317]">
          {!selectedFile ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isUploading}
                size="lg"
                className="w-full text-xs font-bold whitespace-normal text-center h-auto min-h-12 py-2"
              >
                <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Tomar con cámara</span>
              </Button>
              <Button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                disabled={isUploading}
                variant="outline"
                size="lg"
                className="w-full rounded-none text-xs font-bold whitespace-normal text-center h-auto min-h-12 py-2"
              >
                <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Elegir de galería</span>
              </Button>
            </div>
          ) : (
            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <Button
                type="button"
                onClick={() => galleryInputRef.current?.click()}
                disabled={isUploading}
                variant="outline"
                size="lg"
                className="w-full sm:flex-1 rounded-none whitespace-normal text-center h-auto min-h-12 py-2"
              >
                Cambiar foto
              </Button>
              <Button
                type="button"
                onClick={handleConfirm}
                disabled={isUploading}
                size="lg"
                className="w-full sm:flex-1 text-xs font-bold whitespace-normal text-center h-auto min-h-12 py-2"
              >
                {isUploading ? (
                  <>
                    <Loader2
                      className="w-4 h-4 motion-safe:animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <span>Subiendo...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Confirmar y Subir</span>
                  </>
                )}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ─── Progress stepper ─────────────────────────────── */
const STATUS_STEPS = [
  { key: "assigned", short: "Asignado" },
  { key: "en_route", short: "En camino" },
  { key: "arrived", short: "Llegó" },
  { key: "in_progress", short: "Trabajo" },
  { key: "completed", short: "Listo" },
]

function ServiceStepper({ status }: { status: string }) {
  const current = STATUS_STEPS.findIndex((s) => s.key === status)
  const effectiveCurrent = current >= 0 ? current : status === "confirmed" ? 4 : 0

  return (
    <div className="flex items-center w-full gap-1">
      {STATUS_STEPS.map((step, i) => {
        const done = i < effectiveCurrent
        const active = i === effectiveCurrent
        return (
          <div key={step.key} className="flex items-center flex-1 min-w-0">
            <div className="flex flex-col items-center flex-1 min-w-0">
              <div
                className={`w-7 h-7 rounded-none flex items-center justify-center border transition-colors motion-reduce:transition-none ${
                  done
                    ? "bg-[#5A29E4] border-[#0B0B0D] dark:border-[#E2E8F0] text-[#FFFFFF]"
                    : active
                      ? "bg-[#FFFFFF] dark:bg-[#16181D] border-2 border-[#0B0B0D] dark:border-[#E2E8F0] text-[#0B0B0D] dark:text-[#E2E8F0]"
                      : "bg-[#E8ECF4] dark:bg-[#121317] border-[#64748B] text-[#334155] dark:text-[#CBD5E1]"
                }`}
              >
                {done ? (
                  <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-none ${
                      active ? "bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0]" : "bg-[#64748B]"
                    }`}
                  />
                )}
              </div>
              <span
                className={`text-[9px] font-mono mt-1 truncate max-w-[58px] text-center ${
                  active || done
                    ? "text-[#0B0B0D] dark:text-[#E2E8F0] font-bold"
                    : "text-[#334155] dark:text-[#CBD5E1]"
                }`}
              >
                {step.short}
              </span>
            </div>
            {i < STATUS_STEPS.length - 1 && (
              <div
                aria-hidden="true"
                className={`h-0.5 flex-1 mx-0.5 ${
                  i < effectiveCurrent ? "bg-[#5A29E4]" : "bg-[#64748B]"
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ─── Main Technician Service Content ──────────────── */
function TechnicianServiceContent() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const shouldReduceMotion = useReducedMotion()

  useAuth()

  const [service, setService] = useState<TechnicianServiceData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [isTracking, setIsTracking] = useState(false)
  const [isUpdating, setIsUpdating] = useState(false)
  const [confirmComplete, setConfirmComplete] = useState(false)

  const [isSlideOpen, setIsSlideOpen] = useState(true)
  const [isMobile, setIsMobile] = useState(false)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null)

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640)
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  const isRecovery = service?.service_type === "vehicle_recovery"
  const requiresInspection = requiresVehicleInspection(service)
  const displayStages: PhotoStage[] = isRecovery ? ["after"] : ["before", "during", "after"]

  const getStageMeta = (stage: PhotoStage): StageMeta => {
    if (isRecovery && stage === "after") {
      return {
        label: "Vehículo Asegurado",
        hint: "Toma una foto clara del vehículo tras asegurarlo",
        icon: ShieldAlert,
      }
    }
    return STAGE_META[stage]
  }

  const [photos, setPhotos] = useState<Record<PhotoStage, string | null>>({
    before: null,
    during: null,
    after: null,
  })
  const [pendingPhotoFor, setPendingPhotoFor] = useState<PhotoStage | null>(null)
  const pendingStatusRef = useRef<string | null>(null)
  const pendingStorageKey = `orva_pending_photo_${params.id}`

  const openPhotoModal = (stage: PhotoStage, nextStatus: string) => {
    pendingStatusRef.current = nextStatus
    setPendingPhotoFor(stage)
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem(
          pendingStorageKey,
          JSON.stringify({ stage, nextStatus })
        )
      } catch {
        // ignore storage quota/privacy mode error
      }
    }
  }

  const closePhotoModal = () => {
    pendingStatusRef.current = null
    setPendingPhotoFor(null)
    if (typeof window !== "undefined") {
      try {
        sessionStorage.removeItem(pendingStorageKey)
      } catch {
        // ignore storage error
      }
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return
    try {
      const saved = sessionStorage.getItem(pendingStorageKey)
      if (!saved) return
      const parsed = JSON.parse(saved) as { stage?: PhotoStage; nextStatus?: string }
      if (
        parsed.stage &&
        (parsed.stage === "before" || parsed.stage === "during" || parsed.stage === "after")
      ) {
        pendingStatusRef.current = parsed.nextStatus ?? null
        setPendingPhotoFor(parsed.stage)
      }
    } catch {
      sessionStorage.removeItem(pendingStorageKey)
    }
  }, [pendingStorageKey])

  const API_URL = getApiBaseUrl()
  const [token, setToken] = useState<string | null>(null)

  const isActiveService = Boolean(
    service && ["assigned", "en_route", "arrived", "in_progress"].includes(service.status)
  )

  const { lastPosition, error: trackingError } = useLocationTracking({
    serviceId: params.id as string,
    enabled: isTracking && isActiveService,
    intervalMs: 5000,
  })

  useEffect(() => {
    if (trackingError) {
      toast({ title: "Error de ubicación", description: trackingError, variant: "destructive" })
    }
  }, [trackingError, toast])

  const [paymentInfo, setPaymentInfo] = useState<PaymentInfoData | null>(null)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [paymentAmount, setPaymentAmount] = useState<string>("")
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false)
  const [showInspectionModal, setShowInspectionModal] = useState(false)

  useEffect(() => {
    const activeToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("access_token") : null)
    if (activeToken && !token) {
      setToken(activeToken)
    }

    async function fetchService() {
      try {
        const data: TechnicianServiceData = await getServiceById(params.id as string)
        setService(data)
        if (data.estimated_price) {
          setPaymentAmount(String(data.estimated_price))
        }
        if (["assigned", "en_route", "arrived", "in_progress"].includes(data.status)) {
          setIsTracking(true)
        }
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Error al cargar servicio"
        setError(message)
      } finally {
        setIsLoading(false)
      }
    }

    async function fetchExistingPhotos() {
      const currentToken = activeToken || token
      if (!currentToken) return
      try {
        const res = await fetch(`${API_URL}/uploads/${params.id}/photos`, {
          headers: { Authorization: `Bearer ${currentToken}` },
        })
        if (res.ok) {
          const data = await res.json()
          const photoMap: Record<PhotoStage, string | null> = {
            before: null,
            during: null,
            after: null,
          }
          for (const photo of data.photos || []) {
            if (photo.image_type in photoMap) {
              photoMap[photo.image_type as PhotoStage] =
                getImageUrl(photo.image_url) || photo.file_url || null
            }
          }
          setPhotos(photoMap)
        }
      } catch {
        /* non-critical */
      }
    }

    async function fetchPaymentInfo() {
      const currentToken = activeToken || token
      if (!currentToken) return
      try {
        const res = await fetch(`${API_URL}/payments/service/${params.id}`, {
          headers: { Authorization: `Bearer ${currentToken}` },
        })
        if (res.ok) {
          const data: PaymentInfoData = await res.json()
          if (data && data.id) {
            setPaymentInfo(data)
          }
        }
      } catch {
        /* non-critical */
      }
    }

    fetchService()
    fetchExistingPhotos()
    fetchPaymentInfo()
  }, [params.id, token, API_URL])

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible" && isActiveService) {
        setIsTracking(true)
      }
    }
    document.addEventListener("visibilitychange", handleVisibility)
    return () => document.removeEventListener("visibilitychange", handleVisibility)
  }, [isActiveService])

  useEffect(() => {
    if (service?.id && token) {
      serviceWebSocket.connect(service.id, token)

      const handleWsMessage = (message: WebSocketMessage) => {
        if (message.type === "inspection_confirmed") {
          toast({
            title: "Inspección confirmada",
            description:
              "El cliente ha confirmado el estado de su vehículo. Ya puedes iniciar el trabajo.",
          })
          setService((prev) => {
            if (!prev) return prev
            const meta = { ...(prev.service_metadata || {}) }
            if (meta.vehicle_inspection) {
              meta.vehicle_inspection = {
                ...meta.vehicle_inspection,
                client_confirmed: true,
                client_confirmed_at:
                  (message.data?.confirmed_at as string | undefined) || new Date().toISOString(),
              }
            }
            return { ...prev, service_metadata: meta }
          })
        }
      }

      const unsub = serviceWebSocket.onMessage(handleWsMessage)
      return () => {
        unsub()
        serviceWebSocket.disconnect()
      }
    }
  }, [service?.id, token, toast])

  const updateStatus = async (newStatus: string) => {
    setIsUpdating(true)
    try {
      const response = await fetchWithAuth(
        `/services/${params.id}/status?new_status=${newStatus}`,
        {
          method: "PATCH",
        }
      )
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.detail || "Error al actualizar estado")
      }
      setService((prev) => (prev ? { ...prev, status: newStatus } : prev))
      const msgs: Record<string, string> = {
        en_route: "En camino — cliente notificado",
        arrived: "Llegada confirmada en sitio",
        in_progress: "Servicio en progreso",
        completed: "Servicio completado con éxito",
      }
      toast({ title: msgs[newStatus] || "Estado actualizado" })
      if (newStatus === "completed" && !paymentInfo) {
        setShowPaymentModal(true)
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "No se pudo actualizar el estado"
      toast({ title: "Error", description: message, variant: "destructive" })
    } finally {
      setIsUpdating(false)
    }
  }

  const handleConfirmCashPayment = async () => {
    const activeToken =
      token || (typeof window !== "undefined" ? localStorage.getItem("access_token") : null)
    if (!activeToken) return
    const cleaned = paymentAmount.replace(/[^0-9]/g, "")
    const amt = parseFloat(cleaned || String(service?.estimated_price || 0))
    if (!amt || amt <= 0) {
      toast({
        title: "Monto inválido",
        description: "Ingresa un monto en COP válido",
        variant: "destructive",
      })
      return
    }
    setIsSubmittingPayment(true)
    try {
      const res = await fetch(`${API_URL}/payments/cash/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${activeToken}`,
        },
        body: JSON.stringify({
          service_id: params.id,
          amount: amt,
          notes: "Pago recibido en efectivo por técnico",
        }),
      })
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.detail || "Error al registrar pago")
      }
      const data: PaymentInfoData = await res.json()
      setPaymentInfo(data)
      setShowPaymentModal(false)
      toast({
        title: "Pago registrado",
        description: `$${amt.toLocaleString("es-CO")} COP recibido en efectivo.`,
      })
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al registrar pago"
      toast({ title: "Error en pago", description: message, variant: "destructive" })
    } finally {
      setIsSubmittingPayment(false)
    }
  }

  const compressImage = (file: File, maxSizePx = 1200, quality = 0.82): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.readAsDataURL(file)
      reader.onload = (event) => {
        const img = new Image()
        img.src = event.target?.result as string
        img.onload = () => {
          const canvas = document.createElement("canvas")
          let { width, height } = img

          if (width > height) {
            if (width > maxSizePx) {
              height = Math.round((height * maxSizePx) / width)
              width = maxSizePx
            }
          } else if (height > maxSizePx) {
            width = Math.round((width * maxSizePx) / height)
            height = maxSizePx
          }

          canvas.width = width
          canvas.height = height
          const ctx = canvas.getContext("2d")
          ctx?.drawImage(img, 0, 0, width, height)

          canvas.toBlob(
            (blob) => {
              if (blob) resolve(blob)
              else reject(new Error("Canvas toBlob failed"))
            },
            "image/jpeg",
            quality
          )
        }
        img.onerror = () => reject(new Error("No se pudo procesar la imagen seleccionada"))
      }
      reader.onerror = () => reject(new Error("Error leyendo el archivo de imagen"))
    })
  }

  const uploadPhoto = async (stage: PhotoStage, file: File): Promise<void> => {
    try {
      const compressedBlob = await compressImage(file)
      // Normalizar nombre a .jpg porque la compresión Canvas genera JPEG (evita rechazo .heic en backend)
      const compressedFile = new File([compressedBlob], `${stage}.jpg`, {
        type: "image/jpeg",
        lastModified: Date.now(),
      })

      const formData = new FormData()
      formData.append("file", compressedFile)
      formData.append("service_id", params.id as string)
      formData.append("image_type", stage)

      const response = await fetchWithAuth("/uploads/service-photo", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}))
        throw new Error(errData.detail || "Error al subir la foto")
      }
      const data = await response.json()
      const url = data.image_url || URL.createObjectURL(file)
      setPhotos((prev) => ({ ...prev, [stage]: url }))
      toast({ title: `Foto "${STAGE_META[stage].label}" guardada` })

      const nextStatus = pendingStatusRef.current
      closePhotoModal()
      if (nextStatus) {
        await updateStatus(nextStatus)
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Ocurrió un error al subir la fotografía"
      toast({
        title: "Error al subir foto",
        description: message,
        variant: "destructive",
      })
    }
  }

  const handleArrived = () => {
    if (!isRecovery && !photos.before) {
      openPhotoModal("before", "arrived")
    } else {
      void updateStatus("arrived")
    }
  }

  const handleInProgress = () => {
    if (requiresInspection) {
      const inspection = service?.service_metadata?.vehicle_inspection
      if (!inspection) {
        setShowInspectionModal(true)
        return
      }
      if (!inspection.client_confirmed) {
        const inspectedAtStr = inspection.inspected_at
        let timeoutPassed = false
        if (inspectedAtStr) {
          const diffMs = Date.now() - new Date(inspectedAtStr).getTime()
          if (diffMs >= 15 * 60 * 1000) {
            timeoutPassed = true
          }
        }
        if (!timeoutPassed) {
          setShowInspectionModal(true)
          return
        }
      }
    }

    if (!isRecovery && !photos.during) {
      openPhotoModal("during", "in_progress")
    } else {
      void updateStatus("in_progress")
    }
  }

  const handleComplete = () => {
    if (!photos.after) {
      openPhotoModal("after", "completed")
    } else if (!confirmComplete) {
      setConfirmComplete(true)
    } else {
      setConfirmComplete(false)
      void updateStatus("completed")
    }
  }

  const handleEnRoute = () => void updateStatus("en_route")

  if (isLoading) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B0B0D] text-[#CBD5E1]">
        <h1 className="sr-only">Consola del técnico KROVAL</h1>
        <div
          className="flex flex-col items-center justify-center gap-3"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="h-8 w-8 motion-safe:animate-spin text-[#E2E8F0]" aria-hidden="true" />
          <p className="text-sm font-mono tracking-[0.14em] uppercase text-[#CBD5E1]">
            Cargando consola del técnico...
          </p>
        </div>
      </div>
    )
  }

  if (error || !service) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B0B0D] p-6 text-center">
        <div className="p-8 rounded-none bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] max-w-md w-full space-y-4">
          <AlertCircle className="w-10 h-10 text-[#D91E36] mx-auto" aria-hidden="true" />
          <h1 className="font-display text-lg font-bold text-[#E2E8F0]">
            Error al cargar servicio
          </h1>
          <p className="text-sm font-mono text-[#CBD5E1]">{error || "Servicio no encontrado"}</p>
          <Button
            type="button"
            onClick={() => router.push("/tecnicos/dashboard")}
            className="w-full"
          >
            Volver al Panel
          </Button>
        </div>
      </div>
    )
  }

  const statusInfo = statusLabels[service.status] || {
    label: service.status,
    variant: "outline" as BadgeVariant,
    led: "neutral" as LedTone,
  }

  const pillarTheme = getPillarTheme(service)
  const latValue = service.service_lat || 6.2442
  const lonValue = service.service_lon || -75.5636
  const allPhotos = photos.before && photos.during && photos.after
  const clientObservations = getClientObservations(service)

  return (
    <div className="relative w-full h-full overflow-hidden flex">
      {!isSlideOpen && (
        <h1 className="sr-only">{service.title || "Servicio Técnico KROVAL"}</h1>
      )}

      {/* Photo required modal (Radix Dialog) */}
      <PhotoRequiredModal
        stage={pendingPhotoFor}
        onCapture={(file) => uploadPhoto(pendingPhotoFor as PhotoStage, file)}
        onCancel={closePhotoModal}
      />

      {/* Vehicle Inspection Modal */}
      <VehicleInspectionModal
        isOpen={showInspectionModal}
        onClose={() => setShowInspectionModal(false)}
        serviceId={service.id}
        serviceStatus={service.status}
        vehicleModel={service.vehicle_model}
        vehiclePlate={service.vehicle_plate}
        existingInspection={service.service_metadata?.vehicle_inspection}
        token={token || ""}
        onInspectionSubmitted={(inspection) => {
          setService((prev) => {
            if (!prev) return prev
            return {
              ...prev,
              service_metadata: {
                ...(prev.service_metadata || {}),
                vehicle_inspection: inspection,
              },
            }
          })
        }}
        onInspectionConfirmed={() => {
          setService((prev) => {
            if (!prev) return prev
            const meta = { ...(prev.service_metadata || {}) }
            if (meta.vehicle_inspection) {
              meta.vehicle_inspection = {
                ...meta.vehicle_inspection,
                client_confirmed: true,
              }
            }
            return { ...prev, service_metadata: meta }
          })
          handleInProgress()
        }}
      />

      {/* 1. FULLSCREEN MAP BACKGROUND */}
      <div className="absolute inset-0 w-full h-full z-0">
        <FullScreenServiceMap
          lat={latValue}
          lng={lonValue}
          address={service.service_address}
          technicianLat={lastPosition?.lat}
          technicianLng={lastPosition?.lng}
          className="w-full h-full"
          legendClassName={!isSlideOpen ? "bottom-32 sm:bottom-4" : undefined}
        />
      </div>

      {/* 2. FLOATING CONTROLS OVER MAP (Forced Dark) */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 z-20 flex items-center gap-2">
        <button
          type="button"
          onClick={() => router.push("/tecnicos/dashboard")}
          className="rounded-none bg-[#16181D] hover:bg-[#232429] border border-[#64748B] text-xs font-mono font-semibold uppercase tracking-[0.08em] text-[#E2E8F0] flex items-center gap-2 px-2.5 sm:px-3.5 py-1.5 h-9 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2E8F0]"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">Volver al Radar</span>
          <span className="sm:hidden">Radar</span>
        </button>

        <div className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 h-9 rounded-none bg-[#16181D] border border-[#64748B] text-xs font-mono font-medium text-[#E2E8F0] tabular-telemetry">
          <StatusLed
            tone={isTracking ? "violet" : "neutral"}
            polarity="dark"
            className="h-3.5 w-[4px]"
          />
          <span className="hidden sm:inline">
            {isTracking ? "GPS ACTIVO" : "SIN TRACKING"}
          </span>
          <span className="sm:hidden text-[10px] font-bold">
            {isTracking ? "GPS ON" : "GPS OFF"}
          </span>
        </div>
      </div>

      {/* Bottom-Left Map Navigation Quick Launchers */}
      <div className="hidden sm:flex absolute bottom-14 left-3 sm:left-4 z-20 items-center gap-2">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="rounded-none bg-[#16181D] hover:bg-[#232429] border-[#64748B] text-[#E2E8F0] hover:text-[#FFFFFF] focus-visible:outline-[#E2E8F0] h-9 px-3"
        >
          <a
            href={`https://waze.com/ul?ll=${latValue},${lonValue}&navigate=yes`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Waze</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </Button>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="rounded-none bg-[#16181D] hover:bg-[#232429] border-[#64748B] text-[#E2E8F0] hover:text-[#FFFFFF] focus-visible:outline-[#E2E8F0] h-9 px-3"
        >
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${latValue},${lonValue}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Google Maps</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
        </Button>

        {service.client?.phone && (
          <Button asChild size="sm" className="h-9 px-3">
            <a href={`tel:${service.client.phone}`}>
              <Phone className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Llamar Cliente</span>
            </a>
          </Button>
        )}
      </div>

      {/* Top-Right: Open Details Drawer */}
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
              type="button"
              onClick={() => setIsSlideOpen(true)}
              className="rounded-none border border-[#64748B] h-9 px-2.5 sm:px-4 text-xs"
            >
              <PanelRightOpen className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Ver Consola</span>
              <span className="sm:hidden">Consola</span>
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

      {/* Mobile Bottom Peek Bar when slide is closed */}
      <AnimatePresence>
        {!isSlideOpen && isMobile && (
          <motion.div
            initial={shouldReduceMotion ? false : { y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { y: 80, opacity: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : undefined}
            className="fixed bottom-3 inset-x-3 z-20 sm:hidden space-y-2"
          >
            <div className="flex items-center justify-between gap-1.5">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="flex-1 rounded-none bg-[#16181D] hover:bg-[#232429] border-[#64748B] text-[#E2E8F0] hover:text-[#FFFFFF] focus-visible:outline-[#E2E8F0] text-[11px] h-8"
              >
                <a
                  href={`https://waze.com/ul?ll=${latValue},${lonValue}&navigate=yes`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Navigation className="w-3 h-3" aria-hidden="true" />
                  <span>Waze</span>
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="flex-1 rounded-none bg-[#16181D] hover:bg-[#232429] border-[#64748B] text-[#E2E8F0] hover:text-[#FFFFFF] focus-visible:outline-[#E2E8F0] text-[11px] h-8"
              >
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${latValue},${lonValue}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MapPin className="w-3 h-3" aria-hidden="true" />
                  <span>Maps</span>
                </a>
              </Button>
              {service.client?.phone && (
                <Button asChild size="sm" className="flex-1 h-8 text-[11px]">
                  <a href={`tel:${service.client.phone}`}>
                    <Phone className="w-3 h-3" aria-hidden="true" />
                    <span>Llamar</span>
                  </a>
                </Button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsSlideOpen(true)}
              className={`w-full flex items-center justify-between p-3 rounded-none bg-[#16181D] hover:bg-[#232429] border border-[#64748B] ${pillarTheme.railClass} text-[#E2E8F0] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2E8F0]`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <StatusLed tone={statusInfo.led} polarity="dark" />
                <div className="text-left truncate">
                  <p className="text-xs font-bold text-[#E2E8F0] truncate font-display">
                    {service.title || "Servicio Técnico KROVAL"}
                  </p>
                  <p className="text-[10px] text-[#CBD5E1] font-mono tabular-telemetry">
                    {statusInfo.label}
                    {service.estimated_price
                      ? ` · $${service.estimated_price.toLocaleString("es-CO")}`
                      : ""}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-[#E2E8F0] shrink-0 bg-[#121317] border border-[#64748B] px-2.5 py-1 rounded-none">
                <span>Acciones</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Backdrop */}
      <AnimatePresence>
        {isSlideOpen && isMobile && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : undefined}
            onClick={() => setIsSlideOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 bg-[#0B0B0D]/60 z-25 sm:hidden"
          />
        )}
      </AnimatePresence>

      {/* 3. SLIDE-OUT LATERAL TELEMETRY DRAWER */}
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
            aria-label="Panel lateral de operación del servicio"
            className="fixed sm:absolute bottom-0 left-0 right-0 sm:top-0 sm:left-auto sm:right-0 sm:bottom-0 w-full sm:w-[450px] md:w-[480px] max-h-[82dvh] sm:max-h-full h-auto sm:h-full z-30 flex flex-col bg-[#E8ECF4] dark:bg-[#121317] border-t sm:border-t-0 sm:border-l border-[#64748B] rounded-none shadow-none overflow-hidden"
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
                  className={`w-9 h-9 rounded-none border border-[#64748B] ${pillarTheme.railClass} bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0`}
                >
                  <Shield className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 overflow-hidden">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1] shrink-0">
                      KROVAL
                    </span>
                    <span className="text-[10px] sm:text-[11px] font-mono font-semibold text-[#334155] dark:text-[#CBD5E1] truncate">
                      {pillarTheme.name}
                    </span>
                  </div>
                  <h1 className="text-sm sm:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] font-display tracking-tight truncate mt-1">
                    {service.title || "Servicio Técnico KROVAL"}
                  </h1>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                <button
                  type="button"
                  onClick={() => setIsSlideOpen(false)}
                  className="h-8 w-8 rounded-none border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] inline-flex items-center justify-center cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  aria-label="Cerrar panel lateral"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Slide Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
              {/* 1. Timestamp & Address */}
              <div className="space-y-1.5 text-xs text-[#334155] dark:text-[#CBD5E1] pb-1">
                <div className="flex items-center gap-1.5 text-[11px] font-mono">
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-telemetry">
                    {service.scheduled_date ? (
                      <>
                        <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                          Hora del servicio:
                        </strong>{" "}
                        {format(new Date(service.scheduled_date), "PPP 'a las' p", { locale: es })}
                      </>
                    ) : (
                      `Creado: ${format(new Date(service.created_at), "PPP p", { locale: es })}`
                    )}
                  </span>
                </div>
                <div className="flex items-start gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="leading-snug font-medium">
                    {service.service_address}
                    {service.service_city ? `, ${service.service_city}` : ""}
                  </span>
                </div>
              </div>

              {/* 2. NAVIGATION */}
              <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                    DESTINO // NAVEGACIÓN
                  </span>
                  <span className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] font-medium tabular-telemetry">
                    {latValue.toFixed(4)}, {lonValue.toFixed(4)}
                  </span>
                </div>
                <Button asChild className="w-full text-xs">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${latValue},${lonValue}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Ir a Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  </a>
                </Button>
              </div>

              {/* 3. PROGRESS STEPPER */}
              <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-2.5">
                <span className="block text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                  PROGRESO DEL SERVICIO
                </span>
                <ServiceStepper status={service.status} />
              </div>

              {/* 4. CURRENT STATUS HUD */}
              <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
                <span className="block text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] mb-2.5">
                  ESTADO Y VALORES
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#64748B] border border-[#64748B] text-center">
                  <div className="bg-[#FFFFFF] dark:bg-[#16181D] p-2 min-w-0">
                    <p className="text-[9px] font-mono uppercase tracking-[0.1em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                      Estado
                    </p>
                    <p className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                      {statusInfo.label}
                    </p>
                  </div>
                  <div className="bg-[#FFFFFF] dark:bg-[#16181D] p-2 min-w-0">
                    <p className="text-[9px] font-mono uppercase tracking-[0.1em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                      Precio
                    </p>
                    <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate tabular-telemetry">
                      {service.estimated_price
                        ? `$${service.estimated_price.toLocaleString("es-CO")}`
                        : "Por cotizar"}
                    </p>
                  </div>
                  <div className="bg-[#FFFFFF] dark:bg-[#16181D] p-2 min-w-0">
                    <p className="text-[9px] font-mono uppercase tracking-[0.1em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                      Fecha
                    </p>
                    <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate tabular-telemetry">
                      {service.scheduled_date
                        ? format(new Date(service.scheduled_date), "dd/MM/yy", { locale: es })
                        : "Hoy"}
                    </p>
                  </div>
                  <div className="bg-[#FFFFFF] dark:bg-[#16181D] p-2 min-w-0">
                    <p className="text-[9px] font-mono uppercase tracking-[0.1em] font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                      Hora
                    </p>
                    <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate tabular-telemetry">
                      {service.scheduled_date
                        ? format(new Date(service.scheduled_date), "hh:mm a", { locale: es })
                        : "Definida"}
                    </p>
                  </div>
                </div>
              </div>

              {/* 4.5 ESCROW GUARANTEE */}
              <div className="rounded-none p-3.5 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] block mb-0.5">
                    TARIFA ACORDADA
                  </span>
                  <p className="font-mono font-bold text-sm text-[#0B0B0D] dark:text-[#E2E8F0] truncate tabular-telemetry">
                    {service.estimated_price
                      ? `${service.estimated_price.toLocaleString("es-CO")} COP`
                      : "Por cotizar"}
                  </p>
                </div>
                <Badge variant="secondary" className="shrink-0">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Escrow KROVAL</span>
                </Badge>
              </div>

              {/* 5. CLIENT CARD */}
              {service.client && (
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
                    <div className="flex items-center gap-1.5 shrink-0">
                      {service.client.phone && (
                        <Button asChild size="sm" variant="outline" className="rounded-none h-9 px-2.5">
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
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setIsChatOpen(true)}
                          className="h-9 px-2.5"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Chat</span>
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* 6B. SUPPLIES / DEVICE DETAILS */}
              {service.service_metadata?.supplies_provider && (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-2.5">
                  <div className="flex items-center gap-2 font-mono font-bold text-xs uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                    {service.service_metadata?.service_category === "installations" ? (
                      <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
                    ) : (
                      <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {service.service_metadata?.service_category === "installations"
                        ? "DATOS DE DISPOSITIVO / EQUIPO"
                        : "DATOS DE MECÁNICA EXPRESS"}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-xs space-y-1">
                    <p className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-start gap-1.5">
                      {service.service_metadata.supplies_provider === "client" ? (
                        <Wrench className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : service.service_metadata?.service_category === "installations" ? (
                        <Package className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      ) : (
                        <Truck className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                      )}
                      <span>
                        {service.service_metadata?.service_category === "installations"
                          ? service.service_metadata.supplies_provider === "client"
                            ? "El cliente ya tiene el dispositivo (solo mano de obra e instalación)"
                            : "Debes llevar y suministrar el equipo homologado"
                          : service.service_metadata.supplies_provider === "client"
                            ? "El cliente ya tiene el repuesto / insumo (solo mano de obra)"
                            : "Debes llevar y suministrar el repuesto / insumo"}
                      </span>
                    </p>
                    {service.service_metadata.supplies_notes && (
                      <p className="font-mono text-[#334155] dark:text-[#CBD5E1]">
                        <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {service.service_metadata?.service_category === "installations"
                            ? "Referencia dispositivo:"
                            : "Referencia:"}
                        </strong>{" "}
                        {service.service_metadata.supplies_notes}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 6. RECOVERY VEHICLE DETAILS */}
              {isRecovery && service.service_metadata && (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] space-y-3">
                  <div className="flex items-center gap-2 text-[#0B0B0D] dark:text-[#E2E8F0] font-mono font-bold text-xs uppercase tracking-[0.1em]">
                    <Car className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>DATOS DE RECUPERACIÓN</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                      <p className="text-[9px] font-mono uppercase font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                        Vehículo
                      </p>
                      <p className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                        {service.vehicle_type === "car"
                          ? "Carro"
                          : service.vehicle_type === "motorcycle"
                            ? "Moto"
                            : service.vehicle_type}{" "}
                        {service.vehicle_model}
                      </p>
                    </div>
                    <div className="p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                      <p className="text-[9px] font-mono uppercase font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                        Placa
                      </p>
                      <p className="font-mono font-bold text-sm text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wider">
                        {service.vehicle_plate}
                      </p>
                    </div>
                    {service.service_metadata.vehicle_color && (
                      <div className="p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                        <p className="text-[9px] font-mono uppercase font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                          Color
                        </p>
                        <p className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] capitalize truncate">
                          {service.service_metadata.vehicle_color}
                        </p>
                      </div>
                    )}
                    {service.service_metadata.has_gps && (
                      <div className="p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                        <p className="text-[9px] font-mono uppercase font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                          ¿Tiene GPS?
                        </p>
                        <p className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                          {service.service_metadata.has_gps === "yes"
                            ? `Sí (${service.service_metadata.gps_brand || "N/A"})`
                            : "No"}
                        </p>
                      </div>
                    )}
                    {service.service_metadata.police_report_number && (
                      <div className="col-span-2 p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                        <p className="text-[9px] font-mono uppercase font-bold text-[#334155] dark:text-[#CBD5E1] mb-0.5">
                          N° Denuncia
                        </p>
                        <p className="font-mono font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                          {service.service_metadata.police_report_number}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 6b. CLIENT OBSERVATIONS */}
              {clientObservations.primary && (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-1.5">
                  <span className="text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>OBSERVACIONES DEL CLIENTE</span>
                  </span>
                  <p className="text-sm font-medium text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed whitespace-pre-wrap">
                    {clientObservations.primary}
                  </p>
                  {clientObservations.notes && (
                    <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] pt-1.5 border-t border-[#64748B]">
                      Nota adicional: {clientObservations.notes}
                    </p>
                  )}
                </div>
              )}

              {/* 7. VEHICLE PHOTO REFERENCE */}
              {service.vehicle_photo_url && (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-2">
                  <span className="text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>FOTO REFERENCIA DEL VEHÍCULO (TOCA PARA AMPLIAR)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewPhotoUrl(getImageUrl(service.vehicle_photo_url) || null)
                    }
                    aria-label="Ampliar fotografía de referencia del vehículo"
                    className="group w-full rounded-none overflow-hidden aspect-video border border-[#64748B] bg-[#0B0B0D] cursor-pointer block focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    <img
                      src={getImageUrl(service.vehicle_photo_url)}
                      alt="Vehículo del cliente"
                      width={640}
                      height={360}
                      className="w-full h-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-[1.02] motion-reduce:group-hover:scale-100"
                    />
                  </button>
                </div>
              )}

              {/* 8. VEHICLE INSPECTION */}
              {requiresInspection &&
                (() => {
                  const inspection = service?.service_metadata?.vehicle_inspection
                  const isConfirmed = inspection?.client_confirmed
                  const hasInspection = Boolean(inspection)

                  if (!hasInspection) {
                    const canInspect = ["arrived", "in_progress"].includes(service.status)
                    if (!canInspect) {
                      return (
                        <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-3">
                          <div className="flex items-start gap-3">
                            <div className="p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
                              <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h2 className="font-display text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                Inspección Previa (al llegar al sitio)
                              </h2>
                              <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5 leading-snug">
                                {service.status === "en_route"
                                  ? "Primero marca 'He llegado al lugar' cuando estés frente al vehículo para habilitar el checklist previo."
                                  : "Disponible después de iniciar recorrido ('Estoy en camino') y marcar llegada."}
                              </p>
                            </div>
                          </div>
                          {service.status === "en_route" && (
                            <Button
                              type="button"
                              onClick={handleArrived}
                              disabled={isUpdating}
                              className="w-full text-xs whitespace-normal text-center h-auto min-h-10 py-2"
                            >
                              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
                              <span>
                                {isUpdating
                                  ? "Actualizando..."
                                  : "He llegado al lugar (Habilitar Inspección)"}
                              </span>
                            </Button>
                          )}
                        </div>
                      )
                    }
                    return (
                      <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-3">
                        <div className="flex items-start gap-3">
                          <div className="p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
                            <ClipboardCheck className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h2 className="font-display text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              Inspección Previa Pendiente
                            </h2>
                            <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                              Debes completar el checklist inicial del vehículo antes de iniciar los
                              trabajos técnicos.
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          onClick={() => setShowInspectionModal(true)}
                          className="w-full text-xs whitespace-normal text-center h-auto min-h-10 py-2"
                        >
                          <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Realizar Inspección Previa del Vehículo</span>
                        </Button>
                      </div>
                    )
                  }

                  if (!isConfirmed) {
                    return (
                      <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[#0B0B0D] dark:text-[#E2E8F0] font-mono font-bold text-xs">
                            <StatusLed
                              tone="amber"
                              polarity="light"
                              className="h-3.5 w-[4px] dark:border-[#E2E8F0]"
                            />
                            <span>Inspección Enviada — Esperando Cliente</span>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowInspectionModal(true)}
                            className="h-8 text-[11px] rounded-none shrink-0"
                          >
                            Ver / Editar
                          </Button>
                        </div>
                        <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] leading-snug">
                          El cliente debe confirmar la inspección en su pantalla para habilitar el
                          inicio de trabajo (se auto-confirma tras 15 minutos).
                        </p>
                      </div>
                    )
                  }

                  return (
                    <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CheckCircle
                          className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                            Inspección Inicial Confirmada
                          </p>
                          <p className="text-[10px] font-mono text-[#334155] dark:text-[#CBD5E1] truncate">
                            Validada por el cliente antes de la intervención.
                          </p>
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setShowInspectionModal(true)}
                        className="h-8 text-xs rounded-none shrink-0"
                      >
                        Ver Resumen
                      </Button>
                    </div>
                  )
                })()}

              {/* 9. PHOTO EVIDENCE PANEL */}
              <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>EVIDENCIAS FOTOGRÁFICAS</span>
                  </span>
                  <span className="text-[11px] font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                    {Object.values(photos).filter(Boolean).length}/{isRecovery ? 1 : 3}
                  </span>
                </div>
                <div
                  className={`grid gap-2.5 ${
                    isRecovery ? "grid-cols-1 max-w-xs mx-auto" : "grid-cols-3"
                  }`}
                >
                  {displayStages.map((stage) => {
                    const meta = getStageMeta(stage)
                    const StageIcon = meta.icon
                    const url = photos[stage]
                    const isCurrentStage =
                      (stage === "before" && ["assigned", "en_route"].includes(service.status)) ||
                      (stage === "during" && service.status === "arrived") ||
                      (stage === "after" && service.status === "in_progress")
                    return (
                      <div key={stage} className="flex flex-col gap-1">
                        <div
                          className={`relative aspect-square rounded-none overflow-hidden border ${
                            url
                              ? "border-[#5A29E4] dark:border-[#E2E8F0] border-2"
                              : isCurrentStage
                                ? "border-[#5A29E4] dark:border-[#E2E8F0] border-2 bg-[#E8ECF4] dark:bg-[#121317]"
                                : "border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317]"
                          }`}
                        >
                          {url ? (
                            <img
                              src={url}
                              alt={meta.label}
                              width={240}
                              height={240}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-[#0B0B0D] dark:text-[#E2E8F0]">
                              <StageIcon className="w-5 h-5" aria-hidden="true" />
                              {isCurrentStage && (
                                <span className="text-[9px] font-mono font-bold uppercase">
                                  Pendiente
                                </span>
                              )}
                            </div>
                          )}
                          {url && (
                            <div className="absolute top-1 right-1 w-4 h-4 rounded-none bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 text-[#FFFFFF]" aria-hidden="true" />
                            </div>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-mono text-center truncate ${
                            url || isCurrentStage
                              ? "text-[#0B0B0D] dark:text-[#E2E8F0] font-bold"
                              : "text-[#334155] dark:text-[#CBD5E1]"
                          }`}
                        >
                          {meta.label}
                        </span>
                      </div>
                    )
                  })}
                </div>
                {allPhotos && (
                  <p className="text-[11px] font-mono text-[#0B0B0D] dark:text-[#E2E8F0] text-center font-bold pt-1">
                    Todas las evidencias fotográficas registradas
                  </p>
                )}
              </div>

              {/* 10. PAYMENT / CASH REGISTER PANEL */}
              {(service.status === "completed" ||
                service.status === "confirmed" ||
                paymentInfo ||
                service.payment_status === "completed") && (
                <div className="rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-mono font-bold text-xs flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-[0.1em]">
                      <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>ESTADO DEL PAGO</span>
                    </h2>
                    <Badge
                      variant={
                        paymentInfo || service.payment_status === "completed" ? "default" : "amber"
                      }
                    >
                      {paymentInfo
                        ? paymentInfo.status === "confirmed_by_admin"
                          ? "Validado por Admin"
                          : paymentInfo.payment_method === "online"
                            ? "Pagado en Línea"
                            : "Cobrado por Técnico"
                        : service.payment_status === "completed"
                          ? "Pagado"
                          : "Pago Pendiente"}
                    </Badge>
                  </div>

                  {paymentInfo || service.payment_status === "completed" ? (
                    <div className="space-y-3 text-xs">
                      {(() => {
                        const totalAmount =
                          paymentInfo?.amount || service.final_price || service.estimated_price || 0
                        const commissionAmount =
                          paymentInfo?.commission_amount ||
                          service.commission_amount ||
                          Math.round(totalAmount * 0.1)
                        const netEarnings = Math.max(0, totalAmount - commissionAmount)
                        return (
                          <div className="space-y-1.5 bg-[#E8ECF4] dark:bg-[#121317] p-3 rounded-none border border-[#64748B] font-mono tabular-telemetry">
                            <div className="flex justify-between items-center">
                              <span className="text-[#334155] dark:text-[#CBD5E1]">
                                Total Cobrado al Cliente
                              </span>
                              <span className="font-bold text-sm text-[#0B0B0D] dark:text-[#E2E8F0]">
                                ${totalAmount.toLocaleString("es-CO")} COP
                              </span>
                            </div>
                            <div className="flex justify-between items-center text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                              <span>- Comisión Plataforma KROVAL (10%)</span>
                              <span className="font-semibold">
                                -${commissionAmount.toLocaleString("es-CO")} COP
                              </span>
                            </div>
                            <div className="pt-1.5 border-t border-[#64748B] flex justify-between items-center">
                              <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                Tu Ganancia Neta
                              </span>
                              <span className="font-extrabold text-base text-[#0B0B0D] dark:text-[#E2E8F0]">
                                ${netEarnings.toLocaleString("es-CO")} COP
                              </span>
                            </div>
                          </div>
                        )
                      })()}

                      <div className="flex justify-between items-center text-[10px] font-mono text-[#334155] dark:text-[#CBD5E1] px-1">
                        <span>
                          Método:{" "}
                          {paymentInfo?.payment_method === "cash"
                            ? "Efectivo"
                            : paymentInfo?.payment_method === "online"
                              ? "Pago en Línea"
                              : paymentInfo?.payment_method ||
                                service.payment_method ||
                                "Registrado"}
                        </span>
                        {paymentInfo?.created_at && (
                          <span className="tabular-telemetry">
                            {new Date(paymentInfo.created_at).toLocaleTimeString("es-CO", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        )}
                      </div>

                      {/* Factura Comisión DIAN Técnico */}
                      {(paymentInfo?.tech_pdf_url || service.tech_pdf_url) && (
                        <div className="pt-2.5 border-t border-[#64748B] space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <FileText
                                className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0B0B0D] dark:text-[#E2E8F0]"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <p className="text-[11px] font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                  Factura DIAN Comisión
                                </p>
                                <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                                  N°{" "}
                                  {paymentInfo?.tech_invoice_number ||
                                    service.tech_invoice_number ||
                                    "Emitida"}
                                </p>
                              </div>
                            </div>
                            <Badge variant="default" className="shrink-0">
                              Oficial KROVAL
                            </Badge>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <Button
                              asChild
                              size="sm"
                              className="w-full text-xs whitespace-normal text-center h-auto min-h-8 py-1.5"
                            >
                              <a
                                href={paymentInfo?.tech_pdf_url || service.tech_pdf_url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>Factura Comisión PDF</span>
                              </a>
                            </Button>
                            {(paymentInfo?.tech_qr_url || service.tech_qr_url) && (
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="w-full rounded-none text-xs whitespace-normal text-center h-auto min-h-8 py-1.5"
                              >
                                <a
                                  href={paymentInfo?.tech_qr_url || service.tech_qr_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>Validar DIAN</span>
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Factura Electrónica Cliente DIAN */}
                      {(paymentInfo?.pdf_url || service.pdf_url) && (
                        <div className="pt-2.5 border-t border-[#64748B] space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-start gap-1.5 min-w-0">
                              <FileText
                                className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0B0B0D] dark:text-[#E2E8F0]"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <p className="text-[11px] font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                  Factura DIAN Cliente
                                </p>
                                <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                                  N°{" "}
                                  {paymentInfo?.invoice_number ||
                                    service.invoice_number ||
                                    "Emitida"}
                                </p>
                              </div>
                            </div>
                            <Badge variant="secondary" className="shrink-0">
                              Servicio
                            </Badge>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <Button
                              asChild
                              size="sm"
                              variant="outline"
                              className="w-full rounded-none text-xs whitespace-normal text-center h-auto min-h-8 py-1.5"
                            >
                              <a
                                href={paymentInfo?.pdf_url || service.pdf_url}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>Factura Cliente PDF</span>
                              </a>
                            </Button>
                            {(paymentInfo?.qr_url || service.qr_url) && (
                              <Button
                                asChild
                                size="sm"
                                variant="outline"
                                className="w-full rounded-none text-xs whitespace-normal text-center h-auto min-h-8 py-1.5"
                              >
                                <a
                                  href={paymentInfo?.qr_url || service.qr_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span>Validar DIAN</span>
                                </a>
                              </Button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                        El servicio fue marcado como terminado. Registra el cobro en efectivo
                        recibido del cliente.
                      </p>
                      <Button
                        type="button"
                        onClick={() => setShowPaymentModal(true)}
                        className="w-full text-xs whitespace-normal text-center h-auto min-h-10 py-2"
                      >
                        <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Registrar Cobro en Efectivo</span>
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {/* 10.5 WARRANTY STATUS CARD */}
              {(service.status === "completed" || service.status === "confirmed") && (
                <div
                  className={`rounded-none p-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] ${
                    service.warranty_status === "active"
                      ? "border-l-[#5A29E4] dark:border-l-[#5A29E4]"
                      : "border-l-[#64748B]"
                  } space-y-2`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-mono font-bold text-xs flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-[0.08em]">
                      <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>GARANTÍA TÉCNICA (30 DÍAS)</span>
                    </h2>
                    <Badge
                      variant={service.warranty_status === "active" ? "default" : "secondary"}
                      className="tabular-telemetry"
                    >
                      {service.warranty_status === "active"
                        ? `Activa (${service.warranty_days_left ?? 30}d)`
                        : "Vencida"}
                    </Badge>
                  </div>
                  <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                    {service.warranty_status === "active"
                      ? `Este servicio cuenta con garantía técnica oficial KROVAL hasta el ${
                          service.warranty_expires_at
                            ? format(new Date(service.warranty_expires_at), "dd 'de' MMMM, yyyy", {
                                locale: es,
                              })
                            : "30 días después de finalizado"
                        }.`
                      : "El periodo de garantía de 30 días posteriores a la instalación ha finalizado."}
                  </p>
                </div>
              )}

              {/* 11. PRIMARY ACTION ACCORDING TO SERVICE STATUS */}
              <div className="pt-1 space-y-2.5">
                {service.status === "assigned" && (
                  <Button
                    type="button"
                    onClick={handleEnRoute}
                    size="lg"
                    className="w-full"
                    disabled={isUpdating}
                  >
                    <Navigation className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{isUpdating ? "Actualizando..." : "Estoy en camino"}</span>
                  </Button>
                )}

                {service.status === "en_route" && (
                  <Button
                    type="button"
                    onClick={handleArrived}
                    size="lg"
                    className="w-full whitespace-normal text-center h-auto min-h-12 py-2.5 flex-wrap"
                    disabled={isUpdating}
                  >
                    <MapPin className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{isUpdating ? "Actualizando..." : "He llegado al lugar"}</span>
                    {!isRecovery && !photos.before && (
                      <span className="text-[11px] opacity-90">(requiere foto)</span>
                    )}
                  </Button>
                )}

                {service.status === "arrived" &&
                  (() => {
                    const inspection = service?.service_metadata?.vehicle_inspection
                    const isConfirmed = inspection?.client_confirmed
                    const hasInspection = Boolean(inspection)

                    if (!requiresInspection) {
                      return (
                        <Button
                          type="button"
                          onClick={handleInProgress}
                          size="lg"
                          className="w-full whitespace-normal text-center h-auto min-h-12 py-2.5 flex-wrap"
                          disabled={isUpdating}
                        >
                          <Wrench className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span>{isUpdating ? "Actualizando..." : "Iniciar trabajo"}</span>
                          {!photos.during && (
                            <span className="text-[11px] opacity-90">(requiere foto)</span>
                          )}
                        </Button>
                      )
                    }

                    if (!hasInspection) {
                      return (
                        <Button
                          type="button"
                          onClick={() => setShowInspectionModal(true)}
                          size="lg"
                          className="w-full whitespace-normal text-center h-auto min-h-12 py-2.5"
                          disabled={isUpdating}
                        >
                          <ClipboardCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span>Realizar Inspección Previa del Vehículo</span>
                        </Button>
                      )
                    }

                    if (!isConfirmed) {
                      return (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setShowInspectionModal(true)}
                          size="lg"
                          className="w-full rounded-none border-[#0B0B0D] dark:border-[#E2E8F0] whitespace-normal text-center h-auto min-h-12 py-2.5"
                          disabled={isUpdating}
                        >
                          <Clock className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span>Inspección enviada — Esperando confirmación</span>
                        </Button>
                      )
                    }

                    return (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 p-2.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] text-[#0B0B0D] dark:text-[#E2E8F0] text-xs font-mono font-semibold">
                          <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Inspección previa confirmada por el cliente</span>
                        </div>
                        <Button
                          type="button"
                          onClick={handleInProgress}
                          size="lg"
                          className="w-full whitespace-normal text-center h-auto min-h-12 py-2.5 flex-wrap"
                          disabled={isUpdating}
                        >
                          <Wrench className="h-5 w-5 shrink-0" aria-hidden="true" />
                          <span>{isUpdating ? "Actualizando..." : "Iniciar trabajo"}</span>
                          {!photos.during && (
                            <span className="text-[11px] opacity-90">(requiere foto)</span>
                          )}
                        </Button>
                      </div>
                    )
                  })()}

                {service.status === "in_progress" && (
                  <div className="space-y-2">
                    {confirmComplete && (
                      <div
                        role="alert"
                        className="flex items-center gap-3 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] rounded-none px-4 py-3"
                      >
                        <AlertTriangle
                          className="w-4 h-4 text-[#0B0B0D] dark:text-[#E9A100] shrink-0"
                          aria-hidden="true"
                        />
                        <p className="text-xs font-mono font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] flex-1">
                          ¿Confirmas que el trabajo está terminado?
                        </p>
                        <button
                          type="button"
                          onClick={() => setConfirmComplete(false)}
                          className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] hover:underline min-h-6 py-0.5 cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                    <Button
                      type="button"
                      onClick={handleComplete}
                      size="lg"
                      className="w-full whitespace-normal text-center h-auto min-h-12 py-2.5 flex-wrap"
                      disabled={isUpdating}
                    >
                      <CheckCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                      <span>
                        {isUpdating
                          ? "Completando..."
                          : confirmComplete
                            ? "Sí, marcar como completado"
                            : "Marcar como Completado"}
                      </span>
                      {!photos.after && (
                        <span className="text-[11px] opacity-90">(requiere foto)</span>
                      )}
                    </Button>
                  </div>
                )}

                {(service.status === "completed" || service.status === "confirmed") && (
                  <div className="p-3.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] text-center space-y-1">
                    <p className="text-xs font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Servicio Finalizado Exitosamente
                    </p>
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                      Gracias por tu labor técnica con KROVAL.
                    </p>
                  </div>
                )}
              </div>

              {/* 12. SECONDARY ACTIONS (Ajuste & Incidente) */}
              {["arrived", "in_progress"].includes(service.status) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <Button
                    type="button"
                    onClick={() => router.push(`/tecnicos/servicio/${service.id}/ajuste`)}
                    variant="outline"
                    size="sm"
                    className="w-full rounded-none text-xs whitespace-normal text-center h-auto min-h-10 py-2"
                  >
                    <ReceiptText className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Ajuste Monto</span>
                  </Button>

                  <Button
                    type="button"
                    onClick={() => router.push(`/tecnicos/servicio/${service.id}/incidente`)}
                    variant="outline"
                    size="sm"
                    className="w-full rounded-none border-[#64748B] hover:border-[#D91E36] text-xs whitespace-normal text-center h-auto min-h-10 py-2"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Reportar Incidente</span>
                  </Button>
                </div>
              )}

              {/* 13. WHATSAPP SUPPORT LINK */}
              <a
                href={`https://wa.me/573052156601?text=${encodeURIComponent(
                  `Hola, soy técnico y necesito soporte para el servicio #${service.id}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block pt-1 rounded-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <div className="p-3.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
                      <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-xs font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                        ¿Requieres Asistencia?
                      </p>
                      <p className="text-[10px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                        Canal directo con Soporte KROVAL
                      </p>
                    </div>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-[#334155] dark:text-[#CBD5E1] shrink-0"
                    aria-hidden="true"
                  />
                </div>
              </a>

              <p className="text-center text-[10px] text-[#334155] dark:text-[#CBD5E1] pt-1 pb-2 font-mono font-semibold">
                Técnico Certificado KROVAL · Soporte Operativo 24/7
              </p>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Cash Payment Modal (Radix Dialog) */}
      <Dialog open={showPaymentModal} onOpenChange={setShowPaymentModal}>
        <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          <DialogHeader className="shrink-0 p-5 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left">
            <div className="flex items-center gap-2.5">
              <Banknote className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
              <DialogTitle className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Confirmar Pago en Efectivo
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
              Ingresa el monto cobrado al cliente para registrarlo y habilitar la validación
              administrativa.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              void handleConfirmCashPayment()
            }}
            className="flex flex-col flex-1 min-h-0"
          >
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-3">
              <Label
                htmlFor="cash-payment-amount"
                className="text-xs font-mono font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Monto Recibido (COP)
              </Label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-[#334155] dark:text-[#CBD5E1]"
                >
                  $
                </span>
                <Input
                  id="cash-payment-amount"
                  type="text"
                  inputMode="numeric"
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="150000"
                  className="pl-8 pr-12 rounded-none font-mono font-bold text-base tabular-telemetry"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-[#334155] dark:text-[#CBD5E1]"
                >
                  COP
                </span>
              </div>
            </div>

            <div className="shrink-0 p-5 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col-reverse sm:flex-row gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowPaymentModal(false)}
                className="w-full sm:flex-1 rounded-none min-h-10"
                disabled={isSubmittingPayment}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isSubmittingPayment}
                className="w-full sm:flex-1 font-bold whitespace-normal text-center h-auto min-h-10 py-2"
              >
                {isSubmittingPayment ? (
                  <>
                    <Loader2
                      className="w-4 h-4 motion-safe:animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <span>Registrando...</span>
                  </>
                ) : (
                  <span>Confirmar Cobro</span>
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Zoom Photo Modal (Radix Dialog) */}
      <Dialog
        open={Boolean(previewPhotoUrl)}
        onOpenChange={(open) => {
          if (!open) setPreviewPhotoUrl(null)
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
          {previewPhotoUrl && (
            <div className="flex-1 overflow-y-auto overscroll-contain bg-[#0B0B0D]">
              <div className="aspect-[4/3] w-full bg-[#0B0B0D] flex items-center justify-center p-2">
                <img
                  src={previewPhotoUrl}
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

      {/* Client Chat Sheet */}
      {token && (
        <Sheet open={isChatOpen} onOpenChange={setIsChatOpen}>
          <SheetContent className="w-full sm:!max-w-md p-0 gap-0 flex flex-col z-50 rounded-none">
            <SheetHeader className="shrink-0 p-4 pr-14 border-b border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D]">
              <SheetTitle className="flex items-center gap-2 text-sm font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                <MessageSquare
                  className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]"
                  aria-hidden="true"
                />
                <span>Chat con el Cliente</span>
              </SheetTitle>
              <SheetDescription className="sr-only">
                Conversación en tiempo real con el cliente asignado al servicio.
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-hidden">
              <ServiceChat serviceId={service.id} />
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}

export default function TechnicianServicePage() {
  return (
    <ProtectedRoute allowedRoles={["technician", "reaction_team"]}>
      <main className="fixed inset-x-0 top-14 lg:top-16 bottom-0 w-full h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-4rem)] overflow-hidden bg-[#D8DEE9] dark:bg-[#0B0B0D]">
        <TechnicianServiceContent />
      </main>
    </ProtectedRoute>
  )
}
