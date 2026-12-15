"use client"

import React, { useState } from "react"
import {
  CheckCircle,
  ShieldCheck,
  Zap,
  Banknote,
  ChevronDown,
  AlertCircle,
  CreditCard,
  Check,
  Lock,
  Loader2,
} from "lucide-react"
import { fetchWithAuth } from "@/lib/api"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface PaymentModalProps {
  isOpen: boolean
  onClose: () => void
  amount: number
  onConfirm: (method: string) => void
  service_id: string
}

export default function PaymentModal({
  isOpen,
  onClose,
  amount,
  onConfirm,
  service_id,
}: PaymentModalProps) {
  const [method, setMethod] = useState<"online" | "cash">("online")
  const [onlineType, setOnlineType] = useState<"pse" | "card">("pse")
  const [isLoading, setIsLoading] = useState(false)
  const [isSuccess, setIsSuccess] = useState(false)

  const [apiError, setApiError] = useState<string | null>(null)
  const [transactionId, setTransactionId] = useState<string | null>(null)

  const handleConfirm = async () => {
    setIsLoading(true)
    setApiError(null)

    try {
      if (method === "online") {
        const intentRes = await fetchWithAuth("/payments/digital/intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ service_id, amount, payment_method: onlineType }),
        })
        const intentData = await intentRes.json()

        if (!intentRes.ok) {
          throw new Error(intentData.error || intentData.detail || "Error al iniciar pago")
        }

        const txId = intentData.transaction_id || intentData.id

        await new Promise((resolve) => setTimeout(resolve, 2500))

        const confirmRes = await fetchWithAuth("/payments/digital/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transaction_id: txId }),
        })
        const confirmData = await confirmRes.json()

        if (!confirmRes.ok) {
          throw new Error(confirmData.error || confirmData.detail || "Error al confirmar pago")
        }

        setTransactionId(txId)
      } else {
        if (onConfirm) onConfirm(method)
      }

      setIsSuccess(true)
      if (method === "online" && onConfirm) onConfirm(method)

      setTimeout(() => {
        setIsSuccess(false)
        setTransactionId(null)
        onClose()
      }, 3000)
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Error en el proceso de pago"
      setApiError(message)
    } finally {
      setIsLoading(false)
    }
  }

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val)
  }

  return (
    <Dialog
      open={isOpen || isSuccess}
      onOpenChange={(open) => {
        if (!open && !isLoading) onClose()
      }}
    >
      <DialogContent
        showCloseButton={!isSuccess}
        className="sm:max-w-lg p-0 gap-0 max-h-[90vh] flex flex-col overflow-hidden"
      >
        {isSuccess ? (
          <div className="p-10 flex flex-col items-center text-center space-y-4">
            <div className="w-16 h-16 rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] bg-[#E8ECF4] dark:bg-[#121317] flex items-center justify-center">
              <CheckCircle
                className="w-9 h-9 text-[#5A29E4] dark:text-[#E2E8F0]"
                aria-hidden="true"
              />
            </div>
            <DialogHeader className="text-center sm:text-center">
              <DialogTitle className="font-display text-2xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                ¡Pago Exitoso!
              </DialogTitle>
              <DialogDescription className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                Tu servicio ha sido confirmado. Hemos registrado tu método de pago.
              </DialogDescription>
            </DialogHeader>
            {transactionId && (
              <p className="font-mono text-xs bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] px-4 py-2 rounded-none tabular-telemetry">
                Referencia de pago: {transactionId}
              </p>
            )}
          </div>
        ) : (
          <>
            <DialogHeader className="p-6 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left shrink-0">
              <DialogTitle className="font-display text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Confirmar y Pagar
              </DialogTitle>
              <DialogDescription className="text-sm text-[#334155] dark:text-[#CBD5E1]">
                Completa tu transacción para finalizar el servicio
              </DialogDescription>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto overscroll-contain p-6 space-y-6">
              {/* Amount Card */}
              <div className="rounded-none p-5 bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex justify-between items-center gap-4">
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] font-bold">
                    Total a pagar
                  </span>
                  <div className="text-2xl sm:text-3xl font-bold font-mono tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                    {formatCurrency(amount || 0)}
                  </div>
                </div>
                <div className="p-3 rounded-none border border-[#64748B] bg-[#5A29E4] text-[#FFFFFF]">
                  <ShieldCheck className="w-6 h-6" aria-hidden="true" />
                </div>
              </div>

              {apiError && (
                <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] p-4 rounded-none flex gap-3">
                  <AlertCircle className="w-5 h-5 text-[#D91E36] shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1 flex-1">
                    <h3 className="text-sm font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Error en el pago
                    </h3>
                    <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                      {apiError}
                    </p>
                  </div>
                </div>
              )}

              {/* Payment Method Selector */}
              <div className="space-y-2.5">
                <span
                  id="payment-modal-method-label"
                  className="block text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Método de Pago
                </span>
                <div
                  role="group"
                  aria-labelledby="payment-modal-method-label"
                  className="grid grid-cols-2 gap-3"
                >
                  <button
                    type="button"
                    aria-pressed={method === "online"}
                    onClick={() => setMethod("online")}
                    className={`p-4 rounded-none border flex flex-col items-center gap-2 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                      method === "online"
                        ? "bg-[#16181D] text-[#FFFFFF] border-[#0B0B0D] border-l-[3px] border-l-[#5A29E4] dark:bg-[#232429] dark:text-[#E2E8F0] dark:border-[#E2E8F0] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                        : "bg-[#FFFFFF] dark:bg-[#121317] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#E8ECF4] dark:hover:bg-[#232429]"
                    }`}
                  >
                    <Zap className="w-5 h-5" aria-hidden="true" />
                    <span className="text-sm font-medium">Pago en Línea</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={method === "cash"}
                    onClick={() => setMethod("cash")}
                    className={`p-4 rounded-none border flex flex-col items-center gap-2 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                      method === "cash"
                        ? "bg-[#16181D] text-[#FFFFFF] border-[#0B0B0D] border-l-[3px] border-l-[#5A29E4] dark:bg-[#232429] dark:text-[#E2E8F0] dark:border-[#E2E8F0] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                        : "bg-[#FFFFFF] dark:bg-[#121317] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#E8ECF4] dark:hover:bg-[#232429]"
                    }`}
                  >
                    <Banknote className="w-5 h-5" aria-hidden="true" />
                    <span className="text-sm font-medium">Efectivo</span>
                  </button>
                </div>
              </div>

              {/* Conditional Payment Fields */}
              <div className="min-h-[140px]">
                {method === "online" ? (
                  <div className="space-y-4">
                    <div
                      role="group"
                      aria-label="Modalidad de pago en línea"
                      className="grid grid-cols-2 gap-1.5 p-1 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]"
                    >
                      <button
                        type="button"
                        aria-pressed={onlineType === "pse"}
                        onClick={() => setOnlineType("pse")}
                        className={`py-2 text-xs font-mono font-semibold rounded-none transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                          onlineType === "pse"
                            ? "bg-[#5A29E4] text-[#FFFFFF] border border-[#0B0B0D] dark:border-[#E2E8F0]"
                            : "border border-transparent text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429]"
                        }`}
                      >
                        PSE / Transferencia
                      </button>
                      <button
                        type="button"
                        aria-pressed={onlineType === "card"}
                        onClick={() => setOnlineType("card")}
                        className={`py-2 text-xs font-mono font-semibold rounded-none transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                          onlineType === "card"
                            ? "bg-[#5A29E4] text-[#FFFFFF] border border-[#0B0B0D] dark:border-[#E2E8F0]"
                            : "border border-transparent text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429]"
                        }`}
                      >
                        Tarjeta Crédito
                      </button>
                    </div>

                    {onlineType === "pse" ? (
                      <div className="space-y-2">
                        <Label
                          htmlFor="payment-bank-select"
                          className="text-xs font-mono uppercase tracking-[0.06em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                        >
                          Selecciona tu banco
                        </Label>
                        <div className="relative">
                          <select
                            id="payment-bank-select"
                            className="neu-inset-light dark:neu-inset-dark w-full h-11 rounded-none px-3 pr-9 text-sm text-[#0B0B0D] dark:text-[#E2E8F0] appearance-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                          >
                            <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]">
                              Bancolombia
                            </option>
                            <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]">
                              Davivienda
                            </option>
                            <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]">
                              Banco de Bogotá
                            </option>
                            <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]">
                              Nequi
                            </option>
                            <option className="bg-[#FFFFFF] text-[#0B0B0D] dark:bg-[#121317] dark:text-[#E2E8F0]">
                              Daviplata
                            </option>
                          </select>
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none">
                            <ChevronDown
                              className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0]"
                              aria-hidden="true"
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="col-span-2">
                          <Label htmlFor="payment-card-number" className="sr-only">
                            Número de tarjeta
                          </Label>
                          <Input
                            id="payment-card-number"
                            type="text"
                            placeholder="Número de tarjeta"
                            className="rounded-none"
                          />
                        </div>
                        <div>
                          <Label htmlFor="payment-card-expiry" className="sr-only">
                            Fecha de vencimiento
                          </Label>
                          <Input
                            id="payment-card-expiry"
                            type="text"
                            placeholder="MM/YY"
                            className="rounded-none tabular-telemetry"
                          />
                        </div>
                        <div>
                          <Label htmlFor="payment-card-cvv" className="sr-only">
                            Código CVV
                          </Label>
                          <Input
                            id="payment-card-cvv"
                            type="text"
                            placeholder="CVV"
                            className="rounded-none tabular-telemetry"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-4 rounded-none flex gap-3">
                    <AlertCircle
                      className="w-5 h-5 text-[#0B0B0D] dark:text-[#E9A100] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1">
                      <h3 className="text-sm font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                        Pago Directo al Técnico
                      </h3>
                      <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                        Debes entregar el valor total en efectivo al técnico una vez finalizado y confirmado el servicio en tu ubicación.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="p-6 pt-0 space-y-4 shrink-0">
              <Button
                className="w-full"
                size="lg"
                disabled={isLoading}
                onClick={handleConfirm}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 motion-safe:animate-spin" aria-hidden="true" />
                    <span>Procesando pago...</span>
                  </>
                ) : method === "online" ? (
                  <>
                    <CreditCard className="w-4 h-4" aria-hidden="true" />
                    <span>Pagar ahora</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Confirmar Pago en Efectivo</span>
                  </>
                )}
              </Button>
              <p className="text-[11px] font-mono text-center text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center gap-1.5">
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>Pago seguro procesado por KROVAL Gateway</span>
              </p>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
