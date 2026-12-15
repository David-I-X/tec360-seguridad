"use client"

import { useEffect, useState, useCallback } from "react"
import {
  Activity,
  Zap,
  Clock,
  CheckCircle2,
  TrendingUp,
  BarChart3,
  Layers,
  RefreshCw,
  Lock,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { getDispatchAnalytics, getDispatchStats, DispatchAnalytics, DispatchStats } from "@/lib/api"

export function DispatchTelemetryPanel() {
  const [analytics, setAnalytics] = useState<DispatchAnalytics | null>(null)
  const [stats, setStats] = useState<DispatchStats | null>(null)
  const [days, setDays] = useState<number>(30)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  const fetchData = useCallback(async () => {
    try {
      setIsLoading(true)
      const [analyticsData, statsData] = await Promise.all([
        getDispatchAnalytics(days),
        getDispatchStats(),
      ])
      setAnalytics(analyticsData)
      setStats(statsData)
    } catch (error) {
      console.error("Error al cargar telemetría de despacho:", error)
    } finally {
      setIsLoading(false)
    }
  }, [days])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  if (isLoading && !analytics) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="p-12 border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-center font-mono text-xs text-[#334155] dark:text-[#CBD5E1] uppercase tracking-wider"
      >
        Sincronizando telemetría del motor de despacho V2...
      </div>
    )
  }

  const getPillarVariant = (serviceType: string): "destructive" | "amber" | "default" => {
    if (serviceType.includes("recovery")) {
      return "destructive"
    }
    if (
      serviceType.includes("oil") ||
      serviceType.includes("tire") ||
      serviceType.includes("battery") ||
      serviceType.includes("brake") ||
      serviceType.includes("chain") ||
      serviceType.includes("spark")
    ) {
      return "amber"
    }
    return "default"
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Header bar with timeframe & refresh */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-[#64748B]">
        <div>
          <h2 className="text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            Telemetría de Despacho y Rendimiento Algorítmico
          </h2>
          <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
            Métricas de asignación por olas de proximidad, velocidad de respuesta y conversión en campo.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Ventana temporal de telemetría"
            className="flex items-center bg-[#E8ECF4] dark:bg-[#121317] p-1 rounded-[2px] border border-[#64748B] gap-1"
          >
            {[7, 30, 90].map((d) => (
              <Button
                key={d}
                type="button"
                size="sm"
                aria-pressed={days === d}
                variant={days === d ? "outline" : "ghost"}
                onClick={() => setDays(d)}
                className={
                  days === d
                    ? "h-7 px-3 text-xs font-mono font-bold rounded-[2px] tabular-telemetry bg-[#0B0B0D] text-[#FFFFFF] border-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-[#FFFFFF] dark:bg-[#E2E8F0] dark:text-[#0B0B0D] dark:border-[#E2E8F0] dark:hover:bg-[#E2E8F0] dark:hover:text-[#0B0B0D]"
                    : "h-7 px-3 text-xs font-mono font-bold rounded-[2px] tabular-telemetry text-[#334155] dark:text-[#CBD5E1]"
                }
              >
                {d}d
              </Button>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={fetchData}
            disabled={isLoading}
            aria-label="Actualizar telemetría de despacho"
            className="h-9 px-2.5 rounded-[2px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Telemetry KPI Cards Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
              Tasa de Aceptación
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {analytics?.overall_acceptance_rate ?? stats?.acceptance_rate ?? 0}%
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 tabular-telemetry">
            {stats ? `${stats.accepted_offers} aceptadas de ${stats.total_offers}` : "Sin ofertas en el periodo"}
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
              Tiempo Mediano (p50)
            </span>
            <Clock className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {analytics?.assignment_p50_seconds !== null && analytics?.assignment_p50_seconds !== undefined
              ? `${Math.round(analytics.assignment_p50_seconds)}s`
              : "—"}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
            Mediana de asignación real
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-[2px] p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
              Percentil 95 (p95)
            </span>
            <Zap className="w-4 h-4 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {analytics?.assignment_p95_seconds !== null && analytics?.assignment_p95_seconds !== undefined
              ? `${Math.round(analytics.assignment_p95_seconds)}s`
              : "—"}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
            Percentil 95 de asignación
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#334155] dark:text-[#CBD5E1]">
              Servicios Despachados
            </span>
            <BarChart3 className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {analytics?.total_services_dispatched ?? stats?.total_offers ?? 0}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 tabular-telemetry">
            {analytics?.total_offers_sent ?? stats?.total_offers ?? 0} ofertas enviadas
          </p>
        </div>
      </div>

      {/* Wave Conversion Funnel */}
      <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            <h3 className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
              Embudo de Asignación por Olas de Proximidad Geoespacial
            </h3>
          </div>
          <Badge variant="default">MOTOR DISPATCH V2</Badge>
        </div>

        {analytics?.wave_conversion_funnel && analytics.wave_conversion_funnel.length > 0 ? (
          <div className="space-y-3 pt-1">
            {analytics.wave_conversion_funnel.map((item) => {
              const pct = Math.min(100, Math.max(0, Math.round(item.percentage)))
              const fillColor =
                item.wave === 1
                  ? "bg-[#5A29E4] dark:border-y dark:border-r-2 dark:border-[#E2E8F0]"
                  : item.wave === 2
                  ? "bg-[#0B0B0D] dark:bg-[#E2E8F0] border-r-2 border-[#5A29E4]"
                  : "bg-[#E9A100] border-y border-r-2 border-[#0B0B0D] dark:border-transparent"

              return (
                <div key={item.wave} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                    <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      OLA {item.wave}{" "}
                      <span className="text-[#334155] dark:text-[#CBD5E1] font-normal">
                        {item.wave === 1
                          ? "(Radio Corto < 3 km)"
                          : item.wave === 2
                          ? "(Radio Medio < 7 km)"
                          : "(Expansión Metropolitana)"}
                      </span>
                    </span>
                    <span className="text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                      <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">{item.accepted_count}</strong> aceptados ({pct}%)
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Conversión Ola ${item.wave}: ${pct}%`}
                    className="h-3 w-full bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] overflow-hidden"
                  >
                    <div
                      className={`h-full w-full ${fillColor} forced-colors:border-r-2 forced-colors:border-[Highlight] dark:forced-colors:border-[Highlight] transition-transform duration-300 motion-reduce:transition-none`}
                      style={{ transform: `translateX(-${100 - pct}%)` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="p-4 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-xs font-mono text-[#334155] dark:text-[#CBD5E1] text-center">
            Sin datos de asignación por olas en el periodo seleccionado.
          </div>
        )}
      </section>

      {/* Demand Breakdown */}
      <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            Distribución de Demanda Operativa por Pilares
          </h3>
          <span className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1">
            <Lock className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            Custodia KROVAL Escrow
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {analytics?.by_service_type && Object.keys(analytics.by_service_type).length > 0 ? (
            Object.entries(analytics.by_service_type).map(([key, rawCount]: [string, unknown]) => {
              const count = Number(rawCount ?? 0)
              const variant = getPillarVariant(key)
              return (
                <div
                  key={key}
                  className="p-3.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate capitalize">
                    {key.replace(/_/g, " ")}
                  </span>
                  <Badge variant={variant} className="tabular-telemetry shrink-0">
                    {count} ops
                  </Badge>
                </div>
              )
            })
          ) : (
            <div className="sm:col-span-3 p-4 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-xs font-mono text-[#334155] dark:text-[#CBD5E1] text-center">
              Sin operaciones registradas en el periodo seleccionado.
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
