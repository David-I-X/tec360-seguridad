"use client"

import { useEffect, useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import {
  ArrowLeft,
  Loader2,
  FileText,
  Check,
  X,
  MessageSquare,
  Clock,
  RefreshCw,
  ChevronRight,
  CheckCircle2,
} from "lucide-react"

import { ProtectedRoute } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import { getMyQuotations, Quotation } from "@/lib/quotations"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

type BadgeVariant = "default" | "amber" | "secondary" | "destructive" | "outline"

const statusConfig: Record<
  string,
  { label: string; variant: BadgeVariant; railClass: string }
> = {
  pending: {
    label: "En Revisión del Cliente",
    variant: "amber",
    railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
  },
  approved: {
    label: "Cotización Aprobada",
    variant: "default",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
  },
  rejected: {
    label: "Rechazada",
    variant: "destructive",
    railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
  },
  counter_offered: {
    label: "Contraoferta Recibida",
    variant: "default",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
  },
  expired: {
    label: "Propuesta Expirada",
    variant: "secondary",
    railClass: "border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]",
  },
  cancelled: {
    label: "Cancelada",
    variant: "destructive",
    railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
  },
}

function TechnicianQuotationsContent() {
  const router = useRouter()
  const { toast } = useToast()
  const shouldReduceMotion = useReducedMotion()

  const [quotations, setQuotations] = useState<Quotation[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [activeTab, setActiveTab] = useState("all")
  const [processingId, setProcessingId] = useState<string | null>(null)

  const [showAcceptModal, setShowAcceptModal] = useState(false)
  const [selectedQuotation, setSelectedQuotation] = useState<Quotation | null>(null)

  const fetchQuotations = useCallback(
    async (statusFilter?: string) => {
      try {
        setIsLoading(true)
        const data = await getMyQuotations(statusFilter, 1, 50)
        setQuotations(data?.quotations ?? [])
      } catch (err: unknown) {
        setQuotations([])
        toast({
          title: "Error al cargar cotizaciones",
          description:
            err instanceof Error ? err.message : "No se pudo consultar tus cotizaciones",
          variant: "destructive",
        })
      } finally {
        setIsLoading(false)
      }
    },
    [toast]
  )

  useEffect(() => {
    const filter = activeTab === "all" ? undefined : activeTab
    fetchQuotations(filter)
  }, [activeTab, fetchQuotations])

  const handleAcceptCounterOffer = async (quotation: Quotation) => {
    if (!quotation.counter_amount) return

    try {
      setProcessingId(quotation.id)
      const token =
        typeof window !== "undefined" ? localStorage.getItem("access_token") : null

      if (token) {
        const response = await fetch(`${API_URL}/quotations/${quotation.id}/accept-counter`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.detail || "Error al aceptar contraoferta")
        }
      }

      toast({
        title: "Contraoferta Aceptada",
        description: `Has acordado el nuevo valor de $${quotation.counter_amount.toLocaleString("es-CO")} COP con el cliente.`,
      })

      setQuotations((prev) =>
        prev.map((q) =>
          q.id === quotation.id
            ? { ...q, amount: quotation.counter_amount!, status: "pending", counter_amount: undefined }
            : q
        )
      )
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Error al aceptar contraoferta",
        variant: "destructive",
      })
    } finally {
      setProcessingId(null)
      setShowAcceptModal(false)
      setSelectedQuotation(null)
    }
  }

  const handleRejectCounterOffer = async (quotationId: string) => {
    try {
      setProcessingId(quotationId)
      const token =
        typeof window !== "undefined" ? localStorage.getItem("access_token") : null

      if (token) {
        const response = await fetch(`${API_URL}/quotations/${quotationId}/reject-counter`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.detail || "Error al rechazar contraoferta")
        }
      }

      toast({
        title: "Contraoferta Declinada",
        description: "Has desestimado la contraoferta del cliente.",
      })

      setQuotations((prev) =>
        prev.map((q) => (q.id === quotationId ? { ...q, status: "rejected" } : q))
      )
    } catch (err: unknown) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "Error al rechazar contraoferta",
        variant: "destructive",
      })
    } finally {
      setProcessingId(null)
    }
  }

  const counterOfferedCount = quotations.filter((q) => q.status === "counter_offered").length
  const pendingCount = quotations.filter((q) => q.status === "pending").length
  const approvedCount = quotations.filter((q) => q.status === "approved").length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#64748B]">
        <div className="flex items-start gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => router.push("/tecnicos/trabajos")}
            aria-label="Volver a trabajos"
            className="rounded-none shrink-0 mt-0.5"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Button>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#334155] dark:text-[#CBD5E1]">
              KROVAL // PRESUPUESTOS
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
                Mis Cotizaciones y Presupuestos
              </h1>
              <Badge variant="default">Especialista Certificado</Badge>
            </div>
            <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
              Seguimiento de propuestas enviadas, negociación de contraofertas y adjudicación de servicios.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchQuotations(activeTab === "all" ? undefined : activeTab)}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Actualizar</span>
          </Button>
          <Button size="sm" onClick={() => router.push("/tecnicos/trabajos")}>
            Buscar Misiones
          </Button>
        </div>
      </div>

      {/* Metrics Overview Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]">
          <div className="flex items-center justify-between text-[#334155] dark:text-[#CBD5E1] mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em]">
              Total Propuestas
            </span>
            <FileText className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {quotations.length}
          </div>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-1">
            Registradas en sistema
          </p>
        </div>

        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]">
          <div className="flex items-center justify-between text-[#334155] dark:text-[#CBD5E1] mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em]">
              Contraofertas
            </span>
            <MessageSquare className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {counterOfferedCount}
          </div>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-1">
            Requieren tu decisión
          </p>
        </div>

        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]">
          <div className="flex items-center justify-between text-[#334155] dark:text-[#CBD5E1] mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em]">
              En Revisión
            </span>
            <Clock className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {pendingCount}
          </div>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-1">
            Esperando cliente
          </p>
        </div>

        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]">
          <div className="flex items-center justify-between text-[#334155] dark:text-[#CBD5E1] mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em]">
              Aprobadas
            </span>
            <CheckCircle2 className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
          </div>
          <div className="text-2xl font-mono font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {approvedCount}
          </div>
          <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-1">
            Listas para ejecución
          </p>
        </div>
      </div>

      {/* Counter-offers callout banner */}
      {counterOfferedCount > 0 && (
        <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex items-start sm:items-center gap-3.5">
          <div className="h-9 w-9 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center justify-center shrink-0 text-[#0B0B0D] dark:text-[#E2E8F0]">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-display font-bold text-sm text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              Tienes {counterOfferedCount} contraoferta(s) de clientes pendientes
            </p>
            <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-0.5">
              Los clientes propusieron un ajuste de tarifa. Responde para asegurar la asignación del servicio.
            </p>
          </div>
        </div>
      )}

      {/* Tabs & Quotations Feed */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid grid-cols-2 sm:grid-cols-4 max-w-xl mb-4 h-auto">
          <TabsTrigger value="all" className="text-xs tabular-telemetry">
            Todas ({quotations.length})
          </TabsTrigger>
          <TabsTrigger value="counter_offered" className="text-xs gap-1.5 tabular-telemetry">
            <span>Contraofertas</span>
            {counterOfferedCount > 0 && (
              <Badge variant="default" className="px-1.5 py-0 text-[9px] tabular-telemetry">
                {counterOfferedCount}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="pending" className="text-xs">
            Pendientes
          </TabsTrigger>
          <TabsTrigger value="approved" className="text-xs">
            Aprobadas
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="mt-2">
          {isLoading ? (
            <div
              className="flex flex-col items-center justify-center py-16 gap-3"
              role="status"
              aria-live="polite"
            >
              <Loader2
                className="h-8 w-8 motion-safe:animate-spin text-[#0B0B0D] dark:text-[#E2E8F0]"
                aria-hidden="true"
              />
              <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                Sincronizando cotizaciones con servidor...
              </span>
            </div>
          ) : quotations.length === 0 ? (
            <div className="p-12 text-center rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
              <FileText
                className="h-12 w-12 text-[#334155] dark:text-[#CBD5E1] mx-auto mb-3"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                No hay cotizaciones en esta sección
              </h2>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mt-1 max-w-md mx-auto">
                Explora la bolsa de trabajos disponibles para enviar nuevas propuestas a clientes.
              </p>
              <Button onClick={() => router.push("/tecnicos/trabajos")} className="mt-5">
                Ver Bolsa de Trabajos
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <AnimatePresence>
                {quotations.map((quotation) => (
                  <QuotationCard
                    key={quotation.id}
                    quotation={quotation}
                    shouldReduceMotion={shouldReduceMotion}
                    onAcceptCounter={() => {
                      setSelectedQuotation(quotation)
                      setShowAcceptModal(true)
                    }}
                    onRejectCounter={() => handleRejectCounterOffer(quotation.id)}
                    isProcessing={processingId === quotation.id}
                    onGoToService={() => router.push(`/tecnicos/servicio/${quotation.service_id}`)}
                  />
                ))}
              </AnimatePresence>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Accept Counter-offer Dialog */}
      <Dialog
        open={showAcceptModal && Boolean(selectedQuotation)}
        onOpenChange={(open) => {
          if (!open && processingId === null) {
            setShowAcceptModal(false)
            setSelectedQuotation(null)
          }
        }}
      >
        <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
          {selectedQuotation && (
            <>
              <DialogHeader className="shrink-0 p-5 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] flex items-center justify-center shrink-0 text-[#0B0B0D] dark:text-[#E2E8F0]">
                    <Check className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <DialogTitle className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Aceptar Contraoferta
                    </DialogTitle>
                    <DialogDescription className="text-xs text-[#334155] dark:text-[#CBD5E1]">
                      Confirmación de nuevo acuerdo económico
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
                <div className="p-4 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] space-y-2.5">
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-[#334155] dark:text-[#CBD5E1]">
                      Tu presupuesto original:
                    </span>
                    <span className="line-through text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry">
                      ${selectedQuotation.amount.toLocaleString("es-CO")} COP
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-sm font-bold">
                    <span className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Contraoferta del cliente:
                    </span>
                    <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-mono text-base tabular-telemetry">
                      ${selectedQuotation.counter_amount?.toLocaleString("es-CO")} COP
                    </span>
                  </div>
                  {selectedQuotation.client_response && (
                    <div className="mt-2 pt-2 border-t border-[#64748B] text-xs text-[#334155] dark:text-[#CBD5E1] italic">
                      &ldquo;{selectedQuotation.client_response}&rdquo;
                    </div>
                  )}
                </div>

                <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                  Al aceptar, tu cotización quedará fijada en{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] font-mono tabular-telemetry">
                    ${selectedQuotation.counter_amount?.toLocaleString("es-CO")} COP
                  </strong>{" "}
                  bajo custodia Escrow KROVAL.
                </p>
              </div>

              <div className="shrink-0 p-5 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex gap-2.5">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowAcceptModal(false)
                    setSelectedQuotation(null)
                  }}
                  disabled={processingId !== null}
                  className="flex-1"
                >
                  Volver
                </Button>
                <Button
                  onClick={() => handleAcceptCounterOffer(selectedQuotation)}
                  disabled={processingId !== null}
                  className="flex-1"
                >
                  {processingId ? (
                    <>
                      <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                      <span>Confirmando...</span>
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Confirmar Acuerdo</span>
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function QuotationCard({
  quotation,
  shouldReduceMotion,
  onAcceptCounter,
  onRejectCounter,
  isProcessing,
  onGoToService,
}: {
  quotation: Quotation
  shouldReduceMotion: boolean | null
  onAcceptCounter: () => void
  onRejectCounter: () => void
  isProcessing: boolean
  onGoToService: () => void
}) {
  const status = statusConfig[quotation.status] || statusConfig.pending

  return (
    <motion.div
      initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
      transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
      className={`p-5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] ${status.railClass}`}
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <Badge variant={status.variant}>{status.label}</Badge>
            </div>
            <h2 className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              Servicio #{quotation.service_id.slice(0, 8)}
            </h2>
            <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
              Enviada{" "}
              {format(new Date(quotation.created_at), "d 'de' MMMM, HH:mm", { locale: es })}
            </p>
          </div>

          <div className="sm:text-right shrink-0">
            <div className="text-xl font-bold font-mono tabular-telemetry text-[#0B0B0D] dark:text-[#E2E8F0]">
              {quotation.counter_amount ? (
                <div className="flex sm:flex-col items-baseline sm:items-end gap-1.5">
                  <span className="line-through text-[#334155] dark:text-[#CBD5E1] text-xs">
                    ${quotation.amount.toLocaleString("es-CO")} COP
                  </span>
                  <span className="text-[#0B0B0D] dark:text-[#E2E8F0] text-lg">
                    ${quotation.counter_amount.toLocaleString("es-CO")} COP
                  </span>
                </div>
              ) : (
                <span>${quotation.amount.toLocaleString("es-CO")} COP</span>
              )}
            </div>
            {quotation.expires_at && quotation.status === "pending" && (
              <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] flex items-center sm:justify-end gap-1 mt-1 tabular-telemetry">
                <Clock className="h-3 w-3" aria-hidden="true" />
                <span>
                  Vence:{" "}
                  {format(new Date(quotation.expires_at), "d MMM, HH:mm", { locale: es })}
                </span>
              </p>
            )}
          </div>
        </div>

        <div className="p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-xs text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed">
          <p className="font-mono font-bold text-[#334155] dark:text-[#CBD5E1] mb-1 text-[10px] uppercase tracking-[0.1em]">
            Desglose Técnico y Alcance
          </p>
          {quotation.description}
        </div>

        {quotation.client_response && (
          <div className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-xs text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed">
            <div className="flex items-center gap-1.5 font-semibold mb-1">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Mensaje del Cliente:</span>
            </div>
            &ldquo;{quotation.client_response}&rdquo;
          </div>
        )}

        {quotation.status === "counter_offered" && (
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <Button
              onClick={onAcceptCounter}
              disabled={isProcessing}
              className="flex-1 tabular-telemetry"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>
                Aceptar Contraoferta (${quotation.counter_amount?.toLocaleString("es-CO")})
              </span>
            </Button>
            <Button
              onClick={onRejectCounter}
              disabled={isProcessing}
              variant="destructive"
              className="flex-1"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Declinar</span>
            </Button>
          </div>
        )}

        {quotation.status === "approved" && (
          <div className="pt-1">
            <Button onClick={onGoToService} className="w-full">
              <span>Ir a la Consola de Misión</span>
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </motion.div>
  )
}

export default function TechnicianQuotationsPage() {
  return (
    <ProtectedRoute allowedRoles={["technician", "reaction_team"]}>
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
        <main className="max-w-4xl mx-auto">
          <TechnicianQuotationsContent />
        </main>
      </div>
    </ProtectedRoute>
  )
}
