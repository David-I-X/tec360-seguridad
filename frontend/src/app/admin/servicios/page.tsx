"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Image from "next/image"
import {
  Activity,
  Ban,
  Camera,
  CheckCircle,
  Clock,
  FileSpreadsheet,
  Layers,
  Loader2,
  Lock,
  MapPin,
  Phone,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
  Wrench,
} from "lucide-react"
import { toast } from "react-hot-toast"
import { format } from "date-fns"
import { es } from "date-fns/locale"
import api, { DispatchAnalytics, getDispatchAnalytics } from "@/lib/api"
import { cn, getImageUrl } from "@/lib/utils"
import { DispatchTelemetryPanel } from "@/components/admin/dispatch-telemetry-panel"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

/* ─── Types ──────────────────────────────────────── */
interface ServiceMetadata {
  supplies_provider?: string
  service_category?: string
  supplies_notes?: string
  vehicle_color?: string
  stolen_datetime?: string
  has_gps?: string
  gps_brand?: string
  police_report_number?: string
}

interface AdminService {
  id: string
  title: string
  service_type: string
  status: string
  service_address: string
  estimated_price: number | null
  vehicle_plate: string | null
  client_id: string
  client_name: string | null
  client_phone: string | null
  technician_id: string | null
  technician_name: string | null
  created_at: string
}

interface ServiceDetail extends AdminService {
  description?: string
  scheduled_date?: string
  service_city?: string
  vehicle_type?: string
  vehicle_model?: string
  service_metadata?: ServiceMetadata
  client?: { full_name?: string; phone?: string; email?: string }
  technician?: { full_name?: string; phone?: string; average_rating?: number }
}

interface ServicePhoto {
  id: string
  image_url: string
  image_type: "before" | "during" | "after"
  created_at: string
}

interface RawServiceImage {
  id: string
  public_url?: string
  image_url?: string
  image_type: "before" | "during" | "after"
  created_at: string
}

/* ─── Pillars and Isolation ───────────────────────── */
export type PillarKey = "all" | "instalaciones" | "reaccion" | "mecanica"

export interface PillarInfo {
  key: PillarKey
  label: string
  icon: string
  badgeBg: string
  badgeBorder: string
  badgeText: string
  accentColor: string
}

export function getPillarInfo(serviceType: string): PillarInfo {
  if (serviceType === "vehicle_recovery") {
    return {
      key: "reaccion",
      label: "REACCIÓN INMEDIATA 24/7",
      icon: "24/7",
      badgeBg: "bg-[#E8ECF4] dark:bg-[#121317]",
      badgeBorder: "border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      badgeText: "text-[#0B0B0D] dark:text-[#E2E8F0]",
      accentColor: "#D91E36",
    }
  }
  if (
    [
      "oil_change",
      "tire_change",
      "battery_service",
      "brake_service",
      "chain_kit_service",
      "spark_bulbs_wipers",
    ].includes(serviceType)
  ) {
    return {
      key: "mecanica",
      label: "MECÁNICA EXPRESS",
      icon: "MEC",
      badgeBg: "bg-[#E8ECF4] dark:bg-[#121317]",
      badgeBorder: "border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      badgeText: "text-[#0B0B0D] dark:text-[#E2E8F0]",
      accentColor: "#E9A100",
    }
  }
  return {
    key: "instalaciones",
    label: "INSTALACIONES VEHICULARES",
    icon: "GPS",
    badgeBg: "bg-[#E8ECF4] dark:bg-[#121317]",
    badgeBorder: "border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
    badgeText: "text-[#0B0B0D] dark:text-[#E2E8F0]",
    accentColor: "#5A29E4",
  }
}

function PillarIcon({ pillar }: { pillar: PillarKey }) {
  if (pillar === "reaccion") {
    return <ShieldAlert className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
  }
  if (pillar === "mecanica") {
    return <Wrench className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
  }
  return <MapPin className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
}

/* ─── Status helpers ─────────────────────────────── */
const STATUS_CONFIG: Record<string, { label: string; railClass: string }> = {
  pending: {
    label: "En cola",
    railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
  },
  assigned: {
    label: "Asignado",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
  },
  en_route: {
    label: "En camino",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
  },
  arrived: {
    label: "En sitio",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
  },
  in_progress: {
    label: "En progreso",
    railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
  },
  completed: {
    label: "Completado",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
  },
  confirmed: {
    label: "Confirmado",
    railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
  },
  cancelled: {
    label: "Cancelado",
    railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
  },
  quoted: {
    label: "Cotizado",
    railClass: "border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]",
  },
}

const TYPE_LABELS: Record<string, string> = {
  gps_installation: "Instalación GPS 4G + Corte",
  gps_maintenance: "Mantenimiento GPS",
  alarm_installation: "Instalación Alarma",
  alarm_maintenance: "Mantenimiento Alarma",
  camera_installation: "Instalación Dashcam HD",
  camera_maintenance: "Mantenimiento Dashcam",
  oil_change: "Cambio de Aceite Sintético",
  tire_change: "Cambio de Llantas",
  battery_service: "Batería / Sistema Eléctrico",
  brake_service: "Pastillas de Freno",
  chain_kit_service: "Kit de Arrastre",
  spark_bulbs_wipers: "Vehículo no enciende",
  vehicle_recovery: "Equipo Reacción Inmediata 24/7",
  other: "Servicio Especializado",
}

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status] || {
    label: "EN REVISIÓN",
    railClass: "border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]",
  }
  return (
    <span
      className={`inline-flex items-center text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-[2px] border border-[#64748B] ${cfg.railClass} bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] uppercase whitespace-nowrap`}
    >
      {cfg.label}
    </span>
  )
}

/* ─── Photo stage labels ─────────────────────────── */
const PHOTO_LABELS: Record<"before" | "during" | "after", { label: string }> = {
  before: { label: "Recepción inicial" },
  during: { label: "Ejecución técnica" },
  after: { label: "Entrega verificada" },
}

/* ─── Detail drawer ──────────────────────────────── */
function ServiceDetailDrawer({
  serviceId,
  onClose,
  onUpdated,
}: {
  serviceId: string | null
  onClose: () => void
  onUpdated?: () => void
}) {
  const [detail, setDetail] = useState<ServiceDetail | null>(null)
  const [photos, setPhotos] = useState<ServicePhoto[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null)
  const [forceClosing, setForceClosing] = useState(false)
  const [forceCloseReason, setForceCloseReason] = useState("")
  const [showForceCloseBox, setShowForceCloseBox] = useState(false)

  const handleForceClose = async () => {
    if (!serviceId) return
    const reason = forceCloseReason.trim() || "Cerrado administrativamente desde Centro de Control"
    try {
      setForceClosing(true)
      await api.post(`/admin/services/${serviceId}/force-close?reason=${encodeURIComponent(reason)}`, {})
      toast.success("Servicio cancelado/cerrado forzosamente")
      setDetail((prev) => (prev ? { ...prev, status: "cancelled" } : prev))
      setShowForceCloseBox(false)
      onUpdated?.()
    } catch {
      toast.error("No se pudo forzar el cierre del servicio")
    } finally {
      setForceClosing(false)
    }
  }

  useEffect(() => {
    if (!serviceId) {
      setDetail(null)
      setPhotos([])
      setSelectedPhoto(null)
      setShowForceCloseBox(false)
      setForceCloseReason("")
      return
    }
    let cancelled = false
    const fetchAll = async () => {
      setLoading(true)
      try {
        const [detailRes, photoRes] = await Promise.allSettled([
          api.get(`/admin/services/${serviceId}`),
          api.get(`/images/services/${serviceId}`),
        ])
        if (cancelled) return
        if (detailRes.status === "fulfilled") setDetail(detailRes.value.data)
        if (photoRes.status === "fulfilled") {
          const rawImages: RawServiceImage[] =
            photoRes.value.data.images || photoRes.value.data.photos || []
          setPhotos(
            rawImages.map((img) => ({
              id: img.id,
              image_url: img.public_url || img.image_url || "",
              image_type: img.image_type,
              created_at: img.created_at,
            }))
          )
        }
      } catch {
        if (!cancelled) toast.error("Error cargando expediente del servicio")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    fetchAll()
    return () => {
      cancelled = true
    }
  }, [serviceId])

  const PHOTO_ORDER: Array<"before" | "during" | "after"> = ["before", "during", "after"]
  const pillar = detail ? getPillarInfo(detail.service_type) : null

  return (
    <>
      <Sheet open={Boolean(serviceId)} onOpenChange={(open) => { if (!open) onClose() }}>
        <SheetContent
          side="right"
          className="w-full sm:max-w-xl bg-[#FFFFFF] dark:bg-[#16181D] border-l border-[#64748B] rounded-none p-0 overflow-y-auto overscroll-contain gap-0"
        >
          <SheetHeader className="p-5 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <SheetTitle className="font-display text-base font-extrabold uppercase tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
                    {detail?.title || "Expediente del Servicio"}
                  </SheetTitle>
                  {detail?.vehicle_plate && (
                    <span className="px-2 py-0.5 rounded-[2px] font-mono font-bold text-xs bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B]">
                      {detail.vehicle_plate}
                    </span>
                  )}
                </div>
                <SheetDescription className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 truncate tabular-telemetry">
                  ID: #{serviceId}
                </SheetDescription>
              </div>
              {detail?.status && <StatusBadge status={detail.status} />}
            </div>
          </SheetHeader>

          {loading ? (
            <div
              role="status"
              aria-live="polite"
              className="flex flex-col items-center justify-center h-80 space-y-3 p-6"
            >
              <Loader2 className="w-7 h-7 animate-spin motion-reduce:animate-none text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] uppercase tracking-wider text-center">
                Cargando telemetría y custodia del servicio...
              </p>
            </div>
          ) : !detail ? (
            <div className="p-8 text-center font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
              No se pudo cargar el expediente.
            </div>
          ) : (
            <div className="p-5 space-y-6">
              {/* Pillar & Escrow Guarantee */}
              <div className="p-4 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-[11px] font-mono font-bold border",
                    pillar?.badgeBg,
                    pillar?.badgeBorder,
                    pillar?.badgeText
                  )}
                >
                  {pillar && <PillarIcon pillar={pillar.key} />}
                  <span>{pillar?.label}</span>
                </span>
                <div className="flex items-center gap-1.5 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] font-mono font-medium tabular-telemetry">
                  <Lock className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
                  <span>
                    Custodia Escrow:{" "}
                    <strong>
                      {detail.estimated_price
                        ? `$${detail.estimated_price.toLocaleString("es-CO")} COP`
                        : "Por cotizar"}
                    </strong>
                  </span>
                </div>
              </div>

              {/* General info */}
              <section className="space-y-3">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-2">
                  <Layers className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  <span>Datos del Servicio &amp; Vehículo</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B]">
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mb-1">
                      Tipo Operativo
                    </p>
                    <p className="text-sm font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      {TYPE_LABELS[detail.service_type] || detail.service_type}
                    </p>
                  </div>
                  <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B]">
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mb-1">
                      Custodia KROVAL Escrow
                    </p>
                    <p className="text-sm font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                      {detail.estimated_price
                        ? `$${detail.estimated_price.toLocaleString("es-CO")} COP`
                        : "Por cotizar"}
                    </p>
                  </div>
                  <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B] sm:col-span-2">
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mb-1 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                      <span>Dirección de Operación</span>
                    </p>
                    <p className="text-sm font-medium text-[#0B0B0D] dark:text-[#E2E8F0]">
                      {detail.service_address}
                    </p>
                    {detail.service_city && (
                      <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                        {detail.service_city}
                      </p>
                    )}
                  </div>
                  {detail.scheduled_date && (
                    <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B] sm:col-span-2">
                      <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mb-1 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                        <span>Fecha Programada</span>
                      </p>
                      <p className="text-sm font-medium text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                        {format(new Date(detail.scheduled_date), "PPP 'a las' p", { locale: es })}
                      </p>
                    </div>
                  )}
                  <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B]">
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mb-1">
                      Fecha de Creación
                    </p>
                    <p className="text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                      {format(new Date(detail.created_at), "dd MMM yyyy · HH:mm", { locale: es })}
                    </p>
                  </div>
                  <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B]">
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mb-1">
                      Vehículo Asignado
                    </p>
                    <p className="text-xs font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      {detail.vehicle_model || detail.vehicle_type || "No especificado"}
                    </p>
                  </div>
                </div>

                {detail.description && (
                  <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B]">
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mb-1">
                      Instrucciones / Descripción
                    </p>
                    <p className="text-xs text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed">
                      {detail.description}
                    </p>
                  </div>
                )}

                {detail.service_metadata?.supplies_provider && (
                  <div
                    className={cn(
                      "rounded-none p-4 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317]",
                      detail.service_metadata?.service_category === "installations"
                        ? "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                        : "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]"
                    )}
                  >
                    <p className="text-[11px] mb-2 font-mono font-bold uppercase tracking-wider text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {detail.service_metadata?.service_category === "installations"
                          ? "Dispositivo & Equipo de Seguridad"
                          : "Insumos & Repuestos de Mecánica"}
                      </span>
                    </p>
                    <div className="space-y-1.5 text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
                      <div>
                        <span className="text-[#334155] dark:text-[#CBD5E1]">
                          {detail.service_metadata?.service_category === "installations"
                            ? "Origen de Dispositivo:"
                            : "Origen de Repuestos:"}
                        </span>{" "}
                        <span className="font-semibold">
                          {detail.service_metadata?.service_category === "installations"
                            ? detail.service_metadata.supplies_provider === "client"
                              ? "Cliente suministra dispositivo"
                              : "Técnico Certificado KROVAL suministra equipo"
                            : detail.service_metadata.supplies_provider === "client"
                              ? "Cliente suministra repuestos"
                              : "Técnico Certificado KROVAL suministra repuestos"}
                        </span>
                      </div>
                      {detail.service_metadata.supplies_notes && (
                        <div>
                          <span className="text-[#334155] dark:text-[#CBD5E1]">Referencia:</span>{" "}
                          <span className="font-mono text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {detail.service_metadata.supplies_notes}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {detail.service_type === "vehicle_recovery" && detail.service_metadata && (
                  <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-4 border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]">
                    <p className="text-[11px] text-[#0B0B0D] dark:text-[#E2E8F0] mb-2 font-mono font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Telemetría de Recuperación 24/7</span>
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
                      {detail.vehicle_type && (
                        <div>
                          <span className="text-[#334155] dark:text-[#CBD5E1]">Tipo:</span>{" "}
                          <span className="font-semibold">
                            {detail.vehicle_type === "car" ? "Carro" : "Moto"}
                          </span>
                        </div>
                      )}
                      {detail.vehicle_model && (
                        <div>
                          <span className="text-[#334155] dark:text-[#CBD5E1]">Modelo:</span>{" "}
                          <span className="font-semibold">{detail.vehicle_model}</span>
                        </div>
                      )}
                      {detail.vehicle_plate && (
                        <div>
                          <span className="text-[#334155] dark:text-[#CBD5E1]">Placa:</span>{" "}
                          <span className="font-mono font-bold">{detail.vehicle_plate}</span>
                        </div>
                      )}
                      {detail.service_metadata.vehicle_color && (
                        <div>
                          <span className="text-[#334155] dark:text-[#CBD5E1]">Color:</span>{" "}
                          <span className="font-semibold">{detail.service_metadata.vehicle_color}</span>
                        </div>
                      )}
                      {detail.service_metadata.stolen_datetime && (
                        <div className="sm:col-span-2 tabular-telemetry">
                          <span className="text-[#334155] dark:text-[#CBD5E1]">Hora Alerta:</span>{" "}
                          <span className="font-mono">
                            {new Date(detail.service_metadata.stolen_datetime).toLocaleString("es-CO")}
                          </span>
                        </div>
                      )}
                      {detail.service_metadata.has_gps && (
                        <div>
                          <span className="text-[#334155] dark:text-[#CBD5E1]">GPS:</span>{" "}
                          <span className="font-semibold">
                            {detail.service_metadata.has_gps === "yes"
                              ? `Sí (${detail.service_metadata.gps_brand || "Activo"})`
                              : "No"}
                          </span>
                        </div>
                      )}
                      {detail.service_metadata.police_report_number && (
                        <div className="sm:col-span-2">
                          <span className="text-[#334155] dark:text-[#CBD5E1]">Radicado Policía:</span>{" "}
                          <span className="font-mono font-semibold">
                            {detail.service_metadata.police_report_number}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* Client & Certified Specialist */}
              <section className="space-y-3">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  <span>Personal Involucrado</span>
                </h3>
                <div className="grid gap-3">
                  <div className="flex items-center gap-3 bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B]">
                    <div className="w-10 h-10 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] flex items-center justify-center shrink-0">
                      <User className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                        Cliente Titular
                      </p>
                      <p className="text-sm font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                        {detail.client?.full_name ||
                          detail.client_name ||
                          `${detail.client_id?.substring(0, 12)}...`}
                      </p>
                      {(detail.client?.phone || detail.client_phone) && (
                        <a
                          href={`tel:${detail.client?.phone || detail.client_phone}`}
                          className="min-h-6 py-0.5 text-xs font-mono text-[#5A29E4] dark:text-[#E2E8F0] hover:underline inline-flex items-center gap-1 mt-0.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                        >
                          <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{detail.client?.phone || detail.client_phone}</span>
                        </a>
                      )}
                    </div>
                  </div>

                  {detail.technician_id ? (
                    <div className="flex items-center gap-3 bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B]">
                      <div className="w-10 h-10 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                            Técnico Certificado KROVAL
                          </p>
                          {detail.technician?.average_rating ? (
                            <span className="text-[11px] font-mono font-bold text-[#0B0B0D] dark:text-[#E9A100] tabular-telemetry">
                              {Number(detail.technician.average_rating).toFixed(1)}/5
                            </span>
                          ) : null}
                        </div>
                        <p className="text-sm font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                          {detail.technician?.full_name || detail.technician_name || "Especialista KROVAL"}
                        </p>
                        {detail.technician?.phone && (
                          <a
                            href={`tel:${detail.technician.phone}`}
                            className="min-h-6 py-0.5 text-xs font-mono text-[#5A29E4] dark:text-[#E2E8F0] hover:underline inline-flex items-center gap-1 mt-0.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                          >
                            <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{detail.technician.phone}</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-[#E8ECF4] dark:bg-[#121317] rounded-none p-3 border border-[#64748B] text-center">
                      <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                        En cola de asignación algorítmica de proximidad
                      </p>
                    </div>
                  )}
                </div>
              </section>

              {/* Photo evidence */}
              <section className="space-y-3">
                <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-2">
                  <Camera className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  <span className="tabular-telemetry">Evidencias Fotográficas Auditadas ({photos.length}/3)</span>
                </h3>
                <div className="grid grid-cols-3 gap-3">
                  {PHOTO_ORDER.map((photoType) => {
                    const photo = photos.find((p) => p.image_type === photoType)
                    const meta = PHOTO_LABELS[photoType]
                    const resolvedUrl = photo ? getImageUrl(photo.image_url) : undefined
                    return (
                      <div key={photoType} className="flex flex-col gap-1.5">
                        {photo && resolvedUrl ? (
                          <button
                            type="button"
                            onClick={() => setSelectedPhoto(resolvedUrl)}
                            aria-label={`Ampliar evidencia: ${meta.label}`}
                            className="relative aspect-square w-full rounded-[2px] border border-[#5A29E4] dark:border-[#E2E8F0] overflow-hidden cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                          >
                            <Image
                              src={resolvedUrl}
                              alt={meta.label}
                              fill
                              unoptimized
                              sizes="(max-width: 640px) 30vw, 180px"
                              className="object-cover"
                            />
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-[2px] bg-[#0B0B0D] text-[#FFFFFF] border border-[#E2E8F0] flex items-center justify-center">
                              <CheckCircle className="w-3 h-3" aria-hidden="true" />
                            </span>
                          </button>
                        ) : (
                          <div className="aspect-square rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col items-center justify-center gap-1 p-2">
                            <Camera className="w-5 h-5 text-[#334155] dark:text-[#CBD5E1]" aria-hidden="true" />
                            <p className="text-[10px] font-mono text-[#334155] dark:text-[#CBD5E1] text-center">
                              Pendiente
                            </p>
                          </div>
                        )}
                        <p className="text-[11px] text-center font-mono leading-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {meta.label}
                        </p>
                      </div>
                    )
                  })}
                </div>
                {photos.length === 3 ? (
                  <p className="text-xs text-[#0B0B0D] dark:text-[#E2E8F0] text-center font-mono font-semibold bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] p-2">
                    Protocolo fotográfico 3/3 completado y sellado en Escrow
                  </p>
                ) : (
                  <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] text-center font-mono">
                    Requiere 3 capturas obligatorias para liberación de fondos
                  </p>
                )}
              </section>

              {/* Administrative Force-Close Control */}
              {!["completed", "confirmed", "cancelled"].includes(detail.status) && (
                <section className="pt-3 border-t border-[#64748B] space-y-2.5">
                  {!showForceCloseBox ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowForceCloseBox(true)}
                      className="w-full rounded-[2px] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-xs font-mono font-bold gap-2 whitespace-normal text-center h-auto min-h-10 py-2"
                    >
                      <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Forzar Cierre / Cancelar Servicio Atascado</span>
                    </Button>
                  ) : (
                    <div className="p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] space-y-3 font-mono text-xs">
                      <label
                        htmlFor="force-close-reason"
                        className="block font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]"
                      >
                        Motivo de cierre administrativo:
                      </label>
                      <input
                        id="force-close-reason"
                        type="text"
                        value={forceCloseReason}
                        onChange={(e) => setForceCloseReason(e.target.value)}
                        placeholder="Ej: Solicitud del cliente o servicio duplicado..."
                        className="w-full px-3 py-2 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] text-base md:text-xs focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      />
                      <div className="flex flex-col-reverse sm:flex-row justify-end gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setShowForceCloseBox(false)}
                          className="rounded-[2px] text-xs font-mono h-auto min-h-9 py-2"
                        >
                          Volver
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={forceClosing}
                          onClick={handleForceClose}
                          className="rounded-[2px] bg-[#FFFFFF] hover:bg-[#E8ECF4] dark:bg-[#16181D] dark:hover:bg-[#121317] hover:underline text-[#0B0B0D] hover:text-[#0B0B0D] dark:text-[#E2E8F0] dark:hover:text-[#E2E8F0] border border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#D91E36] dark:border-l-[#D91E36] focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] text-xs font-mono font-bold h-auto min-h-9 py-2"
                        >
                          {forceClosing ? "Cerrando..." : "Confirmar Cierre"}
                        </Button>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Photo Lightbox (Radix Dialog) */}
      <Dialog open={Boolean(selectedPhoto)} onOpenChange={(open) => { if (!open) setSelectedPhoto(null) }}>
        <DialogContent className="z-[60] sm:max-w-4xl bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-4 sm:p-6 overscroll-contain">
          <DialogHeader className="pr-14">
            <DialogTitle className="font-display text-base font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
              Evidencia Fotográfica Auditada
            </DialogTitle>
            <DialogDescription className="sr-only">
              Vista ampliada de fotografía registrada durante el servicio.
            </DialogDescription>
          </DialogHeader>
          {selectedPhoto && (
            <div className="relative w-full h-[65vh] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
              <Image
                src={selectedPhoto}
                alt="Evidencia fotográfica ampliada"
                fill
                unoptimized
                sizes="90vw"
                className="object-contain"
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}

/* ─── Main page ──────────────────────────────────── */
export default function AdminServicesPage() {
  const [services, setServices] = useState<AdminService[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [statusFilter, setStatusFilter] = useState("")
  const [selectedPillar, setSelectedPillar] = useState<PillarKey>("all")
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("search") || ""
    }
    return ""
  })
  const [viewMode, setViewMode] = useState<"services" | "telemetry">("services")
  const [dispatchMetrics, setDispatchMetrics] = useState<DispatchAnalytics | null>(null)

  useEffect(() => {
    getDispatchAnalytics(30)
      .then((data) => setDispatchMetrics(data))
      .catch(() => {})
  }, [])

  const fetchServices = useCallback(async (customSearch: string, customStatus: string) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.append("limit", "100")
      if (customStatus) params.append("status", customStatus)
      const trimmedSearch = customSearch.trim()
      if (trimmedSearch.length >= 1) params.append("search", trimmedSearch)

      const response = await api.get(`/admin/services?${params.toString()}`)
      const items: AdminService[] = response.data.items || []
      setServices(items)
      setTotal(response.data.total ?? items.length)
    } catch {
      toast.error("Error al cargar servicios operativos")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const t = setTimeout(() => {
      fetchServices(searchQuery, statusFilter)
    }, 250)
    return () => clearTimeout(t)
  }, [fetchServices, searchQuery, statusFilter])

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return services.filter((s) => {
      if (selectedPillar !== "all" && getPillarInfo(s.service_type).key !== selectedPillar) {
        return false
      }
      if (!q) return true
      return (
        s.title?.toLowerCase().includes(q) ||
        s.vehicle_plate?.toLowerCase().includes(q) ||
        s.client_name?.toLowerCase().includes(q) ||
        s.client_phone?.toLowerCase().includes(q) ||
        s.technician_name?.toLowerCase().includes(q) ||
        s.service_address?.toLowerCase().includes(q) ||
        s.id?.toLowerCase().includes(q)
      )
    })
  }, [services, selectedPillar, searchQuery])

  const counts = useMemo(() => {
    const inst = services.filter((s) => getPillarInfo(s.service_type).key === "instalaciones").length
    const reac = services.filter((s) => getPillarInfo(s.service_type).key === "reaccion").length
    const mec = services.filter((s) => getPillarInfo(s.service_type).key === "mecanica").length
    const active = services.filter((s) => !["completed", "confirmed", "cancelled"].includes(s.status)).length
    const enRoute = services.filter((s) => s.status === "en_route").length
    const inProg = services.filter((s) => ["arrived", "in_progress", "assigned"].includes(s.status)).length
    const critical = services.filter(
      (s) =>
        s.service_type === "vehicle_recovery" &&
        !["completed", "confirmed", "cancelled"].includes(s.status)
    ).length
    return { inst, reac, mec, active, enRoute, inProg, critical }
  }, [services])

  const handleExport = () => {
    if (filteredServices.length === 0) {
      toast.error("No hay servicios en la lista actual para exportar")
      return
    }
    const headers = [
      "ID",
      "Titulo",
      "Tipo",
      "Estado",
      "Placa",
      "Cliente",
      "Telefono",
      "Especialista",
      "Direccion",
      "Precio_COP",
      "Fecha",
    ]
    const rows = filteredServices.map((s) => [
      s.id,
      `"${(s.title || "").replace(/"/g, '""')}"`,
      s.service_type,
      s.status,
      s.vehicle_plate || "",
      `"${(s.client_name || "").replace(/"/g, '""')}"`,
      s.client_phone || "",
      `"${(s.technician_name || "").replace(/"/g, '""')}"`,
      `"${(s.service_address || "").replace(/"/g, '""')}"`,
      String(s.estimated_price ?? 0),
      s.created_at,
    ])
    const csvContent =
      "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csvContent))
    link.setAttribute("download", `orva_servicios_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exportados ${filteredServices.length} servicios a CSV`)
  }

  const p50Label =
    dispatchMetrics?.assignment_p50_seconds !== null &&
    dispatchMetrics?.assignment_p50_seconds !== undefined
      ? `${Math.round(dispatchMetrics.assignment_p50_seconds)}s`
      : "—"
  const p95Label =
    dispatchMetrics?.assignment_p95_seconds !== null &&
    dispatchMetrics?.assignment_p95_seconds !== undefined
      ? `${Math.round(dispatchMetrics.assignment_p95_seconds)}s`
      : "—"
  const acceptanceRateLabel =
    dispatchMetrics?.overall_acceptance_rate !== null &&
    dispatchMetrics?.overall_acceptance_rate !== undefined
      ? `${dispatchMetrics.overall_acceptance_rate}%`
      : "0%"

  return (
    <>
      <div className="space-y-6 font-sans text-[#0B0B0D] dark:text-[#E2E8F0]">
        {/* Executive Header */}
        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#334155] dark:text-[#CBD5E1]">
              Despacho Central · KROVAL Operations
            </p>
            <h1 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0]">
              Supervisión de Servicios y Telemetría de Despacho
            </h1>
            <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
              Control operativo central en tiempo real · Asignación por olas y custodia KROVAL Escrow
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleExport}
              className="rounded-[2px] font-mono text-xs font-bold gap-1.5 h-auto min-h-10 py-2"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Exportar CSV</span>
            </Button>
          </div>
        </div>

        {/* Top Telemetry KPI Matrix */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-4">
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
              <Clock className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <span>TIEMPO ASIGNACIÓN (P50/P95)</span>
            </span>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {p50Label}
            </p>
            <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 tabular-telemetry">
              p95: {p95Label} · Despacho Olas V2
            </p>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-4">
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
              <Activity className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <span>TASA DE ACEPTACIÓN GLOBAL</span>
            </span>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {acceptanceRateLabel}
            </p>
            <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 tabular-telemetry">
              {dispatchMetrics?.total_offers_sent ?? 0} ofertas enviadas (30d)
            </p>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-none p-4">
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
              <span>SERVICIOS ACTIVOS EN CALLE</span>
            </span>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {counts.active} activos
            </p>
            <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 tabular-telemetry">
              {counts.enRoute} en camino · {counts.inProg} en ejecución
            </p>
          </div>

          <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] rounded-none p-4">
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <span>REACCIÓN INMEDIATA 24/7</span>
            </span>
            <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {counts.critical} críticos
            </p>
            <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 tabular-telemetry">
              {counts.reac} alertas totales en listado
            </p>
          </div>
        </div>

        {/* Main Content Box + Radix View Tabs */}
        <Tabs
          value={viewMode}
          onValueChange={(v) => setViewMode(v as "services" | "telemetry")}
          className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none overflow-hidden gap-0"
        >
          <div className="px-4 sm:px-6 py-4 border-b border-[#64748B] space-y-4">
            <TabsList
              aria-label="Modo de visualización de despacho"
              className="w-full sm:w-fit max-w-full overflow-x-auto justify-start flex-nowrap rounded-none p-1"
            >
              <TabsTrigger
                value="services"
                className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
              >
                <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="tabular-telemetry">Servicios Activos ({total})</span>
              </TabsTrigger>
              <TabsTrigger
                value="telemetry"
                className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
              >
                <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Telemetría Despacho</span>
              </TabsTrigger>
            </TabsList>

            {viewMode === "services" && (
              <div className="flex flex-col xl:flex-row items-stretch xl:items-center gap-3">
                <search className="relative flex-1 min-w-0">
                  <label htmlFor="servicios-search" className="sr-only">
                    Buscar placa, cliente, ID o dirección
                  </label>
                  <Search
                    className="w-4 h-4 text-[#334155] dark:text-[#CBD5E1] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="servicios-search"
                    type="search"
                    placeholder="Buscar placa, cliente, ID o dirección..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-base md:text-sm font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  />
                </search>

                <div className="flex items-center gap-2 overflow-x-auto flex-nowrap pb-1 xl:pb-0">
                  <button
                    type="button"
                    aria-pressed={selectedPillar === "all"}
                    onClick={() => setSelectedPillar("all")}
                    className={cn(
                      "px-3 py-2 rounded-[2px] text-xs font-mono font-bold uppercase whitespace-nowrap border border-[#64748B] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                      selectedPillar === "all"
                        ? "bg-[#0B0B0D] text-[#FFFFFF] dark:bg-[#E2E8F0] dark:text-[#0B0B0D]"
                        : "bg-[#E8ECF4] text-[#334155] dark:bg-[#121317] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#FFFFFF]"
                    )}
                  >
                    Todos ({total})
                  </button>
                  <button
                    type="button"
                    aria-pressed={selectedPillar === "instalaciones"}
                    onClick={() => setSelectedPillar("instalaciones")}
                    className={cn(
                      "px-3 py-2 rounded-[2px] text-xs font-mono font-bold uppercase whitespace-nowrap border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                      selectedPillar === "instalaciones"
                        ? "bg-[#0B0B0D] text-[#FFFFFF] dark:bg-[#E2E8F0] dark:text-[#0B0B0D]"
                        : "bg-[#E8ECF4] text-[#334155] dark:bg-[#121317] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#FFFFFF]"
                    )}
                  >
                    Instalaciones ({counts.inst})
                  </button>
                  <button
                    type="button"
                    aria-pressed={selectedPillar === "reaccion"}
                    onClick={() => setSelectedPillar("reaccion")}
                    className={cn(
                      "px-3 py-2 rounded-[2px] text-xs font-mono font-bold uppercase whitespace-nowrap border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                      selectedPillar === "reaccion"
                        ? "bg-[#0B0B0D] text-[#FFFFFF] dark:bg-[#E2E8F0] dark:text-[#0B0B0D]"
                        : "bg-[#E8ECF4] text-[#334155] dark:bg-[#121317] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#FFFFFF]"
                    )}
                  >
                    Reacción 24/7 ({counts.reac})
                  </button>
                  <button
                    type="button"
                    aria-pressed={selectedPillar === "mecanica"}
                    onClick={() => setSelectedPillar("mecanica")}
                    className={cn(
                      "px-3 py-2 rounded-[2px] text-xs font-mono font-bold uppercase whitespace-nowrap border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                      selectedPillar === "mecanica"
                        ? "bg-[#0B0B0D] text-[#FFFFFF] dark:bg-[#E2E8F0] dark:text-[#0B0B0D]"
                        : "bg-[#E8ECF4] text-[#334155] dark:bg-[#121317] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#FFFFFF]"
                    )}
                  >
                    Mecánica ({counts.mec})
                  </button>
                </div>

                <div className="shrink-0">
                  <label htmlFor="servicios-status-filter" className="sr-only">
                    Filtrar servicios por estado
                  </label>
                  <select
                    id="servicios-status-filter"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full xl:w-44 h-10 px-3 rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-base md:text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    <option
                      value=""
                      className="bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0]"
                    >
                      Estado: Todos
                    </option>
                    {Object.entries(STATUS_CONFIG).map(([key, cfg]) => (
                      <option
                        key={key}
                        value={key}
                        className="bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0]"
                      >
                        {cfg.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          <TabsContent value="telemetry" className="p-4 sm:p-6">
            <DispatchTelemetryPanel />
          </TabsContent>

          <TabsContent value="services">
            {/* Desktop Table */}
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="servicios-table-caption"
              className="hidden md:block overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <table className="w-full text-left">
                <caption id="servicios-table-caption" className="sr-only">
                  Tabla operativa de servicios en tiempo real
                </caption>
                <thead className="bg-[#E8ECF4] dark:bg-[#121317] border-b border-[#64748B]">
                  <tr>
                    <th scope="col" className="px-5 py-3.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
                      Servicio &amp; Vehículo
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
                      Pilar Operativo
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
                      Estado
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
                      Cliente &amp; Ubicación
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
                      Especialista
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-[11px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
                      Tarifa &amp; Escrow
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#64748B] font-sans">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="p-12 text-center text-[#334155] dark:text-[#CBD5E1]">
                        <Loader2 className="w-7 h-7 animate-spin motion-reduce:animate-none mx-auto mb-2 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                        <span role="status" aria-live="polite" className="font-mono text-xs">
                          Cargando servicios operativos de KROVAL...
                        </span>
                      </td>
                    </tr>
                  ) : filteredServices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-12 text-center text-[#334155] dark:text-[#CBD5E1] font-mono text-xs">
                        No hay servicios que coincidan con los filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    filteredServices.map((service) => {
                      const pillar = getPillarInfo(service.service_type)
                      return (
                        <tr
                          key={service.id}
                          className="hover:bg-[#E8ECF4]/60 dark:hover:bg-[#121317]/60 transition-colors motion-reduce:transition-none"
                        >
                          <th scope="row" className="px-5 py-4 font-normal text-left">
                            <button
                              type="button"
                              onClick={() => setSelectedId(service.id)}
                              className="text-left group cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                            >
                              <p className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] group-hover:underline">
                                {service.title}
                              </p>
                              <div className="flex items-center gap-2 mt-1.5">
                                {service.vehicle_plate && (
                                  <span className="px-1.5 py-0.5 rounded-[2px] font-mono font-bold text-xs bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B]">
                                    {service.vehicle_plate}
                                  </span>
                                )}
                                <span className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                                  ID: #{service.id.substring(0, 8)}
                                </span>
                              </div>
                            </button>
                          </th>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-[10px] font-mono font-bold border ${pillar.badgeBg} ${pillar.badgeBorder} ${pillar.badgeText}`}
                            >
                              <PillarIcon pillar={pillar.key} />
                              <span>{pillar.label}</span>
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <StatusBadge status={service.status} />
                          </td>

                          <td className="px-5 py-4">
                            <p className="text-xs font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {service.client_name || "Cliente KROVAL"}
                            </p>
                            <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1 mt-0.5 truncate max-w-[210px]">
                              <MapPin className="w-3 h-3 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                              <span>{service.service_address}</span>
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            {service.technician_name ? (
                              <div>
                                <p className="text-xs font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1">
                                  <CheckCircle className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                                  <span>{service.technician_name}</span>
                                </p>
                                <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                                  Certificado KROVAL
                                </p>
                              </div>
                            ) : (
                              <span className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                                En cola de proximidad
                              </span>
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                              {service.estimated_price
                                ? `$${service.estimated_price.toLocaleString("es-CO")} COP`
                                : "Por cotizar"}
                            </p>
                            <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1 mt-0.5">
                              <Lock className="w-3 h-3 text-[#5A29E4] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
                              <span>Custodia KROVAL Escrow</span>
                            </p>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Tactical Cards (360px) */}
            <div className="block md:hidden p-4 space-y-3.5">
              {loading ? (
                <div role="status" aria-live="polite" className="p-8 text-center text-[#334155] dark:text-[#CBD5E1]">
                  <Loader2 className="w-6 h-6 animate-spin motion-reduce:animate-none mx-auto mb-2 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                  <p className="font-mono text-xs">Cargando servicios...</p>
                </div>
              ) : filteredServices.length === 0 ? (
                <div className="p-8 text-center text-[#334155] dark:text-[#CBD5E1] font-mono text-xs">
                  No hay servicios que coincidan.
                </div>
              ) : (
                filteredServices.map((service) => {
                  const pillar = getPillarInfo(service.service_type)
                  return (
                    <article
                      key={service.id}
                      className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] text-[10px] font-mono font-bold border ${pillar.badgeBg} ${pillar.badgeBorder} ${pillar.badgeText}`}
                        >
                          <PillarIcon pillar={pillar.key} />
                          <span>{pillar.label}</span>
                        </span>
                        <StatusBadge status={service.status} />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          {service.vehicle_plate && (
                            <span className="px-2 py-0.5 rounded-[2px] font-mono font-bold text-xs bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] shrink-0">
                              {service.vehicle_plate}
                            </span>
                          )}
                          <h2 className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                            {service.title}
                          </h2>
                        </div>
                        <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] flex flex-wrap items-center justify-between gap-2 tabular-telemetry">
                          <span>ID: #{service.id.substring(0, 8)}</span>
                          <span className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            Escrow{" "}
                            {service.estimated_price
                              ? `$${service.estimated_price.toLocaleString("es-CO")} COP`
                              : "Por cotizar"}
                          </span>
                        </p>
                      </div>

                      <div className="p-2.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] space-y-1 text-xs">
                        <p className="text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5 font-medium">
                          <ShieldCheck className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                          <span>Técnico:</span>
                          <strong className="truncate">
                            {service.technician_name || "En asignación"}
                          </strong>
                        </p>
                        <p className="text-[#334155] dark:text-[#CBD5E1] text-[11px] flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                          <span>{service.service_address}</span>
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedId(service.id)}
                        className="w-full rounded-[2px] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-xs font-mono font-bold h-auto min-h-10 py-2"
                      >
                        Abrir Expediente
                      </Button>
                    </article>
                  )
                })
              )}
            </div>

            {/* Footer info */}
            <div className="px-4 sm:px-6 py-4 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
              <div className="tabular-telemetry">
                Mostrando 1–{filteredServices.length} de {total} servicios operativos · Tiempo real
              </div>
              <div className="inline-flex items-center gap-1.5 text-[11px]">
                <Lock className="w-3 h-3 text-[#5A29E4] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
                <span>Certificación KROVAL · Custodia de Fondos Escrow · Auditoría 24/7</span>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Detail drawer */}
      <ServiceDetailDrawer
        serviceId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={() => fetchServices(searchQuery, statusFilter)}
      />
    </>
  )
}
