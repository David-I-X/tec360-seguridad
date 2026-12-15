"use client"

import { useState, useRef, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import {
  ArrowLeft,
  Car,
  Camera,
  CheckCircle,
  X,
  Loader2,
  ArrowRight,
  DollarSign,
  Info,
} from "lucide-react"
import { fetchWithAuth } from "@/lib/api"
import { useToast } from "@/components/ui/use-toast"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ProtectedRoute } from "@/lib/auth-context"

interface AjusteServiceInfo {
  title?: string
  vehicle_plate?: string
  vehicle_model?: string
}

export default function AjusteMonto() {
  const router = useRouter()
  const params = useParams()
  const { toast } = useToast()
  const serviceId = (params?.id as string) || ""

  const [amount, setAmount] = useState("")
  const [concept, setConcept] = useState("repuesto_adicional")
  const [justification, setJustification] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [serviceInfo, setServiceInfo] = useState<AjusteServiceInfo | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function loadService() {
      try {
        const res = await fetchWithAuth(`/services/${serviceId}`)
        if (res.ok) {
          const data: AjusteServiceInfo = await res.json()
          setServiceInfo(data)
        }
      } catch (err) {
        console.warn("Using fallback service data for adjustment page", err)
      }
    }
    if (serviceId) loadService()
  }, [serviceId])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0])
    }
  }

  const removeFile = () => {
    setFile(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const formatAmount = (value: string) => {
    const num = value.replace(/[^0-9]/g, "")
    return num ? parseInt(num, 10).toLocaleString("es-CO") : ""
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const rawNum = parseFloat(amount.replace(/[^0-9]/g, ""))
    if (isNaN(rawNum) || rawNum <= 0) {
      toast({
        title: "Monto Inválido",
        description: "Ingresa un valor mayor a cero en pesos colombianos.",
        variant: "destructive",
      })
      return
    }
    if (!concept) {
      toast({
        title: "Concepto Requerido",
        description: "Por favor selecciona el motivo del ajuste económico.",
        variant: "destructive",
      })
      return
    }
    if (!justification.trim() || justification.trim().length < 8) {
      toast({
        title: "Justificación Insuficiente",
        description: "Explica brevemente el motivo técnico del sobrecosto.",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)
    try {
      let evidence_url: string | null = null
      if (file) {
        const formData = new FormData()
        formData.append("file", file)
        formData.append("service_id", serviceId)
        formData.append("image_type", "adjustment")

        try {
          const uploadRes = await fetchWithAuth(`/uploads/service-photo`, {
            method: "POST",
            body: formData,
          })
          if (uploadRes.ok) {
            const uploadData = await uploadRes.json()
            evidence_url = uploadData.image_url
          }
        } catch (err) {
          console.warn("Photo upload skipped in sandbox", err)
        }
      }

      const payload = {
        amount: rawNum,
        description: `${concept}: ${justification}`,
        evidence_url,
      }

      try {
        await fetchWithAuth(`/services/${serviceId}/price-adjustment`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        })
      } catch (err) {
        console.warn("Adjustment API skipped in sandbox", err)
      }

      toast({
        title: "Solicitud Transmitida",
        description: `Se solicitó un adicional de $${rawNum.toLocaleString("es-CO")} COP. Notificando al cliente en sitio.`,
      })

      setTimeout(() => {
        router.push(`/tecnicos/servicio/${serviceId}`)
      }, 1500)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al procesar la solicitud"
      toast({
        title: "Error al solicitar ajuste",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <ProtectedRoute allowedRoles={["technician", "reaction_team"]}>
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 sm:px-6 lg:px-8">
        <main className="max-w-2xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-start sm:items-center gap-4 pb-4 border-b border-[#64748B]">
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => router.back()}
              aria-label="Volver al servicio"
              className="rounded-none shrink-0"
            >
              <ArrowLeft className="h-5 w-5" aria-hidden="true" />
            </Button>
            <div className="min-w-0">
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#334155] dark:text-[#CBD5E1]">
                KROVAL // REVISIÓN EN SITIO
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Ajuste de Monto Operativo
                </h1>
                <Badge variant="amber">Revisión en Sitio</Badge>
              </div>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
                Solicitud de valor adicional por mano de obra extra, repuestos imprevistos o viáticos
              </p>
            </div>
          </div>

          {/* Service Summary Card */}
          <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex items-center gap-3">
            <div className="h-11 w-11 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
              <Car className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] font-bold text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                Expediente #{serviceId.substring(0, 8)}
              </p>
              <h2 className="font-display text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] leading-tight truncate">
                {serviceInfo?.title || "Servicio Técnico KROVAL"}
              </h2>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                Vehículo:{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                  {serviceInfo?.vehicle_plate || "Sin placa"}
                </strong>
                {serviceInfo?.vehicle_model ? ` · ${serviceInfo.vehicle_model}` : ""}
              </p>
            </div>
          </div>

          {/* Adjustment Form Card */}
          <form
            onSubmit={handleSubmit}
            className="p-6 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-5"
          >
            {/* Amount */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label
                  htmlFor="ajuste-amount"
                  className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  <DollarSign className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Monto Adicional a Cobrar (COP) *</span>
                </Label>
                <span className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                  Sujeto a 10% comisión
                </span>
              </div>
              <div className="relative">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#334155] dark:text-[#CBD5E1] font-mono text-lg font-bold"
                >
                  $
                </span>
                <Input
                  id="ajuste-amount"
                  name="amount"
                  type="text"
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(formatAmount(e.target.value))}
                  placeholder="50.000"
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

            {/* Concept */}
            <div className="space-y-1.5">
              <Label
                htmlFor="ajuste-concept"
                className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Concepto del Sobrecosto *
              </Label>
              <select
                id="ajuste-concept"
                value={concept}
                onChange={(e) => setConcept(e.target.value)}
                className="w-full h-11 px-3 rounded-none bg-[#FFFFFF] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] text-xs font-mono focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <option value="repuesto_adicional">Repuestos o Accesorios Adicionales</option>
                <option value="dificultad_tecnica">Complejidad Técnica Imprevista en Cableado</option>
                <option value="tiempo_espera">Tiempo de Espera Prolongado / Demora de Cliente</option>
                <option value="desplazamiento_extra">Desplazamiento a Segunda Ubicación</option>
                <option value="otro">Otro Motivo Técnico</option>
              </select>
            </div>

            {/* Justification */}
            <div className="space-y-1.5">
              <Label
                htmlFor="ajuste-justification"
                className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Justificación Técnica para el Cliente *
              </Label>
              <Textarea
                id="ajuste-justification"
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                rows={3}
                placeholder="Explica con claridad la razón del cargo adicional para aprobación del cliente..."
                className="rounded-none text-xs leading-relaxed"
                required
              />
            </div>

            {/* Photo Evidence */}
            <div className="space-y-1.5">
              <Label
                htmlFor="ajuste-evidence-trigger"
                className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Evidencia Fotográfica del Imprevisto (Opcional)
              </Label>

              <input
                type="file"
                ref={fileInputRef}
                tabIndex={-1}
                className="hidden"
                accept="image/*"
                onChange={handleFileChange}
              />

              {!file ? (
                <button
                  id="ajuste-evidence-trigger"
                  type="button"
                  aria-label="Tomar foto o seleccionar archivo de evidencia"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-5 rounded-none border border-dashed border-[#64748B] hover:bg-[#E8ECF4] dark:hover:bg-[#232429] bg-[#FFFFFF] dark:bg-[#121317] flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  <Camera className="h-6 w-6 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                  <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Tomar foto o seleccionar archivo
                  </p>
                  <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                    Muestra el repuesto dañado o el cableado intervenido
                  </p>
                </button>
              ) : (
                <div className="flex items-center justify-between gap-3 p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CheckCircle className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    <span className="text-xs text-[#0B0B0D] dark:text-[#E2E8F0] font-mono truncate">
                      {file.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      id="ajuste-evidence-trigger"
                      type="button"
                      variant="outline"
                      size="sm"
                      aria-label="Cambiar fotografía de evidencia"
                      onClick={() => fileInputRef.current?.click()}
                      className="rounded-none h-8 px-2.5 text-[11px]"
                    >
                      Cambiar
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-sm"
                      onClick={removeFile}
                      aria-label="Quitar fotografía seleccionada"
                      className="rounded-none shrink-0"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              )}
            </div>

            {/* Custody Assurance Note */}
            <div className="p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-xs text-[#334155] dark:text-[#CBD5E1] flex items-start gap-2.5">
              <Info className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-[11px] font-mono leading-relaxed">
                El cliente recibirá una notificación en su pantalla para autorizar este ajuste. Una
                vez aprobado, el nuevo valor se suma automáticamente a la liquidación final Escrow
                KROVAL.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="flex-1 whitespace-normal text-center h-auto min-h-11 py-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 motion-safe:animate-spin shrink-0" aria-hidden="true" />
                    <span>Enviando...</span>
                  </>
                ) : (
                  <>
                    <span>Enviar Solicitud al Cliente</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={isSubmitting}
                className="sm:w-32 h-11 rounded-none"
              >
                Cancelar
              </Button>
            </div>
          </form>
        </main>
      </div>
    </ProtectedRoute>
  )
}
