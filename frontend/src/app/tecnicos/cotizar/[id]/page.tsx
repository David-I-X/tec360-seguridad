"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  ArrowLeft,
  Send,
  Loader2,
  DollarSign,
  FileText,
  Clock,
  AlertCircle,
  Shield,
  Car,
  Wrench,
  Truck,
  MapPin,
  Calendar,
  Camera,
  MessageSquare,
} from "lucide-react"
import { motion, useReducedMotion } from "framer-motion"

import { ProtectedRoute } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import { createQuotation, QuotationCreate } from "@/lib/quotations"
import { getCourseOnboardingStatus, CourseOnboardingStatus, getServiceById } from "@/lib/api"
import { BasicCoursesModal } from "@/components/technician/BasicCoursesModal"
import { getImageUrl } from "@/lib/utils"
import { getClientObservations, isQuickMechanicsService } from "@/lib/service-utils"

interface ServiceInfo {
  id: string
  title: string
  description?: string | null
  client_notes?: string | null
  service_type: string
  service_address: string
  service_city?: string | null
  scheduled_date?: string | null
  client_name?: string | null
  client?: { full_name?: string | null } | null
  vehicle_plate?: string | null
  vehicle_model?: string | null
  vehicle_type?: string | null
  vehicle_photo_url?: string | null
  estimated_price?: number | null
  service_metadata?: {
    supplies_provider?: string
    supplies_notes?: string
    [key: string]: unknown
  } | null
}

export function QuotationFormContent() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const shouldReduceMotion = useReducedMotion()
  const serviceId = (params?.id as string) || ""

  const [service, setService] = useState<ServiceInfo | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [courseStatus, setCourseStatus] = useState<CourseOnboardingStatus | null>(null)
  const [showCourseGateModal, setShowCourseGateModal] = useState(false)
  const [zoomPhotoUrl, setZoomPhotoUrl] = useState<string | null>(null)

  const [amount, setAmount] = useState("")
  const [description, setDescription] = useState("")
  const [expiresIn, setExpiresIn] = useState<number | undefined>(48)

  useEffect(() => {
    getCourseOnboardingStatus()
      .then((st) => {
        setCourseStatus(st)
        if (!st.can_operate) {
          setShowCourseGateModal(true)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    async function fetchService() {
      if (!serviceId) {
        setService(null)
        setIsLoading(false)
        return
      }
      try {
        const data = await getServiceById(serviceId)
        setService(data || null)
      } catch (err: unknown) {
        console.error("Error loading service for quotation form:", err)
        setService(null)
      } finally {
        setIsLoading(false)
      }
    }

    fetchService()
  }, [serviceId])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (courseStatus && !courseStatus.can_operate) {
      setShowCourseGateModal(true)
      return
    }

    const numAmount = parseFloat(amount.replace(/[^0-9]/g, ""))
    if (isNaN(numAmount) || numAmount <= 0) {
      toast({
        title: "Error en monto",
        description: "Ingresa un monto válido en pesos colombianos",
        variant: "destructive",
      })
      return
    }

    if (description.trim().length < 10) {
      toast({
        title: "Detalle insuficiente",
        description: "La propuesta debe detallar el desglose con al menos 10 caracteres",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)
    try {
      const data: QuotationCreate = {
        amount: numAmount,
        description: description.trim(),
        expires_in_hours: expiresIn,
      }

      const token =
        typeof window !== "undefined" ? localStorage.getItem("access_token") : null
      if (token) {
        await createQuotation(serviceId, data)
      }

      toast({
        title: "Cotización enviada exitosamente",
        description: `El cliente ha recibido tu propuesta por $${numAmount.toLocaleString("es-CO")} COP.`,
      })

      router.push("/tecnicos/mis-cotizaciones")
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al procesar la propuesta"
      if (message.includes("COURSE_REQUIRED")) {
        setShowCourseGateModal(true)
        return
      }
      const isCreditError =
        /cr[eé]ditos insuficientes|saldo insuficiente|cupo individual insuficiente/i.test(
          message
        )
      toast({
        title: isCreditError ? "Créditos insuficientes" : "Error al enviar",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const formatAmount = (value: string) => {
    const num = value.replace(/[^0-9]/g, "")
    return num ? parseInt(num, 10).toLocaleString("es-CO") : ""
  }

  if (isLoading) {
    return (
      <div
        className="flex flex-col items-center justify-center min-h-[360px] gap-3"
        role="status"
        aria-live="polite"
      >
        <h1 className="sr-only">Enviar Cotización Técnica</h1>
        <Loader2
          className="h-8 w-8 motion-safe:animate-spin text-[#0B0B0D] dark:text-[#E2E8F0]"
          aria-hidden="true"
        />
        <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
          Cargando expediente de servicio...
        </span>
      </div>
    )
  }

  if (!service) {
    return (
      <div className="p-12 text-center rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] space-y-4">
        <AlertCircle className="h-10 w-10 text-[#D91E36] mx-auto" aria-hidden="true" />
        <h1 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
          Servicio no disponible
        </h1>
        <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">
          No pudimos cargar el expediente de este servicio o ya no está activo.
        </p>
        <Button onClick={() => router.push("/tecnicos/trabajos")}>Volver a Trabajos</Button>
      </div>
    )
  }

  const currentService = service
  const isMechanics = isQuickMechanicsService(currentService)
  const observations = getClientObservations(currentService)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3 pb-4 border-b border-[#64748B]">
        <Button
          variant="outline"
          size="icon"
          onClick={() => router.back()}
          aria-label="Volver"
          className="rounded-none shrink-0 mt-0.5"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Button>
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#334155] dark:text-[#CBD5E1]">
            KROVAL // COTIZACIÓN DIRECTA
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-0.5">
            <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
              Enviar Cotización Técnica
            </h1>
            <Badge variant="default">Presupuesto Vinculante</Badge>
          </div>
          <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] mt-1 tabular-telemetry">
            Propuesta económica y alcance técnico para el servicio #
            {currentService.id.substring(0, 10)}
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Service Details Card */}
        <div className="lg:col-span-5 space-y-4">
          <div
            className={`p-6 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] space-y-4 ${
              isMechanics
                ? "border-l-[#E9A100] dark:border-l-[#E9A100]"
                : "border-l-[#5A29E4] dark:border-l-[#5A29E4]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                Detalle de la Solicitud
              </span>
              <Badge variant={isMechanics ? "amber" : "default"}>
                {isMechanics ? "MECÁNICA EXPRESS" : "SERVICIO TÉCNICO"}
              </Badge>
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] leading-snug">
                {currentService.title}
              </h2>
              {(currentService.vehicle_model || currentService.vehicle_plate) && (
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-1 rounded-none border border-[#64748B] tabular-telemetry">
                    <Car className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {currentService.vehicle_model ? `${currentService.vehicle_model} · ` : ""}
                      <strong className="font-mono">
                        {currentService.vehicle_plate || "SIN PLACA"}
                      </strong>
                    </span>
                  </span>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#64748B] space-y-3 text-xs text-[#334155] dark:text-[#CBD5E1]">
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-[#D91E36] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <span className="text-[#334155] dark:text-[#CBD5E1] block text-[11px] font-mono uppercase">
                    Ubicación de atención
                  </span>
                  <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-semibold">
                    {currentService.service_address}
                    {currentService.service_city ? `, ${currentService.service_city}` : ""}
                  </span>
                </div>
              </div>

              {currentService.scheduled_date && (
                <div className="flex items-start gap-2">
                  <Calendar
                    className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="text-[#334155] dark:text-[#CBD5E1] block text-[11px] font-mono uppercase">
                      Fecha y hora programada
                    </span>
                    <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-semibold capitalize tabular-telemetry">
                      {format(new Date(currentService.scheduled_date), "EEEE d 'de' MMMM · h:mm a", {
                        locale: es,
                      })}
                    </span>
                  </div>
                </div>
              )}

              {(currentService.client?.full_name || currentService.client_name) && (
                <div>
                  <span className="text-[#334155] dark:text-[#CBD5E1] block text-[11px] font-mono uppercase">
                    Cliente
                  </span>
                  <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-semibold">
                    {currentService.client?.full_name || currentService.client_name}
                  </span>
                </div>
              )}

              {/* Prominent Client Observations */}
              <div className="p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-1.5">
                <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Observaciones y falla reportada</span>
                </span>
                <p className="text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed text-sm font-medium whitespace-pre-wrap">
                  {observations.primary || "El cliente no dejó observaciones adicionales."}
                </p>
                {observations.notes && (
                  <p className="text-[#334155] dark:text-[#CBD5E1] text-xs pt-1.5 border-t border-[#64748B]">
                    Nota adicional: {observations.notes}
                  </p>
                )}
              </div>

              {/* Supplies Info */}
              {currentService.service_metadata?.supplies_provider && (
                <div className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-xs space-y-1">
                  <span className="text-[#334155] dark:text-[#CBD5E1] block text-[10px] font-mono uppercase font-bold">
                    Repuestos / Insumos
                  </span>
                  <p className="text-[#0B0B0D] dark:text-[#E2E8F0] font-semibold flex items-center gap-1.5">
                    {currentService.service_metadata.supplies_provider === "client" ? (
                      <>
                        <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>El cliente suministra el repuesto / dispositivo</span>
                      </>
                    ) : (
                      <>
                        <Truck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Técnico debe suministrar el repuesto / dispositivo</span>
                      </>
                    )}
                  </p>
                  {currentService.service_metadata.supplies_notes && (
                    <p className="text-[#334155] dark:text-[#CBD5E1] text-[11px]">
                      Ref: {currentService.service_metadata.supplies_notes}
                    </p>
                  )}
                </div>
              )}

              {/* Client Uploaded Photo */}
              {currentService.vehicle_photo_url &&
                (() => {
                  const photoUrl = getImageUrl(currentService.vehicle_photo_url)
                  if (!photoUrl) return null
                  return (
                    <div className="space-y-1.5">
                      <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.06em] font-bold text-[#334155] dark:text-[#CBD5E1]">
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Foto enviada por el cliente (clic para ampliar)</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setZoomPhotoUrl(photoUrl)}
                        className="group relative w-full h-44 rounded-none overflow-hidden border border-[#64748B] cursor-pointer bg-[#0B0B0D] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      >
                        <img
                          src={photoUrl}
                          alt="Foto del vehículo enviada por el cliente"
                          width={640}
                          height={176}
                          className="w-full h-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-[1.02] motion-reduce:group-hover:scale-100"
                        />
                      </button>
                    </div>
                  )
                })()}
            </div>

            {/* Escrow Custody Assurance Notice */}
            <div className="p-4 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-xs space-y-1.5">
              <div className="flex items-center gap-2 font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                <Shield className="h-4 w-4 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                <span>Custodia Escrow KROVAL</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#334155] dark:text-[#CBD5E1]">
                Cuando el cliente acepte tu presupuesto, los fondos quedan retenidos en garantía Escrow y se liberan tras confirmar el trabajo en sitio.
              </p>
            </div>
          </div>
        </div>

        {/* Quotation Form */}
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
          className="lg:col-span-7"
        >
          <div className="p-6 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
            <form
              onSubmit={handleSubmit}
              className="space-y-5"
              aria-labelledby="quotation-form-heading"
            >
              <h2 id="quotation-form-heading" className="sr-only">
                Formulario de cotización técnica
              </h2>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label
                    htmlFor="quote-amount"
                    className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    <DollarSign className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Monto Total del Presupuesto (COP) *</span>
                  </Label>
                  <span
                    id="quote-commission-note"
                    className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]"
                  >
                    Comisión plataforma 10%
                  </span>
                </div>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#334155] dark:text-[#CBD5E1] font-mono text-base font-bold"
                  >
                    $
                  </span>
                  <Input
                    id="quote-amount"
                    name="amount"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={amount}
                    onChange={(e) => setAmount(formatAmount(e.target.value))}
                    placeholder="480.000"
                    aria-describedby="quote-commission-note"
                    className="pl-8 pr-14 h-12 rounded-none font-mono text-xl font-bold tabular-telemetry"
                    required
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[#334155] dark:text-[#CBD5E1] font-mono text-xs font-bold"
                  >
                    COP
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="quote-description"
                  className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Desglose de Mano de Obra, Repuestos y Viáticos *</span>
                </Label>
                <Textarea
                  id="quote-description"
                  name="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Detalla los costos:&#10;- Mano de obra técnica: $X&#10;- Materiales/Accesorios: $Y&#10;- Viáticos o desplazamiento: $Z"
                  rows={6}
                  aria-describedby="quote-desc-help"
                  className="rounded-none text-xs leading-relaxed"
                  required
                  minLength={10}
                />
                <div className="flex justify-between items-center text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                  <span id="quote-desc-help">Mínimo 10 caracteres explicativos</span>
                  <span className="tabular-telemetry">{description.length} caracteres</span>
                </div>
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="quote-expires"
                  className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Vigencia de la Oferta</span>
                </Label>
                <select
                  id="quote-expires"
                  name="expires_in_hours"
                  value={expiresIn || ""}
                  onChange={(e) =>
                    setExpiresIn(e.target.value ? parseInt(e.target.value, 10) : undefined)
                  }
                  className="neu-inset-light dark:neu-inset-dark w-full h-11 rounded-none px-3 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]" value="24">
                    24 horas (Recomendado para servicios urgentes)
                  </option>
                  <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]" value="48">
                    48 horas (Estándar)
                  </option>
                  <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]" value="72">
                    72 horas (3 días)
                  </option>
                  <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]" value="168">
                    7 días (1 semana)
                  </option>
                </select>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isSubmitting}
                className="w-full mt-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                    <span>Transmitiendo cotización...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Emitir Cotización Vinculante</span>
                  </>
                )}
              </Button>
            </form>
          </div>
        </motion.div>
      </div>

      <BasicCoursesModal
        isOpen={showCourseGateModal}
        onClose={() => setShowCourseGateModal(false)}
        onDismissForever={() => setShowCourseGateModal(false)}
        mode="gate"
        pendingCourseSlug={courseStatus?.pending_courses?.[0]?.slug}
        pendingCourseTitle={courseStatus?.pending_courses?.[0]?.title}
      />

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
              Vista ampliada de la fotografía adjuntada en la solicitud de servicio.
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

export default function QuotationPage() {
  return (
    <ProtectedRoute allowedRoles={["technician", "reaction_team"]}>
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <main className="max-w-4xl mx-auto">
          <QuotationFormContent />
        </main>
      </div>
    </ProtectedRoute>
  )
}
