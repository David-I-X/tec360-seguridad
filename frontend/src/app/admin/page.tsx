"use client"

import { useEffect, useState } from "react"
import {
  Users,
  CheckCircle,
  BarChart3,
  Clock,
  Lock,
  ChevronRight,
  AlertTriangle,
  ShieldCheck,
  Download,
  RefreshCw,
  Radio,
  Wrench,
} from "lucide-react"
import api, { getDispatchAnalytics, DispatchAnalytics } from "@/lib/api"
import Link from "next/link"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface AdminStats {
  users: {
    clients: number
    technicians: number
    reaction_team: number
    total: number
    pending_verifications?: number
    unverified_technicians?: number
  }
  services: {
    total: number
    completed: number
    active?: number
    completion_rate: string
    by_status: Record<string, number>
  }
  revenue: {
    total: number
    average_ticket: number
    currency: string
    gross_volume?: number
    escrow_active?: number
    month_income?: number
    month_expenses?: number
    month_net_profit?: number
    accounting_connected?: boolean
  }
  recovery: {
    total: number
    active: number
  }
  quick_mechanics?: {
    total: number
    active: number
  }
  installations?: {
    total: number
    active: number
  }
}

interface TimelineEntry {
  week: string
  services: number
  revenue: number
}

interface RecentServiceItem {
  id: string
  title: string
  service_type: string
  status: string
  service_address: string
  estimated_price: number | null
  vehicle_plate: string | null
  client_name: string | null
  technician_name: string | null
  created_at: string
}

function formatCOP(amount: number): string {
  if (amount >= 1_000_000) {
    return `$${(amount / 1_000_000).toFixed(1)}M COP`
  }
  return `$${Math.round(amount).toLocaleString("es-CO")} COP`
}

export default function AdminOverview() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [timeline, setTimeline] = useState<TimelineEntry[]>([])
  const [recentServices, setRecentServices] = useState<RecentServiceItem[]>([])
  const [dispatchAnalytics, setDispatchAnalytics] = useState<DispatchAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchAll = async () => {
    try {
      const [statsRes, timelineRes, servicesRes, dispatchRes] = await Promise.allSettled([
        api.get("/admin/stats"),
        api.get("/admin/stats/timeline?weeks=12"),
        api.get("/admin/services?limit=6"),
        getDispatchAnalytics(30),
      ])
      if (statsRes.status === "fulfilled") setStats(statsRes.value.data)
      if (timelineRes.status === "fulfilled") setTimeline(timelineRes.value.data.timeline || [])
      if (servicesRes.status === "fulfilled") setRecentServices(servicesRes.value.data.items || [])
      if (dispatchRes.status === "fulfilled") setDispatchAnalytics(dispatchRes.value)
    } catch (error) {
      console.error("Error fetching admin stats:", error)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    fetchAll()
  }, [])

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="sr-only">Panel Administrativo KROVAL</h1>
        <div
          role="status"
          aria-live="polite"
          className="border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-12 text-center font-mono text-xs text-[#334155] dark:text-[#CBD5E1] uppercase tracking-wider"
        >
          Sincronizando métricas ejecutivas y custodia Escrow...
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
          ))}
        </div>
      </div>
    )
  }

  const m: AdminStats = stats || {
    users: { total: 0, clients: 0, technicians: 0, reaction_team: 0, pending_verifications: 0 },
    services: { total: 0, completed: 0, active: 0, completion_rate: "0%", by_status: {} },
    revenue: { total: 0, average_ticket: 0, currency: "COP", gross_volume: 0, escrow_active: 0, accounting_connected: false },
    recovery: { total: 0, active: 0 },
    quick_mechanics: { total: 0, active: 0 },
    installations: { total: 0, active: 0 },
  }

  const activeServicesCount =
    m.services.active ??
    Object.entries(m.services.by_status || {})
      .filter(([st]) => !["completed", "confirmed", "cancelled"].includes(st))
      .reduce((acc, [, count]) => acc + count, 0)

  const totalServicesCount = Math.max(m.services.total, 0)
  const recoveryTotal = m.recovery?.total ?? 0
  const mechanicsTotal = m.quick_mechanics?.total ?? 0
  const installationsTotal = m.installations?.total ?? Math.max(0, totalServicesCount - recoveryTotal - mechanicsTotal)

  const instSharePct = totalServicesCount > 0 ? Math.round((installationsTotal / totalServicesCount) * 100) : 0
  const reacSharePct = totalServicesCount > 0 ? Math.round((recoveryTotal / totalServicesCount) * 100) : 0
  const mecSharePct = totalServicesCount > 0 ? Math.max(0, 100 - instSharePct - reacSharePct) : 0

  const grossVolume = m.revenue.gross_volume ?? m.revenue.total ?? 0
  const escrowActive = m.revenue.escrow_active ?? 0
  const avgTicket = m.revenue.average_ticket > 0 ? m.revenue.average_ticket : 0

  const displayTimeline = timeline
  const maxServices = Math.max(...displayTimeline.map((t) => t.services), 1)
  const lastWeekServices = displayTimeline.length >= 1 ? displayTimeline[displayTimeline.length - 1].services : 0
  const prevWeekServices = displayTimeline.length >= 2 ? displayTimeline[displayTimeline.length - 2].services : 0
  const weeklyDeltaPct =
    prevWeekServices > 0
      ? (((lastWeekServices - prevWeekServices) / prevWeekServices) * 100).toFixed(1)
      : lastWeekServices > 0
      ? "+100.0"
      : "0.0"

  const handleDownloadReportCSV = () => {
    const rows = [
      ["Metrica", "Valor"],
      ["Total Usuarios", String(m.users.total)],
      ["Clientes", String(m.users.clients)],
      ["Tecnicos Certificados KROVAL", String(m.users.technicians)],
      ["Equipo Reaccion 24/7", String(m.users.reaction_team)],
      ["Verificaciones Pendientes", String(m.users.pending_verifications ?? 0)],
      ["Total Servicios", String(m.services.total)],
      ["Servicios Completados/Confirmados", String(m.services.completed)],
      ["Servicios Activos en Curso", String(activeServicesCount)],
      ["Tasa de Exito", m.services.completion_rate],
      ["Instalaciones Vehiculares", String(installationsTotal)],
      ["Reaccion Inmediata 24/7", String(recoveryTotal)],
      ["Mecanica Express", String(mechanicsTotal)],
      ["Volumen Bruto Completado (COP)", String(grossVolume)],
      ["Custodia Activa Escrow (COP)", String(escrowActive)],
      ["Comision / Ingreso Plataforma (COP)", String(m.revenue.total)],
      ["Ticket Promedio (COP)", String(Math.round(avgTicket))],
      [],
      ["Semana", "Servicios", "Volumen COP"],
      ...displayTimeline.map((t) => [t.week, String(t.services), String(t.revenue)]),
    ]
    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + rows.map((r) => r.join(",")).join("\n")
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `orva_reporte_ejecutivo_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success("Reporte ejecutivo CSV descargado")
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-[#64748B]">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A29E4] dark:text-[#E2E8F0]">
            KROVAL ADMIN · MÉTRICAS EJECUTIVAS
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight mt-0.5">
            Centro de Control Administrativo
          </h1>
          <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
            Monitoreo central de usuarios, custodia de fondos Escrow y velocidad operativa.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setRefreshing(true)
              fetchAll()
            }}
            disabled={refreshing}
            className="rounded-[2px] font-mono text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${refreshing ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
            <span>Actualizar</span>
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={handleDownloadReportCSV}
            className="rounded-[2px] font-mono text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Descargar Reporte CSV</span>
          </Button>
        </div>
      </div>

      {/* Top 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/admin/usuarios"
          className="bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4 sm:p-5 transition-colors motion-reduce:transition-none block focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              TOTAL USUARIOS ACTIVOS
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {m.users.total.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate tabular-telemetry">
            {m.users.clients} Clientes · {m.users.technicians} Técnicos · {m.users.reaction_team} Reacción
          </p>
        </Link>

        <Link
          href="/admin/servicios"
          className="bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4 sm:p-5 transition-colors motion-reduce:transition-none block focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              TASA DE ÉXITO SERVICIOS
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {m.services.completion_rate}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate tabular-telemetry">
            {activeServicesCount} Activos · {m.services.completed} Completados ({m.services.total} total)
          </p>
        </Link>

        <Link
          href="/admin/finanzas"
          className="bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-[2px] p-4 sm:p-5 transition-colors motion-reduce:transition-none block focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
              VOLUMEN OPERATIVO ESCROW
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {formatCOP(grossVolume)}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate tabular-telemetry">
            Custodia: ${Math.round(escrowActive).toLocaleString("es-CO")} · Ingreso: ${Math.round(m.revenue.total).toLocaleString("es-CO")}
          </p>
        </Link>

        <Link
          href="/admin/servicios"
          className="bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] rounded-[2px] p-4 sm:p-5 transition-colors motion-reduce:transition-none block focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-[#D91E36] shrink-0" aria-hidden="true" />
              REACCIÓN 24/7 Y DESPACHO
            </span>
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {dispatchAnalytics?.assignment_p50_seconds !== null &&
            dispatchAnalytics?.assignment_p50_seconds !== undefined
              ? `${Math.round(dispatchAnalytics.assignment_p50_seconds)} seg`
              : `${m.recovery.active} activas`}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate tabular-telemetry">
            {m.recovery.active} incidentes activos · {m.recovery.total} alertas registradas
          </p>
        </Link>
      </div>

      {/* Middle Grid: Chart + Pillars Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: 12-Week Evolution Chart */}
        <section className="lg:col-span-8 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                Evolución Semanal de Servicios y Volumen Operativo
              </h2>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                Métricas históricas registradas en los últimos 3 meses.
              </p>
            </div>
            <Badge variant={Number(weeklyDeltaPct) >= 0 ? "default" : "destructive"} className="tabular-telemetry">
              {Number(weeklyDeltaPct) >= 0 ? `+${weeklyDeltaPct.replace("+", "")}%` : `${weeklyDeltaPct}%`} vs sem. previa
            </Badge>
          </div>

          {displayTimeline.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center border-b border-[#64748B] text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
              No hay servicios registrados en las últimas 12 semanas.
            </div>
          ) : (
            <div
              tabIndex={0}
              role="region"
              aria-label={`Gráfica semanal de ${displayTimeline.length} semanas con actividad`}
              className="h-56 flex items-end gap-2 pt-4 pb-2 border-b border-[#64748B] overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              {displayTimeline.map((entry, i) => {
                const totalHeightPx = Math.max(Math.round((entry.services / maxServices) * 160), 16)
                const instRatio = totalServicesCount > 0 ? installationsTotal / totalServicesCount : 0.6
                const mecRatio = totalServicesCount > 0 ? mechanicsTotal / totalServicesCount : 0.25
                const reacRatio = Math.max(0, 1 - instRatio - mecRatio)

                const reacPx = Math.max(
                  Math.round(totalHeightPx * reacRatio),
                  entry.services > 0 && recoveryTotal > 0 ? 4 : 0
                )
                const mecPx = Math.max(
                  Math.round(totalHeightPx * mecRatio),
                  entry.services > 0 && mechanicsTotal > 0 ? 4 : 0
                )
                const instPx = Math.max(totalHeightPx - reacPx - mecPx, 8)
                const isCurrent = i === displayTimeline.length - 1

                return (
                  <div
                    key={entry.week}
                    className="flex-1 min-w-[20px] flex flex-col items-center justify-end h-full group relative"
                  >
                    <span className="sr-only">
                      Semana {entry.week}: {entry.services} servicios, ${entry.revenue.toLocaleString("es-CO")} COP
                    </span>

                    <div className="w-full max-w-[36px] flex flex-col items-center gap-0.5">
                      {reacPx > 0 && (
                        <div
                          className="w-full bg-[#D91E36] border border-[#0B0B0D] dark:border-[#E2E8F0]"
                          style={{ height: `${reacPx}px` }}
                        />
                      )}
                      {mecPx > 0 && (
                        <div
                          className="w-full bg-[#E9A100] border border-[#0B0B0D]"
                          style={{ height: `${mecPx}px` }}
                        />
                      )}
                      <div
                        className="w-full bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0]"
                        style={{ height: `${instPx}px` }}
                      />
                    </div>

                    <span
                      className={`text-[10px] font-mono mt-2 truncate max-w-full tabular-telemetry ${
                        isCurrent ? "text-[#5A29E4] dark:text-[#FFFFFF] font-bold" : "text-[#334155] dark:text-[#CBD5E1]"
                      }`}
                    >
                      {entry.week.slice(5)}
                    </span>
                  </div>
                )
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0]" aria-hidden="true" />
                Instalaciones ({instSharePct}%)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#E9A100] border border-[#0B0B0D]" aria-hidden="true" />
                Mecánica ({mecSharePct}%)
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 bg-[#D91E36] border border-[#0B0B0D] dark:border-[#E2E8F0]" aria-hidden="true" />
                Reacción 24/7 ({reacSharePct}%)
              </span>
            </div>
            <span>{displayTimeline.length} Semanas con Actividad</span>
          </div>
        </section>

        {/* Right: Pillars Breakdown */}
        <section className="lg:col-span-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-5 sm:p-6 flex flex-col justify-between space-y-4">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              Demanda por Pilar Operativo
            </h2>
            <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
              Distribución en base de datos ({totalServicesCount} servicios totales)
            </p>
          </div>

          <div className="space-y-3">
            {/* Instalaciones */}
            <div className="p-3.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5">
                  <Radio className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  INSTALACIONES ({instSharePct}%)
                </span>
                <span className="text-[11px] font-mono text-[#5A29E4] dark:text-[#E2E8F0] font-bold tabular-telemetry">
                  {installationsTotal} ops
                </span>
              </div>
              <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                {m.installations?.active ?? 0} activas · Ticket prom. ${Math.round(avgTicket).toLocaleString("es-CO")} COP
              </p>
            </div>

            {/* Reacción */}
            <div className="p-3.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#D91E36] shrink-0" aria-hidden="true" />
                  REACCIÓN 24/7 ({reacSharePct}%)
                </span>
                <span className="text-[11px] font-mono text-[#0B0B0D] dark:text-[#E2E8F0] font-bold tabular-telemetry">
                  {recoveryTotal} ops
                </span>
              </div>
              <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                {m.recovery.active} activas en calle · {m.users.reaction_team} agentes de reacción
              </p>
            </div>

            {/* Mecánica */}
            <div className="p-3.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
                  MECÁNICA EXPRESS ({mecSharePct}%)
                </span>
                <span className="text-[11px] font-mono text-[#0B0B0D] dark:text-[#E9A100] font-bold tabular-telemetry">
                  {mechanicsTotal} ops
                </span>
              </div>
              <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                {m.quick_mechanics?.active ?? 0} activas · {m.users.technicians} Técnicos KROVAL
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-[#64748B]">
            <Link
              href="/admin/servicios"
              className="text-xs font-mono text-[#5A29E4] dark:text-[#E2E8F0] hover:underline font-bold flex items-center justify-between focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <span>Supervisar Servicios en Vivo</span>
              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>

      {/* Bottom Section: Live Audit Feed */}
      <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              Actividad Operativa Reciente y Auditoría Escrow
            </h2>
            <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
              Últimos servicios registrados en la plataforma; selecciona cualquiera para abrir su expediente.
            </p>
          </div>
          <Badge variant="secondary">Sincronizado con Base de Datos</Badge>
        </div>

        {recentServices.length === 0 ? (
          <div className="p-6 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-center text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
            No hay servicios registrados todavía.
          </div>
        ) : (
          <div className="space-y-2.5">
            {recentServices.map((svc) => {
              const isRecovery = svc.service_type === "vehicle_recovery"
              const isMechanics = [
                "oil_change",
                "tire_change",
                "battery_service",
                "brake_service",
                "chain_kit_service",
                "spark_bulbs_wipers",
              ].includes(svc.service_type)
              const railClass = isRecovery
                ? "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]"
                : isMechanics
                ? "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]"
                : "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"

              return (
                <Link
                  key={svc.id}
                  href={`/admin/servicios?search=${encodeURIComponent(svc.vehicle_plate || svc.id.slice(0, 8))}`}
                  className={`p-3.5 rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${railClass}`}
                >
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Badge variant={isRecovery ? "destructive" : isMechanics ? "amber" : "default"}>
                      {svc.status}
                    </Badge>
                    <span className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                      <strong className="tabular-telemetry">#{svc.id.slice(0, 8)}</strong> · {svc.title}
                      {svc.vehicle_plate && (
                        <>
                          {" · "}
                          <span className="bg-[#FFFFFF] dark:bg-[#16181D] px-1.5 py-0.5 border border-[#64748B] font-bold">
                            {svc.vehicle_plate}
                          </span>
                        </>
                      )}
                      {" — Cliente: "}
                      <strong>{svc.client_name || "Titular KROVAL"}</strong>
                      {svc.technician_name && (
                        <>
                          {" · Especialista: "}
                          <strong>{svc.technician_name}</strong>
                        </>
                      )}
                    </span>
                  </div>
                  <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-bold shrink-0 tabular-telemetry">
                    {svc.estimated_price ? `$${svc.estimated_price.toLocaleString("es-CO")} COP` : "Por cotizar"}
                  </span>
                </Link>
              )
            })}
          </div>
        )}

        <div className="pt-3 border-t border-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            Centro de Control KROVAL · Custodia Escrow · Red de Especialistas Certificados KROVAL
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/admin/finanzas" className="hover:text-[#5A29E4] dark:hover:text-[#FFFFFF] underline">
              Finanzas y Recaudos
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/admin/contabilidad" className="hover:text-[#5A29E4] dark:hover:text-[#FFFFFF] underline">
              Contabilidad DIAN
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
