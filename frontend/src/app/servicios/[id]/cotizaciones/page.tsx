"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import {
  ArrowLeft,
  Loader2,
  FileText,
  Check,
  MessageSquare,
  Clock,
  Star,
  ShieldCheck,
  RefreshCw,
} from "lucide-react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"

import { ProtectedRoute } from "@/lib/auth-context"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import {
  getServiceQuotations,
  approveQuotation,
  rejectQuotation,
  counterOfferQuotation,
  Quotation,
} from "@/lib/quotations"

function QuotationsContent() {
  const params = useParams()
  const router = useRouter()
  const { toast } = useToast()
  const shouldReduceMotion = useReducedMotion()
  const serviceId = (params?.id as string) || ""

  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [processingId, setProcessingId] = useState<string | null>(null)

  const [showCounterModal, setShowCounterModal] = useState(false)
  const [counterQuotationId, setCounterQuotationId] = useState<string | null>(null)
  const [counterAmount, setCounterAmount] = useState("")
  const [counterMessage, setCounterMessage] = useState("")

  const fetchQuotations = async () => {
    if (!serviceId) {
      setQuotations([])
      setIsLoading(false)
      return
    }
    try {
      setIsLoading(true)
      const data = await getServiceQuotations(serviceId)
      setQuotations(Array.isArray(data) ? data : [])
    } catch (err: any) {
      setQuotations([])
      toast({
        title: "Error al cargar cotizaciones",
        description: err?.message || "No se pudieron obtener las propuestas del servicio",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchQuotations()
  }, [serviceId])

  const handleApprove = async (quotationId: string) => {
    try {
      setProcessingId(quotationId)
      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null
      if (token) {
        await approveQuotation(quotationId)
      }
      toast({
        title: "Cotización Aprobada",
        description: "El especialista ha sido confirmado bajo custodia Escrow KROVAL.",
      })
      setQuotations((prev) => prev.map((q) => (q.id === quotationId ? { ...q, status: "approved" } : q)))
      setTimeout(() => {
        router.push(`/servicios/${serviceId}`)
      }, 1200)
    } catch (err: any) {
      toast({
        title: "Error al aprobar",
        description: err.message || "No se pudo procesar la aprobación",
        variant: "destructive",
      })
    } finally {
      setProcessingId(null)
    }
  }

  const handleReject = async (quotationId: string) => {
    try {
      setProcessingId(quotationId)
      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null
      if (token) {
        await rejectQuotation(quotationId)
      }
      toast({
        title: "Cotización Declinada",
        description: "Se ha descartado esta propuesta técnica.",
      })
      setQuotations((prev) => prev.filter((q) => q.id !== quotationId))
    } catch (err: any) {
      toast({
        title: "Error al declinar",
        description: err.message,
        variant: "destructive",
      })
    } finally {
      setProcessingId(null)
    }
  }

  const openCounterModal = (quotation: Quotation) => {
    setCounterQuotationId(quotation.id)
    setCounterAmount(quotation.amount ? (quotation.amount * 0.9).toFixed(0) : "")
    setShowCounterModal(true)
  }

  const handleCounterOffer = async () => {
    if (!counterQuotationId) return

    const numAmount = parseFloat(counterAmount.replace(/,/g, ""))
    if (isNaN(numAmount) || numAmount <= 0) {
      toast({
        title: "Monto inválido",
        description: "Ingresa un monto válido para tu contraoferta",
        variant: "destructive",
      })
      return
    }

    try {
      setProcessingId(counterQuotationId)
      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null
      if (token) {
        await counterOfferQuotation(counterQuotationId, {
          counter_amount: numAmount,
          client_response: counterMessage.trim() || undefined,
        })
      }
      toast({
        title: "Contraoferta Enviada",
        description: `Has propuesto $${numAmount.toLocaleString("es-CO")} COP al especialista.`,
      })
      setQuotations((prev) =>
        prev.map((q) =>
          q.id === counterQuotationId
            ? {
                ...q,
                status: "counter_offered",
                counter_amount: numAmount,
                client_response: counterMessage.trim() || undefined,
              }
            : q
        )
      )
      setShowCounterModal(false)
      setCounterAmount("")
      setCounterMessage("")
    } catch (err: any) {
      toast({
        title: "Error al contraofertar",
        description: err.message,
        variant: "destructive",
      })
    } finally {
      setProcessingId(null)
      setCounterQuotationId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#64748B]">
        <div className="flex items-center gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Volver al servicio"
            onClick={() => router.push(`/servicios/${serviceId}`)}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                Propuestas Técnicas Recibidas
              </h1>
              <Badge variant="default">ENLACE ESCROW</Badge>
            </div>
            <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
              Revisa cotizaciones de Especialistas Certificados KROVAL, negocia o confirma tu servicio.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={fetchQuotations}
          className="w-fit"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Actualizar</span>
        </Button>
      </div>

      <div className="p-4 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex items-start sm:items-center gap-3.5">
        <div className="h-10 w-10 border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="flex-1">
          <p className="font-display font-bold text-sm uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
            Custodia Escrow KROVAL: Fondos Protegidos
          </p>
          <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-0.5 leading-relaxed">
            Al aceptar una cotización, el valor queda en depósito de garantía. Solo se libera la liquidación cuando
            verifiques y apruebes el trabajo en sitio.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          className="flat-readout-light dark:flat-readout-dark p-12 flex flex-col items-center justify-center gap-3"
        >
          <Loader2
            className="h-6 w-6 animate-spin motion-reduce:animate-none text-[#0B0B0D] dark:text-[#E2E8F0]"
            aria-hidden="true"
          />
          <span className="text-xs font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
            Sincronizando cotizaciones con especialistas...
          </span>
        </div>
      ) : quotations.length === 0 ? (
        <div className="p-10 text-center rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-4">
          <div className="mx-auto w-12 h-12 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0]">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
              Aún no hay cotizaciones para este servicio
            </h2>
            <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mt-1 max-w-md mx-auto">
              Los especialistas cercanos fueron notificados. Recibirás propuestas técnicas en breve.
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            onClick={() => router.push(`/servicios/${serviceId}`)}
          >
            <StatusLed tone="violet" polarity="dark" />
            <span>Volver al Radar de Misión →</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          <AnimatePresence>
            {quotations.map((quotation) => (
              <ClientQuotationCard
                key={quotation.id}
                quotation={quotation}
                onApprove={() => handleApprove(quotation.id)}
                onReject={() => handleReject(quotation.id)}
                onCounterOffer={() => openCounterModal(quotation)}
                isProcessing={processingId === quotation.id}
                shouldReduceMotion={shouldReduceMotion}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      <Dialog open={showCounterModal} onOpenChange={setShowCounterModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold uppercase flex items-center gap-2.5 text-[#0B0B0D] dark:text-[#E2E8F0]">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
              <span>Enviar Contraoferta</span>
            </DialogTitle>
            <DialogDescription>
              Propón un nuevo valor al especialista certificado antes de confirmar la custodia Escrow.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label
                htmlFor="counter-amount"
                className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Nuevo Monto Propuesto (COP) *
              </Label>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#334155] dark:text-[#CBD5E1] font-mono font-bold"
                >
                  $
                </span>
                <Input
                  id="counter-amount"
                  type="text"
                  inputMode="numeric"
                  value={counterAmount}
                  onChange={(e) => setCounterAmount(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="450000"
                  className="pl-8 pr-14 h-12 font-mono text-lg font-bold tabular-telemetry"
                />
                <span
                  aria-hidden="true"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#334155] dark:text-[#CBD5E1] font-mono text-xs font-bold"
                >
                  COP
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="counter-message"
                className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Mensaje al Técnico (Opcional)
              </Label>
              <Textarea
                id="counter-message"
                value={counterMessage}
                onChange={(e) => setCounterMessage(e.target.value)}
                placeholder="Ej: Confírmame si incluye calibración y prueba en ruta..."
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCounterModal(false)}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleCounterOffer}
              disabled={processingId !== null}
            >
              <StatusLed tone="amber" polarity="dark" />
              {processingId ? (
                <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              ) : (
                <span>Enviar Contraoferta</span>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function ClientQuotationCard({
  quotation,
  onApprove,
  onReject,
  onCounterOffer,
  isProcessing,
  shouldReduceMotion,
}: {
  quotation: Quotation
  onApprove: () => void
  onReject: () => void
  onCounterOffer: () => void
  isProcessing: boolean
  shouldReduceMotion: boolean | null
}) {
  const borderAccent =
    quotation.status === "counter_offered"
      ? "border-l-[#E9A100]"
      : "border-l-[#5A29E4]"

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
      className={`p-5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] ${borderAccent}`}
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-[4px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0] font-bold text-lg font-mono shrink-0">
              {(quotation.technician_name || "T")[0]}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  {quotation.technician_name || "Especialista Certificado"}
                </h2>
                <Badge variant="secondary">Certificado KROVAL</Badge>
              </div>
              <div className="flex items-center gap-2.5 text-xs text-[#334155] dark:text-[#CBD5E1] mt-1.5 font-mono tabular-telemetry">
                <Badge variant="amber" className="tabular-telemetry">
                  <Star className="h-3 w-3 fill-current" aria-hidden="true" />
                  <span>
                    {quotation.technician_rating ? quotation.technician_rating.toFixed(1) : "—"}
                  </span>
                </Badge>
                <span>{quotation.technician_total_services ?? 0} servicios completados</span>
              </div>
            </div>
          </div>

          <div className="sm:text-right shrink-0">
            <div className="text-xl font-bold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {quotation.counter_amount ? (
                <div className="flex sm:flex-col items-baseline sm:items-end gap-1.5">
                  <span className="line-through text-[#334155] dark:text-[#CBD5E1] text-xs">
                    ${quotation.amount.toLocaleString("es-CO")} COP
                  </span>
                  <span className="text-lg">
                    ${quotation.counter_amount.toLocaleString("es-CO")} COP
                  </span>
                </div>
              ) : (
                <span>${quotation.amount.toLocaleString("es-CO")} COP</span>
              )}
            </div>
            {quotation.expires_at && (
              <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] flex items-center sm:justify-end gap-1 mt-1 tabular-telemetry">
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>
                  Vence:{" "}
                  {new Date(quotation.expires_at).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="p-3.5 flat-readout-light dark:flat-readout-dark text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed whitespace-pre-line">
          {quotation.description}
        </div>

        {quotation.client_response && (
          <div className="p-3 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
            <span className="font-mono font-bold uppercase">Tu Contraoferta: </span>
            &ldquo;{quotation.client_response}&rdquo;
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <Button
            type="button"
            onClick={onApprove}
            disabled={isProcessing}
            className="flex-1 h-10 text-xs"
          >
            <StatusLed tone="violet" polarity="dark" />
            {isProcessing ? (
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            ) : (
              <>
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Aceptar (Custodia Escrow)</span>
              </>
            )}
          </Button>
          <Button
            type="button"
            onClick={onCounterOffer}
            disabled={isProcessing}
            variant="outline"
            className="flex-1 h-10 text-xs"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>Proponer Contraoferta</span>
          </Button>
          <Button
            type="button"
            onClick={onReject}
            disabled={isProcessing}
            variant="ghost"
            className="sm:w-28 h-10 text-xs"
          >
            Declinar
          </Button>
        </div>
      </div>
    </motion.div>
  )
}

export default function ServiceQuotationsPage() {
  return (
    <ProtectedRoute allowedRoles={["client", "admin"]}>
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <QuotationsContent />
        </div>
      </div>
    </ProtectedRoute>
  )
}
