"use client"

import { useState, useEffect } from "react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  Zap,
  Clock,
  MapPin,
  Car,
  CheckCircle2,
  XCircle,
  Loader2,
  Calendar,
  Camera,
  MessageSquare,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { DispatchOffer } from "@/lib/api"
import { getImageUrl } from "@/lib/utils"
import { getClientObservations } from "@/lib/service-utils"

interface DispatchOffersBannerProps {
  offers: DispatchOffer[]
  onAccept: (offerId: string) => Promise<void>
  onReject: (offerId: string) => Promise<void>
  isProcessing: boolean
}

export function DispatchOffersBanner({
  offers,
  onAccept,
  onReject,
  isProcessing,
}: DispatchOffersBannerProps) {
  const [countdowns, setCountdowns] = useState<Record<string, number>>({})
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null)
  const shouldReduceMotion = useReducedMotion()

  useEffect(() => {
    const initialTimers: Record<string, number> = {}
    offers.forEach((o) => {
      const remaining =
        o.time_left_seconds !== undefined && o.time_left_seconds !== null
          ? Math.max(0, o.time_left_seconds)
          : 60
      initialTimers[o.id] = remaining
    })
    setCountdowns(initialTimers)

    const interval = setInterval(() => {
      setCountdowns((prev) => {
        const next: Record<string, number> = {}
        let hasChanges = false
        Object.keys(prev).forEach((id) => {
          const current = prev[id]
          const newVal = current > 0 ? current - 1 : 0
          next[id] = newVal
          if (newVal !== current) hasChanges = true
        })
        return hasChanges ? next : prev
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [offers])

  const pendingOffers = offers.filter(
    (o) => o.status === "pending" && (countdowns[o.id] ?? 1) > 0
  )

  if (pendingOffers.length === 0) {
    return null
  }

  return (
    <div className="space-y-3 w-full" role="region" aria-label="Ofertas prioritarias de despacho">
      <AnimatePresence>
        {pendingOffers.map((offer) => {
          const secondsLeft = countdowns[offer.id] ?? (offer.time_left_seconds || 60)
          const isUrgent = secondsLeft <= 15
          const progressPct = Math.min(100, Math.max(0, (secondsLeft / 60) * 100))
          const formattedPrice = offer.estimated_price
            ? new Intl.NumberFormat("es-CO", {
                style: "currency",
                currency: "COP",
                maximumFractionDigits: 0,
              }).format(offer.estimated_price)
            : null

          const obs = getClientObservations({
            description: offer.service_description,
            client_notes: offer.client_notes,
            service_metadata: offer.service_metadata,
          })
          const photoUrl = offer.vehicle_photo_url ? getImageUrl(offer.vehicle_photo_url) : ""

          return (
            <motion.div
              key={offer.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={shouldReduceMotion ? { duration: 0 } : undefined}
              className={`relative overflow-hidden rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] p-5 transition-colors motion-reduce:transition-none ${
                isUrgent
                  ? "border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]"
                  : "border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]"
              }`}
            >
              {/* Barra de progreso superior indicando tiempo restante */}
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={60}
                aria-valuenow={Math.min(60, Math.max(0, secondsLeft))}
                aria-label="Tiempo restante para aceptar oferta"
                className="absolute top-0 left-0 right-0 h-2 overflow-hidden bg-[#E8ECF4] dark:bg-[#121317] border-b border-[#64748B]"
              >
                <div
                  className={`h-full w-full transition-transform duration-1000 motion-reduce:transition-none ${
                    isUrgent
                      ? "bg-[#D91E36]"
                      : progressPct > 0
                        ? "bg-[#E9A100] border-y border-r-2 border-[#0B0B0D] dark:border-transparent"
                        : "bg-transparent"
                  }`}
                  style={{ transform: `translateX(-${100 - progressPct}%)` }}
                />
              </div>

              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pt-1">
                {/* Info de la misión y ola */}
                <div className="space-y-2.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={isUrgent ? "destructive" : "amber"}>
                      <Zap className="h-3 w-3" aria-hidden="true" />
                      <span>MISIÓN PRIORITARIA DIRECTA</span>
                    </Badge>
                    <Badge variant="secondary">
                      OLA {offer.wave}
                      {offer.wave === 1 ? " · MÁXIMA PROXIMIDAD" : ""}
                    </Badge>
                    {offer.distance_km !== null && offer.distance_km !== undefined && (
                      <Badge variant="outline" className="tabular-telemetry">
                        <MapPin className="h-3 w-3" aria-hidden="true" />
                        <span>a {offer.distance_km.toFixed(1)} km</span>
                      </Badge>
                    )}
                  </div>

                  <div>
                    <h2 className="font-display text-base sm:text-lg font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      {offer.service_title || "Servicio Técnico Asignado"}
                    </h2>
                    <p className="text-xs sm:text-sm font-mono text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mt-0.5">
                      <MapPin className="h-3.5 w-3.5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {offer.service_address || "Medellín, Antioquia"}
                        {offer.service_city ? `, ${offer.service_city}` : ""}
                      </span>
                    </p>
                  </div>

                  {/* Datos del vehículo, horario y precio */}
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    {(offer.vehicle_model || offer.vehicle_plate) && (
                      <span className="inline-flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-1 rounded-none border border-[#64748B]">
                        <Car className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {offer.vehicle_model ? `${offer.vehicle_model.toUpperCase()} · ` : ""}
                        </span>
                        <strong>
                          {offer.vehicle_plate ? offer.vehicle_plate.toUpperCase() : "REGISTRADO"}
                        </strong>
                      </span>
                    )}
                    {offer.scheduled_date && (
                      <span className="inline-flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-1 rounded-none border border-[#64748B] tabular-telemetry">
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {format(new Date(offer.scheduled_date), "d MMM · h:mm a", { locale: es })}
                        </span>
                      </span>
                    )}
                    {formattedPrice && (
                      <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-bold bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] px-2.5 py-1 rounded-none tabular-telemetry">
                        {formattedPrice}
                      </span>
                    )}
                  </div>

                  {/* Observaciones + Foto del cliente */}
                  {(obs.primary || photoUrl) && (
                    <div className="pt-1 flex flex-col sm:flex-row gap-2.5 items-stretch">
                      {obs.primary && (
                        <div className="flex-1 p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-xs space-y-1">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                            <MessageSquare className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Observaciones del cliente</span>
                          </span>
                          <p className="text-[#0B0B0D] dark:text-[#E2E8F0] leading-snug line-clamp-3 font-medium">
                            {obs.primary}
                          </p>
                          {obs.notes && (
                            <p className="text-[#334155] dark:text-[#CBD5E1] text-[11px]">
                              Nota: {obs.notes}
                            </p>
                          )}
                        </div>
                      )}
                      {photoUrl && (
                        <button
                          type="button"
                          onClick={() => setPreviewPhotoUrl(photoUrl)}
                          className="group relative w-full sm:w-24 h-20 rounded-none overflow-hidden border border-[#64748B] bg-[#0B0B0D] shrink-0 cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                          title="Ampliar foto enviada por el cliente"
                          aria-label="Ampliar foto del vehículo enviada por el cliente"
                        >
                          <img
                            src={photoUrl}
                            alt="Foto del vehículo enviada por el cliente"
                            width={96}
                            height={80}
                            className="w-full h-full object-cover transition-transform motion-reduce:transition-none group-hover:scale-105 motion-reduce:group-hover:scale-100"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-[#0B0B0D] text-[10px] font-mono text-[#E2E8F0] py-0.5 px-1 flex items-center justify-center gap-1">
                            <Camera className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span>Ver foto</span>
                          </span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Contador regresivo y acciones */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto shrink-0">
                  <div
                    role="timer"
                    aria-live="off"
                    className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-none border font-mono font-extrabold text-sm shrink-0 tabular-telemetry ${
                      isUrgent
                        ? "bg-[#D91E36] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0]"
                        : "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]"
                    }`}
                  >
                    <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{secondsLeft}s restantes</span>
                  </div>
                  <span className="sr-only" aria-live="polite">
                    {isUrgent ? "Quedan 15 segundos o menos para aceptar esta oferta." : ""}
                  </span>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => onReject(offer.id)}
                      variant="outline"
                      className="flex-1 sm:flex-none rounded-none border-[#64748B] hover:border-[#D91E36] h-11 px-4"
                    >
                      <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Declinar</span>
                    </Button>

                    <Button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => onAccept(offer.id)}
                      className="flex-1 sm:flex-none h-11 px-6 font-bold"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="h-4 w-4 motion-safe:animate-spin shrink-0" aria-hidden="true" />
                          <span>Aceptando...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>ACEPTAR MISIÓN</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>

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
              Vista ampliada de la fotografía adjuntada en la oferta de despacho.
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
    </div>
  )
}
