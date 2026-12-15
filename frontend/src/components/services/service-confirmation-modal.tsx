"use client"

import React, { useState } from "react"
import {
  X,
  Check,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Shield,
  Star,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  Banknote,
  CreditCard,
} from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
import { fetchWithAuth } from "@/lib/api"
import { INSPECTION_CATEGORIES } from "@/components/technician/vehicle-inspection-modal"

interface InspectionItemRecord {
  status?: string
  notes?: string
}

interface VehicleInspectionData {
  client_confirmed?: boolean
  client_confirmed_at?: string
  vehicle_km?: number | string
  general_notes?: string
  categories?: Record<string, Record<string, InspectionItemRecord>>
}

interface ConfirmationService {
  id: string
  title?: string
  vehicle_model?: string
  vehicle_plate?: string
  payment_method?: string
  technician?: {
    full_name?: string
  }
  service_metadata?: {
    vehicle_inspection?: VehicleInspectionData
    [key: string]: unknown
  }
}

interface ServiceConfirmationModalProps {
  isOpen: boolean
  onClose: () => void
  mode: "inspection" | "completion"
  service: ConfirmationService
  token?: string
  onSuccess: (updatedService?: any) => void
}

const RATING_TEXTS: Record<number, string> = {
  5: "5/5 — Excelente servicio",
  4: "4/5 — Muy buen servicio",
  3: "3/5 — Servicio aceptable",
  2: "2/5 — Regular, con aspectos por mejorar",
  1: "1/5 — Insatisfecho con el servicio",
}

export function ServiceConfirmationModal({
  isOpen,
  onClose,
  mode,
  service,
  onSuccess,
}: ServiceConfirmationModalProps) {
  const [expandedCategory, setExpandedCategory] = useState<string>("luces")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  const [rating, setRating] = useState<number>(5)
  const [hoverRating, setHoverRating] = useState<number>(0)
  const [comment, setComment] = useState<string>("")
  const [paymentMethod, setPaymentMethod] = useState<string>(service?.payment_method || "cash")

  if (!service) return null

  const inspection = service.service_metadata?.vehicle_inspection

  const handleConfirmInspection = async () => {
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      const res = await fetchWithAuth(`/services/${service.id}/inspection/confirm`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "Error al confirmar la inspección")
      }

      toast({
        title: "Inspección confirmada",
        description: "Has autorizado el inicio del servicio con el estado documentado.",
      })
      onSuccess()
      onClose()
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "No se pudo confirmar la inspección."
      setSubmitError(message)
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleConfirmCompletion = async () => {
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      const res = await fetchWithAuth(`/services/${service.id}/confirm`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          rating,
          comment: comment.trim() || undefined,
          payment_method: paymentMethod,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "Error al confirmar la conformidad")
      }

      const updated = await res.json()
      toast({
        title: "Servicio confirmado y calificado",
        description: "Gracias por calificar la labor de nuestro técnico.",
      })
      onSuccess(updated)
      onClose()
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "No se pudo confirmar la conformidad."
      setSubmitError(message)
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  let badCount = 0
  let regularCount = 0
  let goodCount = 0
  if (inspection?.categories) {
    Object.values(inspection.categories).forEach((cat) => {
      Object.values(cat).forEach((item) => {
        if (item.status === "bad") badCount++
        else if (item.status === "regular") regularCount++
        else goodCount++
      })
    })
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-xl p-0 gap-0 max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <DialogHeader className="shrink-0 p-4 sm:p-5 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex-row items-center justify-between gap-3 space-y-0 text-left">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
              {mode === "inspection" ? (
                <Shield className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Star className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <DialogTitle className="font-display text-base sm:text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                {mode === "inspection"
                  ? "Inspección Previa de tu Vehículo"
                  : "Confirmar Conformidad del Servicio"}
              </DialogTitle>
              <DialogDescription className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] truncate tabular-telemetry">
                {service.vehicle_model || service.title}
                {service.vehicle_plate ? ` • ${service.vehicle_plate.toUpperCase()}` : ""}
              </DialogDescription>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Cerrar diálogo"
            className="h-8 w-8 rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] disabled:opacity-50"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </DialogHeader>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          {mode === "inspection" ? (
            <>
              <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-3 flex items-start gap-2.5">
                <ShieldCheck
                  className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                  <p className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Revisión de Seguridad Pre-Servicio
                  </p>
                  El técnico documentó el estado actual de tu vehículo antes de intervenirlo. Verifica que las observaciones correspondan con la realidad.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-mono text-[#334155] dark:text-[#CBD5E1]">
                  Estado verificado:
                </span>
                <Badge variant="secondary" className="tabular-telemetry">
                  {goodCount} Buenos
                </Badge>
                {regularCount > 0 && (
                  <Badge variant="amber" className="tabular-telemetry">
                    {regularCount} Regulares
                  </Badge>
                )}
                {badCount > 0 && (
                  <Badge variant="destructive" className="tabular-telemetry">
                    {badCount} Malos
                  </Badge>
                )}
              </div>

              {inspection?.vehicle_km && (
                <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3 text-xs flex justify-between">
                  <span className="text-[#334155] dark:text-[#CBD5E1] font-medium">
                    Kilometraje registrado:
                  </span>
                  <span className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                    {inspection.vehicle_km} km
                  </span>
                </div>
              )}

              <div className="space-y-2">
                {INSPECTION_CATEGORIES.map((category) => {
                  const isExpanded = expandedCategory === category.id
                  const CatIcon = category.icon
                  const catData = inspection?.categories?.[category.id] || {}

                  const issuesInCat = category.items.filter((it) => {
                    const itemData = catData[it.key]
                    return itemData?.status === "regular" || itemData?.status === "bad"
                  })

                  return (
                    <div
                      key={category.id}
                      className="border border-[#64748B] rounded-none overflow-hidden bg-[#FFFFFF] dark:bg-[#16181D]"
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedCategory(isExpanded ? "" : category.id)}
                        className="w-full flex items-center justify-between p-3 hover:bg-[#E8ECF4] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none text-left cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-6 h-6 rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
                            <CatIcon className="w-3.5 h-3.5" aria-hidden="true" />
                          </div>
                          <span className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {category.title}
                          </span>
                          {issuesInCat.length > 0 && (
                            <Badge variant="amber" className="tabular-telemetry">
                              {issuesInCat.length} observación{issuesInCat.length > 1 ? "es" : ""}
                            </Badge>
                          )}
                        </div>
                        {isExpanded ? (
                          <ChevronUp
                            className="w-4 h-4 text-[#334155] dark:text-[#CBD5E1] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <ChevronDown
                            className="w-4 h-4 text-[#334155] dark:text-[#CBD5E1] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>

                      {isExpanded && (
                        <div className="p-3 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] space-y-1.5">
                          {category.items.map((item) => {
                            const itemData = catData[item.key] || { status: "good", notes: "" }
                            const isBad = itemData.status === "bad"
                            const isRegular = itemData.status === "regular"

                            return (
                              <div
                                key={item.key}
                                className="flex items-center justify-between p-1.5 text-xs gap-2"
                              >
                                <span className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                                  {item.label}
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  {itemData.notes && (
                                    <span className="text-[11px] text-[#334155] dark:text-[#CBD5E1] italic truncate max-w-[150px]">
                                      &ldquo;{itemData.notes}&rdquo;
                                    </span>
                                  )}
                                  <Badge
                                    variant={
                                      isBad ? "destructive" : isRegular ? "amber" : "secondary"
                                    }
                                  >
                                    {isBad ? "Malo" : isRegular ? "Regular" : "Bueno"}
                                  </Badge>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {inspection?.general_notes && (
                <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3 text-xs space-y-1">
                  <span className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] block">
                    Observaciones del Técnico:
                  </span>
                  <p className="text-[#334155] dark:text-[#CBD5E1] italic">
                    &ldquo;{inspection.general_notes}&rdquo;
                  </p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="text-center py-2 space-y-2">
                <div className="w-12 h-12 rounded-none bg-[#E9A100] text-[#0B0B0D] border-[1.5px] border-[#0B0B0D] flex items-center justify-center mx-auto">
                  <Star className="w-6 h-6 fill-current" aria-hidden="true" />
                </div>
                <h3 className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  ¿Cómo calificarías el servicio?
                </h3>
                <p className="text-xs text-[#334155] dark:text-[#CBD5E1] max-w-sm mx-auto">
                  {service.technician?.full_name
                    ? `El técnico ${service.technician.full_name} ha completado el servicio.`
                    : "El técnico ha completado el servicio."}{" "}
                  Tu evaluación respalda la calidad operativa de KROVAL.
                </p>
              </div>

              <div
                role="group"
                aria-label="Calificación en estrellas"
                className="flex items-center justify-center gap-2 py-2"
              >
                {[1, 2, 3, 4, 5].map((starVal) => {
                  const active = (hoverRating || rating) >= starVal
                  return (
                    <button
                      key={starVal}
                      type="button"
                      aria-label={`Calificar con ${starVal} ${starVal === 1 ? "estrella" : "estrellas"}`}
                      aria-pressed={rating === starVal}
                      onMouseEnter={() => setHoverRating(starVal)}
                      onMouseLeave={() => setHoverRating(0)}
                      onClick={() => setRating(starVal)}
                      className={`w-11 h-11 rounded-none border flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                        active
                          ? "bg-[#E9A100] text-[#0B0B0D] border-[1.5px] border-[#0B0B0D]"
                          : "bg-[#E8ECF4] dark:bg-[#121317] text-[#334155] dark:text-[#CBD5E1] border-[#64748B] hover:bg-[#C8D0DF] dark:hover:bg-[#232429]"
                      }`}
                    >
                      <Star
                        className={`w-5 h-5 ${active ? "fill-current" : ""}`}
                        aria-hidden="true"
                      />
                    </button>
                  )
                })}
              </div>

              <div className="flex justify-center">
                <Badge variant="amber" className="tabular-telemetry">
                  {RATING_TEXTS[rating]}
                </Badge>
              </div>

              <div className="space-y-1.5 pt-2">
                <Label
                  htmlFor="confirmation-comment"
                  className="text-xs font-mono uppercase tracking-[0.06em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Comentario u opinión (opcional)
                </Label>
                <Textarea
                  id="confirmation-comment"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Cuéntanos los detalles de tu experiencia, puntualidad o profesionalismo del técnico..."
                  className="rounded-none text-xs"
                />
              </div>

              <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3 space-y-2">
                <span
                  id="confirmation-payment-label"
                  className="block text-xs font-mono uppercase tracking-[0.06em] font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Método de Pago
                </span>
                <div
                  role="group"
                  aria-labelledby="confirmation-payment-label"
                  className="grid grid-cols-2 gap-2"
                >
                  <button
                    type="button"
                    aria-pressed={paymentMethod === "cash"}
                    onClick={() => setPaymentMethod("cash")}
                    className={`p-2.5 rounded-none border text-xs font-semibold flex items-center justify-center gap-2 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                      paymentMethod === "cash"
                        ? "bg-[#16181D] text-[#FFFFFF] border-[#0B0B0D] border-l-[3px] border-l-[#5A29E4] dark:bg-[#232429] dark:text-[#E2E8F0] dark:border-[#E2E8F0] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                        : "bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429]"
                    }`}
                  >
                    <Banknote className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Efectivo al Técnico</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={paymentMethod === "online"}
                    onClick={() => setPaymentMethod("online")}
                    className={`p-2.5 rounded-none border text-xs font-semibold flex items-center justify-center gap-2 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                      paymentMethod === "online"
                        ? "bg-[#16181D] text-[#FFFFFF] border-[#0B0B0D] border-l-[3px] border-l-[#5A29E4] dark:bg-[#232429] dark:text-[#E2E8F0] dark:border-[#E2E8F0] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                        : "bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429]"
                    }`}
                  >
                    <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Pago en Línea / Wompi</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 p-4 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] space-y-3">
          {submitError && (
            <div className="flex items-start gap-2 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
              <AlertCircle className="w-4 h-4 text-[#D91E36] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={onClose}
              className="flex-1"
              disabled={isSubmitting}
            >
              Cerrar
            </Button>

            {mode === "inspection" ? (
              <Button
                onClick={handleConfirmInspection}
                disabled={isSubmitting}
                className="flex-1"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" />
                    <span>Confirmando...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>Confirmar Estado</span>
                  </>
                )}
              </Button>
            ) : (
              <Button
                onClick={handleConfirmCompletion}
                disabled={isSubmitting}
                className="flex-1"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" />
                    <span>Enviando...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Confirmar Conformidad</span>
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
