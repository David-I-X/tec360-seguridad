"use client"

import { useEffect, useRef, useState } from "react"
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  QrCode,
  ShieldAlert,
  Upload,
  Wallet,
  X,
} from "lucide-react"
import {
  getApiBaseUrl,
  getTopUpConfig,
  submitTopUpRequest,
  type TopUpConfig,
  type TopUpRequestItem,
} from "@/lib/api"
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

function resolveTopUpQrUrl(rawUrl?: string | null): string {
  const trimmed = (rawUrl || "").trim()
  if (!trimmed) return ""
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  if (trimmed.startsWith("/images/")) return trimmed
  const base = getApiBaseUrl().replace(/\/api\/?$/, "")
  return `${base}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`
}

interface BreBTopUpModalProps {
  open: boolean
  onClose: () => void
  onSubmitted: () => void
  title?: string
  subtitle?: string
  presetAmounts?: number[]
}

const DEFAULT_PRESETS = [20000, 50000, 100000, 200000]
const MAX_DIMENSION = 1280

function formatCOP(amount: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0)
}

async function compressReceiptOnClient(file: File): Promise<File> {
  if (typeof window === "undefined" || file.size <= 350_000) {
    return file
  }
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      try {
        const maxSide = Math.max(img.width, img.height)
        const scale = maxSide > MAX_DIMENSION ? MAX_DIMENSION / maxSide : 1
        const canvas = document.createElement("canvas")
        canvas.width = Math.max(1, Math.round(img.width * scale))
        canvas.height = Math.max(1, Math.round(img.height * scale))
        const ctx = canvas.getContext("2d")
        if (!ctx) {
          URL.revokeObjectURL(objectUrl)
          resolve(file)
          return
        }
        ctx.fillStyle = "#FFFFFF"
        ctx.fillRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl)
            if (blob && blob.size < file.size) {
              const baseName = file.name.replace(/\.[^.]+$/, "") || "comprobante"
              resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }))
            } else {
              resolve(file)
            }
          },
          "image/jpeg",
          0.72
        )
      } catch {
        URL.revokeObjectURL(objectUrl)
        resolve(file)
      }
    }
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      resolve(file)
    }
    img.src = objectUrl
  })
}

export function BreBTopUpModal({
  open,
  onClose,
  onSubmitted,
  title = "Recargar Créditos por Bre-B",
  subtitle = "Transfiere a nuestra llave oficial y adjunta tu comprobante",
  presetAmounts = DEFAULT_PRESETS,
}: BreBTopUpModalProps) {
  const [config, setConfig] = useState<TopUpConfig | null>(null)
  const [loadingConfig, setLoadingConfig] = useState(false)
  const [amountInput, setAmountInput] = useState(String(presetAmounts[1] || 50000))
  const [referenceHint, setReferenceHint] = useState("")
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [compressing, setCompressing] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submittedReq, setSubmittedReq] = useState<TopUpRequestItem | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!open) return
    let active = true
    setError(null)
    setLoadingConfig(true)
    getTopUpConfig()
      .then((cfg) => {
        if (active) setConfig(cfg)
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudo obtener la configuración Bre-B.")
        }
      })
      .finally(() => {
        if (active) setLoadingConfig(false)
      })
    return () => {
      active = false
    }
  }, [open])

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleClose = () => {
    if (submitting) return
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setReceiptFile(null)
    setReferenceHint("")
    setError(null)
    setSubmittedReq(null)
    onClose()
  }

  const handleCopyKey = async () => {
    if (!config?.payee_key) return
    try {
      await navigator.clipboard.writeText(config.payee_key)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback: usuario puede seleccionar el texto directamente
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    e.target.value = ""
    if (!picked) return
    setError(null)
    setCompressing(true)
    try {
      const processed = await compressReceiptOnClient(picked)
      if (previewUrl) URL.revokeObjectURL(previewUrl)
      setReceiptFile(processed)
      setPreviewUrl(URL.createObjectURL(processed))
    } finally {
      setCompressing(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const amount = Number(amountInput)
    const minAmount = config?.min_amount ?? 10000
    const maxAmount = config?.max_amount ?? 2000000

    if (!Number.isFinite(amount) || amount < minAmount || amount > maxAmount) {
      setError(`El monto debe estar entre ${formatCOP(minAmount)} y ${formatCOP(maxAmount)} COP.`)
      return
    }
    if (!receiptFile) {
      setError("Adjunta la captura del comprobante de pago.")
      return
    }

    setSubmitting(true)
    setError(null)
    try {
      const created = await submitTopUpRequest({
        amount,
        referenceHint: referenceHint.trim() || undefined,
        receiptFile,
      })
      setSubmittedReq(created)
      onSubmitted()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo enviar el comprobante.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog
      open={open || Boolean(submittedReq)}
      onOpenChange={(isOpen) => {
        if (!isOpen) handleClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden"
      >
        {submittedReq ? (
          <div className="flex-1 overflow-y-auto overscroll-contain p-6 sm:p-8 text-center space-y-5">
            <div className="w-14 h-14 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[#E9A100] flex items-center justify-center mx-auto text-[#0B0B0D] dark:text-[#E9A100]">
              <Clock className="w-7 h-7" aria-hidden="true" />
            </div>
            <DialogHeader className="text-center sm:text-center space-y-1">
              <DialogTitle className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Comprobante en revisión
              </DialogTitle>
              <DialogDescription className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                Recibimos tu solicitud por{" "}
                <strong className="font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  {formatCOP(submittedReq.amount)} COP
                </strong>
                . Al validar la transferencia se acreditará el saldo automáticamente.
              </DialogDescription>
            </DialogHeader>
            <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3 text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] space-y-1 tabular-telemetry">
              <p>
                ID solicitud:{" "}
                <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-bold">
                  {submittedReq.id.slice(0, 12)}
                </span>
              </p>
              {submittedReq.reference_hint && (
                <p>
                  Ref. indicada:{" "}
                  <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-bold">
                    {submittedReq.reference_hint}
                  </span>
                </p>
              )}
            </div>
            <Button type="button" onClick={handleClose} className="w-full">
              Entendido
            </Button>
          </div>
        ) : (
          <>
            <DialogHeader className="shrink-0 p-5 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex-row items-start justify-between gap-3 space-y-0 text-left">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <DialogTitle className="font-display text-sm sm:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    {title}
                  </DialogTitle>
                  <DialogDescription className="text-[11px] sm:text-xs text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                    {subtitle}
                  </DialogDescription>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                aria-label="Cerrar recarga Bre-B"
                className="h-8 w-8 rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] disabled:opacity-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </DialogHeader>

            {loadingConfig ? (
              <div
                className="py-12 flex flex-col items-center justify-center gap-3 text-xs font-mono text-[#334155] dark:text-[#CBD5E1]"
                role="status"
                aria-live="polite"
              >
                <Loader2 className="h-6 w-6 motion-safe:animate-spin text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                <span>Cargando datos Bre-B...</span>
              </div>
            ) : config && !config.can_request ? (
              <div className="p-5">
                <div className="rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[#E9A100] p-4 text-center space-y-2">
                  <ShieldAlert
                    className="w-8 h-8 text-[#0B0B0D] dark:text-[#E9A100] mx-auto"
                    aria-hidden="true"
                  />
                  <p className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Recarga gestionada por tu Taller
                  </p>
                  <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                    {config.blocked_reason ||
                      "Solo el dueño o gerente del taller puede solicitar recargas."}
                  </p>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex-1 flex flex-col min-h-0">
                <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
                  {/* Datos Bre-B */}
                  <div className="rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] p-4 flex items-center gap-4">
                    <div className="flex-1 space-y-1.5 min-w-0">
                      <span className="text-[10px] font-mono font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] block">
                        Llave Bre-B / Nequi / Bancolombia
                      </span>
                      <p className="text-xs font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                        {config?.payee_name || "KROVAL Seguridad"}
                      </p>
                      <p className="text-base font-mono font-black text-[#0B0B0D] dark:text-[#E2E8F0] select-all truncate tabular-telemetry">
                        {config?.payee_key || "Llave por configurar"}
                      </p>
                      {config?.payee_key && (
                        <button
                          type="button"
                          onClick={handleCopyKey}
                          className="inline-flex items-center gap-1.5 text-[11px] font-mono font-semibold px-2.5 py-1 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                        >
                          {copied ? (
                            <Check className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          <span>{copied ? "Llave copiada" : "Copiar llave"}</span>
                        </button>
                      )}
                    </div>

                    {config?.qr_url ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={resolveTopUpQrUrl(config.qr_url)}
                        alt="QR Bre-B KROVAL"
                        width={96}
                        height={96}
                        className="w-24 h-24 rounded-none border border-[#64748B] bg-[#FFFFFF] p-1 object-contain shrink-0"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] flex items-center justify-center shrink-0 text-[#334155] dark:text-[#CBD5E1]">
                        <QrCode className="w-9 h-9" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  {/* Montos */}
                  <div className="space-y-2">
                    <Label
                      htmlFor="breb-amount"
                      className="text-xs font-mono uppercase tracking-[0.06em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                    >
                      Monto transferido (COP)
                    </Label>
                    <div
                      role="group"
                      aria-label="Montos sugeridos"
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                    >
                      {presetAmounts.map((preset) => {
                        const isSelected = Number(amountInput) === preset
                        return (
                          <button
                            key={preset}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => setAmountInput(String(preset))}
                            className={`py-2 rounded-none font-mono font-bold text-xs border transition-colors motion-reduce:transition-none cursor-pointer tabular-telemetry focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                              isSelected
                                ? "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[#E2E8F0]"
                                : "bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#E8ECF4] dark:hover:bg-[#232429]"
                            }`}
                          >
                            {formatCOP(preset)}
                          </button>
                        )
                      })}
                    </div>
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-[#334155] dark:text-[#CBD5E1]"
                      >
                        $
                      </span>
                      <Input
                        id="breb-amount"
                        name="amount"
                        type="text"
                        inputMode="numeric"
                        value={amountInput}
                        onChange={(e) => setAmountInput(e.target.value.replace(/[^0-9]/g, ""))}
                        placeholder="50000"
                        className="pl-7 rounded-none font-mono tabular-telemetry"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="breb-reference"
                      className="text-xs font-mono uppercase tracking-[0.06em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                    >
                      Referencia o últimos 4 dígitos (opcional)
                    </Label>
                    <Input
                      id="breb-reference"
                      name="reference_hint"
                      type="text"
                      maxLength={12}
                      autoComplete="off"
                      value={referenceHint}
                      onChange={(e) => setReferenceHint(e.target.value)}
                      placeholder="Ej: M1234 o 4821"
                      className="rounded-none font-mono tabular-telemetry"
                    />
                  </div>

                  {/* Comprobante */}
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="breb-receipt-trigger"
                      className="text-xs font-mono uppercase tracking-[0.06em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                    >
                      Captura del comprobante
                    </Label>
                    <input
                      id="breb-receipt-input"
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      tabIndex={-1}
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      id="breb-receipt-trigger"
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={compressing || submitting}
                      className="w-full rounded-none border border-dashed border-[#64748B] hover:bg-[#E8ECF4] dark:hover:bg-[#232429] bg-[#FFFFFF] dark:bg-[#16181D] p-3.5 transition-colors motion-reduce:transition-none text-left cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    >
                      {compressing ? (
                        <p className="text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] text-center">
                          Optimizando imagen...
                        </p>
                      ) : receiptFile && previewUrl ? (
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={previewUrl}
                            alt="Vista previa comprobante"
                            width={48}
                            height={48}
                            className="w-12 h-12 rounded-none object-cover border border-[#64748B] shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                              {receiptFile.name}
                            </p>
                            <p className="text-[10px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                              {(receiptFile.size / 1024).toFixed(0)} KB · clic para cambiar
                            </p>
                          </div>
                          <CheckCircle2
                            className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0"
                            aria-hidden="true"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center gap-1 py-2 text-center">
                          <Upload
                            className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0]"
                            aria-hidden="true"
                          />
                          <span className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            Subir captura del comprobante
                          </span>
                          <span className="text-[10px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                            JPG, PNG o WEBP · compresión automática
                          </span>
                        </div>
                      )}
                    </button>
                  </div>

                  {config && !config.enabled && (
                    <div className="flex items-center gap-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317] p-2.5 rounded-none border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[#E9A100]">
                      <ShieldAlert
                        className="w-4 h-4 text-[#0B0B0D] dark:text-[#E9A100] shrink-0"
                        aria-hidden="true"
                      />
                      <span>Recargas Bre-B en configuración por el administrador.</span>
                    </div>
                  )}

                  {error && (
                    <div className="flex items-center gap-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#FFFFFF] dark:bg-[#16181D] p-2.5 rounded-none border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[#D91E36]">
                      <AlertCircle className="w-4 h-4 text-[#D91E36] shrink-0" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}
                </div>

                <div className="shrink-0 p-5 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317]">
                  <Button
                    type="submit"
                    size="lg"
                    disabled={submitting || compressing || config?.enabled === false}
                    className="w-full tabular-telemetry"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                        <span>Enviando comprobante...</span>
                      </>
                    ) : (
                      <span>
                        Enviar comprobante ({formatCOP(Number(amountInput) || 0)})
                      </span>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
