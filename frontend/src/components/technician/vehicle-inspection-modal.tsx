"use client"

import React, { useState, useEffect } from "react"
import { motion, useReducedMotion } from "framer-motion"
import type { LucideIcon } from "lucide-react"
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Car,
  Lightbulb,
  Shield,
  Disc,
  Gauge,
  Send,
  Loader2,
  Clock,
  CheckCircle2,
  Search,
  Wrench,
} from "lucide-react"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
import { fetchWithAuth } from "@/lib/api"

export interface InspectionCategoryDef {
  id: string
  title: string
  icon: LucideIcon
  items: { key: string; label: string }[]
}

export const INSPECTION_CATEGORIES: InspectionCategoryDef[] = [
  {
    id: "luces",
    title: "Sistema de Luces",
    icon: Lightbulb,
    items: [
      { key: "estacionamiento", label: "Estacionamiento" },
      { key: "bajas", label: "Luces Bajas" },
      { key: "altas", label: "Luces Altas" },
      { key: "freno", label: "Luz de Freno (3ª luz)" },
      { key: "marcha_atras", label: "Marcha Atrás" },
      { key: "viraje", label: "Direccionales / Viraje" },
      { key: "emergencia", label: "Luces de Emergencia" },
      { key: "patente", label: "Luz de Placa / Patente" },
    ],
  },
  {
    id: "frenos",
    title: "Sistema de Frenos",
    icon: Shield,
    items: [
      { key: "freno_mano", label: "Freno de Mano" },
      { key: "freno_pedal", label: "Pedal de Freno" },
    ],
  },
  {
    id: "neumaticos",
    title: "Neumáticos",
    icon: Disc,
    items: [
      { key: "delantero_der", label: "Delantero Derecho" },
      { key: "delantero_izq", label: "Delantero Izquierdo" },
      { key: "trasero_der", label: "Trasero Derecho" },
      { key: "trasero_izq", label: "Trasero Izquierdo" },
      { key: "repuesto", label: "Llanta de Repuesto" },
    ],
  },
  {
    id: "carroceria",
    title: "Carrocería y Vidrios",
    icon: Car,
    items: [
      { key: "parabrisas", label: "Parabrisas y Vidrios" },
      { key: "retrovisores", label: "Espejos Retrovisores" },
      { key: "latoneria", label: "Pintura / Rayones Previos" },
      { key: "parachoques", label: "Parachoques / Bómper" },
    ],
  },
  {
    id: "interior",
    title: "Interior y Tablero",
    icon: Gauge,
    items: [
      { key: "tablero", label: "Tablero / Testigos encendidos" },
      { key: "tapiceria", label: "Tapicería y Asientos" },
      { key: "radio", label: "Radio / Pantalla" },
    ],
  },
]

export type ItemStatus = "good" | "regular" | "bad"

export interface InspectionDataState {
  [catId: string]: {
    [itemKey: string]: {
      status: ItemStatus
      notes: string
    }
  }
}

export interface VehicleInspectionPayload {
  vehicle_km?: string | number
  general_notes?: string
  categories?: InspectionDataState
  client_confirmed?: boolean
  client_confirmed_at?: string
  inspected_at?: string
  [key: string]: unknown
}

interface VehicleInspectionModalProps {
  isOpen: boolean
  onClose: () => void
  serviceId: string
  serviceStatus?: string
  vehicleModel?: string
  vehiclePlate?: string
  existingInspection?: VehicleInspectionPayload | null
  onInspectionConfirmed: () => void
  onInspectionSubmitted?: (inspection: VehicleInspectionPayload) => void
  token?: string
}

export function VehicleInspectionModal({
  isOpen,
  onClose,
  serviceId,
  serviceStatus,
  vehicleModel,
  vehiclePlate,
  existingInspection,
  onInspectionConfirmed,
  onInspectionSubmitted,
}: VehicleInspectionModalProps) {
  const shouldReduceMotion = useReducedMotion()

  const [categoriesState, setCategoriesState] = useState<InspectionDataState>(() => {
    if (existingInspection?.categories) {
      return existingInspection.categories
    }
    const initial: InspectionDataState = {}
    INSPECTION_CATEGORIES.forEach((cat) => {
      initial[cat.id] = {}
      cat.items.forEach((item) => {
        initial[cat.id][item.key] = { status: "good", notes: "" }
      })
    })
    return initial
  })

  const [vehicleKm, setVehicleKm] = useState<string>(
    existingInspection?.vehicle_km !== undefined ? String(existingInspection.vehicle_km) : ""
  )
  const [generalNotes, setGeneralNotes] = useState<string>(
    existingInspection?.general_notes || ""
  )
  const [expandedCategory, setExpandedCategory] = useState<string>(INSPECTION_CATEGORIES[0].id)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [isSubmitted, setIsSubmitted] = useState(Boolean(existingInspection))
  const [isClientConfirmed, setIsClientConfirmed] = useState(
    Boolean(existingInspection?.client_confirmed)
  )
  const [elapsedMinutes, setElapsedMinutes] = useState(0)

  useEffect(() => {
    if (existingInspection) {
      setIsSubmitted(true)
      if (existingInspection.client_confirmed) {
        setIsClientConfirmed(true)
      }
      if (existingInspection.categories) {
        setCategoriesState(existingInspection.categories)
      }
    }
  }, [existingInspection])

  useEffect(() => {
    if (!isSubmitted || isClientConfirmed) return
    const timer = setInterval(() => {
      setElapsedMinutes((prev) => prev + 1)
    }, 60000)
    return () => clearInterval(timer)
  }, [isSubmitted, isClientConfirmed])

  const handleSetStatus = (catId: string, itemKey: string, status: ItemStatus) => {
    setCategoriesState((prev) => ({
      ...prev,
      [catId]: {
        ...prev[catId],
        [itemKey]: {
          ...prev[catId]?.[itemKey],
          status,
          notes: prev[catId]?.[itemKey]?.notes || "",
        },
      },
    }))
  }

  const handleSetNote = (catId: string, itemKey: string, note: string) => {
    setCategoriesState((prev) => ({
      ...prev,
      [catId]: {
        ...prev[catId],
        [itemKey]: {
          ...prev[catId]?.[itemKey],
          notes: note,
        },
      },
    }))
  }

  const isArrivalRequired = Boolean(
    serviceStatus && !["arrived", "in_progress"].includes(serviceStatus)
  )

  const handleSubmitInspection = async () => {
    if (isArrivalRequired) {
      const msg = "Debes marcar 'He llegado al lugar' antes de enviar la inspección previa."
      setSubmitError(msg)
      toast({ title: "Acción requerida", description: msg, variant: "destructive" })
      return
    }
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      const res = await fetchWithAuth(`/services/${serviceId}/inspection`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vehicle_km: vehicleKm.trim() || undefined,
          general_notes: generalNotes.trim() || undefined,
          categories: categoriesState,
        }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        const detail = Array.isArray(err?.detail)
          ? err.detail.map((e: { msg?: string }) => e.msg || JSON.stringify(e)).join(", ")
          : err?.detail
        throw new Error(detail || "Error al enviar la inspección")
      }

      const data = await res.json().catch(() => ({}))
      setIsSubmitted(true)
      if (data?.inspection) {
        onInspectionSubmitted?.(data.inspection)
      }
      toast({
        title: "Inspección enviada al cliente",
        description: "Se envió una copia a la pantalla del cliente para su confirmación.",
      })
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "No se pudo enviar la inspección. Intenta nuevamente."
      setSubmitError(message)
      toast({
        title: "Error al enviar inspección",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const totalItems = INSPECTION_CATEGORIES.reduce((acc, cat) => acc + cat.items.length, 0)
  let badCount = 0
  let regularCount = 0
  Object.values(categoriesState).forEach((cat) => {
    Object.values(cat).forEach((item) => {
      if (item.status === "bad") badCount++
      if (item.status === "regular") regularCount++
    })
  })

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="shrink-0 p-4 sm:p-5 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left">
          <div className="flex flex-wrap items-center gap-2">
            <Search className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            <DialogTitle className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
              Inspección de Vehículo
            </DialogTitle>
            <Badge variant="default">Pre-Servicio</Badge>
          </div>
          <DialogDescription className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
            {vehicleModel || "Vehículo"}
            {vehiclePlate ? ` · Placa: ${vehiclePlate.toUpperCase()}` : ""}
          </DialogDescription>
        </DialogHeader>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4">
          {isSubmitted ? (
            <div className="py-6 px-4 text-center space-y-5">
              {isClientConfirmed ? (
                <motion.div
                  initial={shouldReduceMotion ? false : { scale: 0.96, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={shouldReduceMotion ? { duration: 0 } : undefined}
                  className="space-y-4"
                >
                  <div className="w-14 h-14 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Inspección Confirmada por el Cliente
                    </h2>
                    <p className="text-sm font-sans text-[#334155] dark:text-[#CBD5E1] mt-1 max-w-md mx-auto">
                      El cliente revisó y aceptó el registro del estado de su vehículo. Ya estás
                      habilitado para comenzar el trabajo.
                    </p>
                  </div>
                  <div className="pt-2">
                    <Button
                      type="button"
                      onClick={() => {
                        onInspectionConfirmed()
                        onClose()
                      }}
                      size="lg"
                      className="w-full sm:w-auto px-4 sm:px-8 whitespace-normal text-center h-auto min-h-12 py-2"
                    >
                      <Wrench className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Iniciar Trabajo Ahora</span>
                    </Button>
                  </div>
                </motion.div>
              ) : (
                <div className="space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center">
                    <Clock className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Esperando confirmación del cliente
                    </h2>
                    <p className="text-sm font-sans text-[#334155] dark:text-[#CBD5E1] mt-1 max-w-md mx-auto">
                      Se envió una copia en tiempo real a la pantalla del cliente. Tan pronto como
                      presione <strong>&ldquo;Confirmar&rdquo;</strong>, podrás comenzar.
                    </p>
                  </div>

                  <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3.5 max-w-md mx-auto text-xs font-mono text-[#334155] dark:text-[#CBD5E1] space-y-1.5">
                    <div className="flex justify-between font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                      <span>Tiempo transcurrido:</span>
                      <span>{elapsedMinutes} min</span>
                    </div>
                    <p className="text-[11px] text-left leading-relaxed">
                      Si el cliente no confirma en 15 minutos, podrás iniciar el trabajo
                      automáticamente por protocolo de seguridad KROVAL.
                    </p>
                  </div>

                  {elapsedMinutes >= 15 && (
                    <Button
                      type="button"
                      onClick={() => {
                        onInspectionConfirmed()
                        onClose()
                      }}
                      variant="outline"
                      className="w-full sm:w-auto rounded-none whitespace-normal text-center h-auto min-h-10 py-2"
                    >
                      Continuar por Timeout (15 min)
                    </Button>
                  )}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Instructions Banner */}
              <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-3 flex items-start gap-2.5">
                <AlertCircle
                  className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs font-sans text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                  Revisa el vehículo antes de iniciar. Por defecto todos los ítems están marcados
                  como <strong>Bueno (B)</strong>. Si encuentras un daño o desgaste previo, márcalo
                  como <strong>Regular (R)</strong> o <strong>Malo (M)</strong>.
                </p>
              </div>

              {/* Summary metrics */}
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="text-[#334155] dark:text-[#CBD5E1] font-bold">Resumen:</span>
                <Badge variant="secondary" className="tabular-telemetry">
                  {totalItems - badCount - regularCount} Buenos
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

              {/* Vehicle Km */}
              <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                <Label
                  htmlFor="inspection-vehicle-km"
                  className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] sm:shrink-0"
                >
                  Kilometraje actual (opcional):
                </Label>
                <Input
                  id="inspection-vehicle-km"
                  type="text"
                  inputMode="numeric"
                  value={vehicleKm}
                  onChange={(e) => setVehicleKm(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="Ej: 45200"
                  className="w-full sm:w-36 rounded-none font-mono font-bold text-right tabular-telemetry"
                />
              </div>

              {/* Accordion Categories */}
              <div className="space-y-2.5">
                {INSPECTION_CATEGORIES.map((category) => {
                  const isExpanded = expandedCategory === category.id
                  const CatIcon = category.icon

                  const issuesCount = category.items.filter((item) => {
                    const status = categoriesState[category.id]?.[item.key]?.status
                    return status === "regular" || status === "bad"
                  }).length

                  return (
                    <div
                      key={category.id}
                      className="border border-[#64748B] rounded-none overflow-hidden bg-[#FFFFFF] dark:bg-[#16181D]"
                    >
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedCategory(isExpanded ? "" : category.id)}
                        className="w-full flex items-center justify-between p-3.5 hover:bg-[#E8ECF4] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none text-left cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-7 h-7 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
                            <CatIcon className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <span className="font-display text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                            {category.title}
                          </span>
                          {issuesCount > 0 && (
                            <Badge variant="amber" className="tabular-telemetry">
                              {issuesCount} novedades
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
                        <div className="p-3 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] space-y-2">
                          {category.items.map((item) => {
                            const itemState = categoriesState[category.id]?.[item.key] || {
                              status: "good",
                              notes: "",
                            }
                            const status = itemState.status

                            return (
                              <div
                                key={item.key}
                                className="flex flex-col gap-2 p-2.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]"
                              >
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                  <span className="text-xs font-medium text-[#0B0B0D] dark:text-[#E2E8F0]">
                                    {item.label}
                                  </span>

                                  <div
                                    role="group"
                                    aria-label={`Estado de ${item.label}`}
                                    className="flex items-center gap-1.5 self-end sm:self-auto font-mono"
                                  >
                                    <button
                                      type="button"
                                      aria-pressed={status === "good"}
                                      aria-label={`${item.label}: Bueno`}
                                      onClick={() => handleSetStatus(category.id, item.key, "good")}
                                      className={`min-h-8 min-w-8 px-2.5 py-1 rounded-none border text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                                        status === "good"
                                          ? "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[#E2E8F0]"
                                          : "bg-[#E8ECF4] dark:bg-[#121317] text-[#334155] dark:text-[#CBD5E1] border-[#64748B] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                                      }`}
                                    >
                                      B
                                    </button>

                                    <button
                                      type="button"
                                      aria-pressed={status === "regular"}
                                      aria-label={`${item.label}: Regular`}
                                      onClick={() =>
                                        handleSetStatus(category.id, item.key, "regular")
                                      }
                                      className={`min-h-8 min-w-8 px-2.5 py-1 rounded-none border text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                                        status === "regular"
                                          ? "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#E9A100] dark:border-l-[#E9A100]"
                                          : "bg-[#E8ECF4] dark:bg-[#121317] text-[#334155] dark:text-[#CBD5E1] border-[#64748B] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                                      }`}
                                    >
                                      R
                                    </button>

                                    <button
                                      type="button"
                                      aria-pressed={status === "bad"}
                                      aria-label={`${item.label}: Malo`}
                                      onClick={() => handleSetStatus(category.id, item.key, "bad")}
                                      className={`min-h-8 min-w-8 px-2.5 py-1 rounded-none border text-xs font-bold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                                        status === "bad"
                                          ? "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#D91E36] dark:border-l-[#D91E36]"
                                          : "bg-[#E8ECF4] dark:bg-[#121317] text-[#334155] dark:text-[#CBD5E1] border-[#64748B] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                                      }`}
                                    >
                                      M
                                    </button>
                                  </div>
                                </div>

                                {(status === "regular" || status === "bad") && (
                                  <Input
                                    type="text"
                                    aria-label={`Descripción de novedad para ${item.label}`}
                                    placeholder="Describe la novedad encontrada..."
                                    value={itemState.notes}
                                    onChange={(e) =>
                                      handleSetNote(category.id, item.key, e.target.value)
                                    }
                                    className="rounded-none text-xs h-8"
                                  />
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              {/* General Observations */}
              <div className="space-y-1.5 pt-1">
                <Label
                  htmlFor="inspection-general-notes"
                  className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Observaciones Generales (opcional):
                </Label>
                <Textarea
                  id="inspection-general-notes"
                  rows={2}
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                  placeholder="Ej: Rayón menor en bómper delantero, vehículo recibido sucio por lluvia..."
                  className="rounded-none text-xs"
                />
              </div>
            </>
          )}
        </div>

        {/* Footer Actions */}
        {!isSubmitted && (
          <div className="shrink-0 p-4 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] space-y-3">
            {(submitError || isArrivalRequired) && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                <StatusLed tone="red" polarity="light" className="h-3.5 w-[4px] mt-0.5 dark:border-[#E2E8F0]" />
                <span>
                  {submitError ||
                    "Primero debes presionar 'He llegado al lugar' antes de enviar la inspección."}
                </span>
              </div>
            )}
            <div className="flex flex-col-reverse sm:flex-row gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                className="w-full sm:flex-1 rounded-none min-h-11"
                disabled={isSubmitting}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={handleSubmitInspection}
                disabled={isSubmitting || isArrivalRequired}
                className="w-full sm:flex-1 font-bold whitespace-normal text-center h-auto min-h-11 py-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 motion-safe:animate-spin shrink-0" aria-hidden="true" />
                    <span>Enviando...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Enviar al Cliente</span>
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
