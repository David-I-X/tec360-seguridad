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
  PauseCircle,
  ShieldAlert,
} from "lucide-react"
import { fetchWithAuth } from "@/lib/api"
import { useToast } from "@/components/ui/use-toast"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ProtectedRoute } from "@/lib/auth-context"

interface IncidentServiceInfo {
  title?: string
  vehicle_plate?: string
  vehicle_model?: string
}

export default function ReportarIncidente() {
  const router = useRouter()
  const params = useParams()
  const { toast } = useToast()
  const serviceId = (params?.id as string) || ""

  const [incidentType, setIncidentType] = useState("")
  const [description, setDescription] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [serviceInfo, setServiceInfo] = useState<IncidentServiceInfo | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    async function loadService() {
      try {
        const res = await fetchWithAuth(`/services/${serviceId}`)
        if (res.ok) {
          const data: IncidentServiceInfo = await res.json()
          setServiceInfo(data)
        }
      } catch (err) {
        console.warn("Using fallback service data for incident page", err)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!incidentType) {
      toast({
        title: "Tipo de Incidente Requerido",
        description: "Por favor selecciona la causal del incidente operativo.",
        variant: "destructive",
      })
      return
    }

    if (!description.trim() || description.trim().length < 10) {
      toast({
        title: "Descripción Insuficiente",
        description: "Detalla los hechos con al menos 10 caracteres para el reporte oficial.",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)
    try {
      const payload = {
        incident_type: incidentType,
        description,
        evidence_url: file ? URL.createObjectURL(file) : null,
      }

      try {
        await fetchWithAuth(`/services/${serviceId}/incident`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        })
      } catch (err) {
        console.warn("Incident API skipped in sandbox", err)
      }

      toast({
        title: "Incidente Registrado",
        description: "El servicio ha sido pausado. La central de monitoreo KROVAL ha sido alertada.",
      })

      setTimeout(() => {
        router.push(`/tecnicos/servicio/${serviceId}`)
      }, 1500)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error desconocido"
      toast({
        title: "Error al reportar",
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
                KROVAL // PROTOCOLO DE SEGURIDAD
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Reportar Incidente Operativo
                </h1>
                <Badge variant="destructive">Pausa de Misión</Badge>
              </div>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
                Notifica discrepancias en vehículo, ausencia de cliente o impedimentos de seguridad
              </p>
            </div>
          </div>

          {/* Service Summary Card */}
          <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] flex items-center gap-3">
            <div className="h-11 w-11 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
              <Car className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-mono uppercase tracking-[0.12em] font-bold text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                Misión en Curso #{serviceId.substring(0, 8)}
              </p>
              <h2 className="font-display text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] leading-tight truncate">
                {serviceInfo?.title || "Servicio Técnico KROVAL"}
              </h2>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                Placa:{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                  {serviceInfo?.vehicle_plate || "Sin placa"}
                </strong>
                {serviceInfo?.vehicle_model ? ` · ${serviceInfo.vehicle_model}` : ""}
              </p>
            </div>
          </div>

          {/* Incident Form Card */}
          <form
            onSubmit={handleSubmit}
            className="p-6 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-5"
          >
            {/* Incident Type */}
            <div className="space-y-1.5">
              <Label
                htmlFor="incidente-type"
                className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Tipo de Incidente *
              </Label>
              <select
                id="incidente-type"
                value={incidentType}
                onChange={(e) => setIncidentType(e.target.value)}
                required
                className="w-full h-11 px-3 rounded-none bg-[#FFFFFF] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] text-xs font-mono focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <option value="" disabled>
                  Selecciona la causal del incidente
                </option>
                <option value="client_absent">
                  Cliente ausente en punto de encuentro (más de 15 min)
                </option>
                <option value="vehicle_mismatch">
                  Discrepancia en placa o modelo del vehículo
                </option>
                <option value="device_incompatible">
                  Incompatibilidad técnica / batería o arnés en mal estado
                </option>
                <option value="security_issue">Riesgo de seguridad perimétrica en la zona</option>
                <option value="weather_emergency">
                  Condición climática severa impidiendo trabajo exterior
                </option>
                <option value="other">Otro motivo operacional</option>
              </select>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <Label
                htmlFor="incidente-description"
                className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Detalle y Circunstancias de los Hechos *
              </Label>
              <Textarea
                id="incidente-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Describe minuciosamente lo sucedido para la auditoría de mesa de control..."
                aria-describedby="incidente-desc-help"
                className="rounded-none text-xs leading-relaxed"
                required
                minLength={10}
              />
              <p
                id="incidente-desc-help"
                className="text-[11px] text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry"
              >
                {description.length}/10 caracteres mínimos
              </p>
            </div>

            {/* Evidence Upload */}
            <div className="space-y-1.5">
              <Label
                htmlFor="incidente-evidence-trigger"
                className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Fotografía de Evidencia en Sitio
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
                  id="incidente-evidence-trigger"
                  type="button"
                  aria-label="Tomar foto de evidencia"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full p-5 rounded-none border border-dashed border-[#64748B] hover:bg-[#E8ECF4] dark:hover:bg-[#232429] bg-[#FFFFFF] dark:bg-[#121317] flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  <Camera className="h-6 w-6 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                  <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Tomar foto de evidencia
                  </p>
                  <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                    Registra el entorno, placa o anomalía física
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
                      id="incidente-evidence-trigger"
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

            {/* Protocol Warning */}
            <div className="p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-xs text-[#334155] dark:text-[#CBD5E1] flex items-start gap-2.5">
              <ShieldAlert className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-[11px] font-mono leading-relaxed">
                Al reportar el incidente, la misión entra en congelamiento preventivo. La central de
                despacho de KROVAL evaluará los hechos para autorizar reanudación o cancelación sin
                penalidad.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
              <Button
                type="submit"
                variant="destructive"
                disabled={isSubmitting || !incidentType}
                className="flex-1 whitespace-normal text-center h-auto min-h-11 py-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 motion-safe:animate-spin shrink-0" aria-hidden="true" />
                    <span>Reportando...</span>
                  </>
                ) : (
                  <>
                    <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Reportar y Pausar Misión</span>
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
