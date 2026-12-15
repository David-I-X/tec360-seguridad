"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import {
  Activity,
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  Cpu,
  Plus,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Wifi,
} from "lucide-react"
import { toast } from "react-hot-toast"
import { fetchWithAuth } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

interface OverviewMetrics {
  total_devices: number
  online_now: number
  active: number
  grace_period: number
  suspended: number
  sim_cancel_risk_45d: number
  pending_sim_recharges: number
  active_margin_cop: number
}

interface AdminDeviceRow {
  id: string
  plate: string
  alias: string
  imei_raw: string
  traccar_unique_id: string
  status: string
  is_online: boolean
  owner_name: string
  installer_name: string
  sim_operator: string
  sim_phone: string
  expires_at: string | null
  last_seen_at: string | null
}

interface SubdistributorRow {
  id: string
  name: string
  nit: string | null
  city: string | null
  devices_count: number
}

interface PendingRecharge {
  recharge_id: string
  sim_card_id: string
  phone_number: string
  iccid: string
  operator: string
  package_name: string
  amount_cop: number
  holder_name: string
  holder_document: string
  plate: string
  created_at: string
  notes: string | null
}

interface SimPlanItem {
  id: string
  operator: string
  package_name: string
  recharge_cost_cop: number
  validity_days: number
  apn: string
  apn_user: string
  apn_pass: string
  is_active: boolean
}

interface DeviceModelItem {
  id: string
  brand: string
  model: string
  traccar_protocol: string
  port: number
  network_type: string
  id_format_rule: string
  default_device_password: string
  supports_dns: boolean
  cmd_engine_stop_sms: string
  cmd_engine_resume_sms: string
  is_generic: boolean
}

interface WompiScenario {
  months: number
  vehicle_count: number
  sim_cost_total_cop: number
  gross_margin_cop: number
  client_price_cop: number
  price_per_vehicle_month_cop: number
  wompi_fee_estimate_cop: number
  real_net_margin_cop: number
  real_margin_per_vehicle_month_cop: number
}

type AdminTab = "recharges" | "sims_wompi" | "models" | "fleet"

function formatCOP(amount: number): string {
  return `$${Math.round(amount).toLocaleString("es-CO")} COP`
}

function getFleetStatusMeta(status: string): { label: string; railClass: string } {
  switch (status) {
    case "active":
      return {
        label: "ACTIVO",
        railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#E2E8F0]",
      }
    case "gps_fixed":
      return {
        label: "GPS FIJADO",
        railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#E2E8F0]",
      }
    case "installed":
      return {
        label: "INSTALADO",
        railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#E2E8F0]",
      }
    case "pending_provision":
    case "pending":
      return {
        label: "PENDIENTE SMS",
        railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      }
    case "provisioning":
      return {
        label: "PROVISIONANDO",
        railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      }
    case "grace_period":
      return {
        label: "GRACIA 5D",
        railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      }
    case "offline":
      return {
        label: "SIN SEÑAL",
        railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      }
    case "inactive":
      return {
        label: "INACTIVO",
        railClass: "border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]",
      }
    case "suspended":
      return {
        label: "SUSPENDIDO",
        railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      }
    case "sim_expired":
      return {
        label: "SIM EXPIRADA",
        railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      }
    case "cancelled":
      return {
        label: "CANCELADO",
        railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      }
    default:
      return {
        label: "EN REVISIÓN",
        railClass: "border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]",
      }
  }
}

export default function AdminGpsPage() {
  const baseId = useId()
  const [activeTab, setActiveTab] = useState<AdminTab>("recharges")
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [metrics, setMetrics] = useState<OverviewMetrics | null>(null)
  const [devices, setDevices] = useState<AdminDeviceRow[]>([])
  const [subdistributors, setSubdistributors] = useState<SubdistributorRow[]>([])
  const [pendingRecharges, setPendingRecharges] = useState<PendingRecharge[]>([])
  const [simPlans, setSimPlans] = useState<SimPlanItem[]>([])
  const [deviceModels, setDeviceModels] = useState<DeviceModelItem[]>([])
  const [wompiScenarios, setWompiScenarios] = useState<WompiScenario[]>([])

  // Calculadora Wompi
  const [calcSimCost, setCalcSimCost] = useState(7000)
  const [calcMargin, setCalcMargin] = useState(15000)
  const [calcVehicles, setCalcVehicles] = useState(1)
  const calcInputsRef = useRef({ simCost: 7000, margin: 15000, vehicles: 1 })
  useEffect(() => {
    calcInputsRef.current = { simCost: calcSimCost, margin: calcMargin, vehicles: calcVehicles }
  }, [calcSimCost, calcMargin, calcVehicles])

  // Nuevo plan SIM
  const [newOperator, setNewOperator] = useState("")
  const [newPackageName, setNewPackageName] = useState("")
  const [newCost, setNewCost] = useState(7000)
  const [newApn, setNewApn] = useState("")
  const [creatingSimPlan, setCreatingSimPlan] = useState(false)

  // Referencia de recarga manual
  const [extRefs, setExtRefs] = useState<Record<string, string>>({})
  const [completingId, setCompletingId] = useState<string | null>(null)
  const [runningMaintenance, setRunningMaintenance] = useState(false)

  const loadCalculator = useCallback(async (simCost: number, margin: number, vehicles: number) => {
    try {
      const res = await fetchWithAuth(
        `/admin/gps/pricing-calculator?sim_cost_cop=${simCost}&monthly_margin_cop=${margin}&vehicle_count=${vehicles}`
      )
      if (res.ok) {
        const data = await res.json()
        setWompiScenarios(data.wompi_scenarios || [])
      }
    } catch {
      // Silenciado en recálculo
    }
  }, [])

  const loadAll = useCallback(async () => {
    setRefreshing(true)
    try {
      const [ovRes, recRes, simRes, modRes] = await Promise.all([
        fetchWithAuth("/admin/gps/overview"),
        fetchWithAuth("/admin/gps/recharges/pending"),
        fetchWithAuth("/admin/gps/sim-plans"),
        fetchWithAuth("/admin/gps/device-models"),
      ])

      if (ovRes.ok) {
        const ov = await ovRes.json()
        setMetrics(ov.metrics || null)
        setDevices(ov.devices || [])
        setSubdistributors(ov.subdistributors || [])
      }
      if (recRes.ok) {
        const rec = await recRes.json()
        setPendingRecharges(rec.recharges || [])
      }
      if (simRes.ok) {
        const sim = await simRes.json()
        setSimPlans(sim.sim_plans || [])
      }
      if (modRes.ok) {
        const mod = await modRes.json()
        setDeviceModels(mod.device_models || [])
      }
      const { simCost, margin, vehicles } = calcInputsRef.current
      await loadCalculator(simCost, margin, vehicles)
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Error cargando módulo GPS Admin"
      toast.error(msg)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [loadCalculator])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleCompleteRecharge = async (rechargeId: string) => {
    setCompletingId(rechargeId)
    try {
      const res = await fetchWithAuth(`/admin/gps/recharges/${rechargeId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          external_reference: extRefs[rechargeId] || "RECARGA-MANUAL-ADMIN",
          notes: "Recargada y verificada desde panel administrativo KROVAL",
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "No se pudo completar la recarga")
      }
      toast.success("SIM marcada como recargada por 30 días")
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error al completar recarga")
    } finally {
      setCompletingId(null)
    }
  }

  const handleCreateSimPlan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newOperator.trim() || !newPackageName.trim() || !newApn.trim()) {
      toast.error("Completa operador, paquete y APN")
      return
    }
    setCreatingSimPlan(true)
    try {
      const res = await fetchWithAuth("/admin/gps/sim-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operator: newOperator.trim(),
          package_name: newPackageName.trim(),
          recharge_cost_cop: Number(newCost),
          validity_days: 30,
          apn: newApn.trim(),
          apn_user: "",
          apn_pass: "",
          is_active: true,
        }),
      })
      if (!res.ok) throw new Error("No se pudo crear el plan de SIM")
      toast.success("Plan SIM agregado al catálogo")
      setNewOperator("")
      setNewPackageName("")
      setNewApn("")
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error creando plan SIM")
    } finally {
      setCreatingSimPlan(false)
    }
  }

  const handleRunMaintenance = async () => {
    setRunningMaintenance(true)
    try {
      const res = await fetchWithAuth("/admin/gps/run-maintenance-job", { method: "POST" })
      if (!res.ok) throw new Error("Error ejecutando mantenimiento")
      const data = await res.json()
      toast.success(
        `Barrido listo: ${data.entered_grace} gracia, ${data.suspended} suspendidos, ${data.sim_risk_alerts} alertas SIM 45d`
      )
      await loadAll()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Fallo al correr mantenimiento")
    } finally {
      setRunningMaintenance(false)
    }
  }

  return (
    <section
      aria-labelledby={`${baseId}-admin-title`}
      className="space-y-6 font-sans text-[#0B0B0D] dark:text-[#E2E8F0]"
    >
      {/* Encabezado Ejecutivo KROVAL v4.5 */}
      <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#334155] dark:text-[#CBD5E1]">
            Consola GPS Admin · KROVAL Live
          </p>
          <h1
            id={`${baseId}-admin-title`}
            className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-[-0.03em] text-[#0B0B0D] dark:text-[#E2E8F0]"
          >
            Operación GPS, Cola de Recargas SIM y Márgenes
          </h1>
          <p className="text-xs sm:text-sm font-mono text-[#334155] dark:text-[#CBD5E1]">
            Control operativo de flota conectada, recargas mensuales SIM y talleres subdistribuidores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleRunMaintenance}
            disabled={runningMaintenance}
            className="rounded-[2px] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] font-mono text-xs font-bold gap-2 h-auto min-h-10 py-2 whitespace-normal text-center"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{runningMaintenance ? "Verificando..." : "Barrido Gracia/45d"}</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadAll}
            disabled={refreshing}
            className="rounded-[2px] font-mono text-xs font-bold gap-2 h-auto min-h-10 py-2 whitespace-normal text-center"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 shrink-0 ${refreshing ? "animate-spin motion-reduce:animate-none" : ""}`}
              aria-hidden="true"
            />
            <span>Actualizar</span>
          </Button>
        </div>
      </div>

      {loading ? (
        <div
          role="status"
          aria-live="polite"
          className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-8 text-center font-mono text-xs uppercase tracking-widest text-[#334155] dark:text-[#CBD5E1]"
        >
          Cargando telemetría y suscripciones KROVAL GPS...
        </div>
      ) : (
        <>
          {/* KPIs planos (0px) KROVAL v4.5 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#E2E8F0] rounded-none p-4 space-y-1">
              <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#334155] dark:text-[#CBD5E1]">
                <span>Dispositivos / En Línea</span>
                <Wifi className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              </div>
              <div className="tabular-telemetry text-2xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0]">
                {metrics?.total_devices ?? 0}{" "}
                <span className="text-xs font-normal text-[#334155] dark:text-[#CBD5E1]">
                  ({metrics?.online_now ?? 0} en línea)
                </span>
              </div>
              <p className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                Activos: {metrics?.active ?? 0}
              </p>
            </div>

            <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#E2E8F0] rounded-none p-4 space-y-1">
              <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#334155] dark:text-[#CBD5E1]">
                <span>SIMs por recargar hoy</span>
                <Smartphone className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              </div>
              <div className="tabular-telemetry text-2xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0]">
                {metrics?.pending_sim_recharges ?? 0}
              </div>
              <p className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                Cola operativa diaria (Mes 2+)
              </p>
            </div>

            <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-none p-4 space-y-1">
              <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#334155] dark:text-[#CBD5E1]">
                <span>Gracia 5d / Riesgo SIM 45d</span>
                <AlertTriangle className="w-4 h-4 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
              </div>
              <div className="tabular-telemetry text-2xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0]">
                {metrics?.grace_period ?? 0}{" "}
                <span className="text-xs font-normal text-[#334155] dark:text-[#CBD5E1]">
                  / {metrics?.sim_cancel_risk_45d ?? 0} riesgo 45d
                </span>
              </div>
              <p className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                Suspendidos: {metrics?.suspended ?? 0}
              </p>
            </div>

            <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B] rounded-none p-4 space-y-1">
              <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#334155] dark:text-[#CBD5E1]">
                <span>Margen mensual activo</span>
                <Activity className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              </div>
              <div className="tabular-telemetry text-2xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0]">
                {formatCOP(metrics?.active_margin_cop ?? 0)}
              </div>
              <p className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                Subdistribuidores: {subdistributors.length}
              </p>
            </div>
          </div>

          {/* Radix Tabs accesibles */}
          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as AdminTab)}
            className="space-y-4"
          >
            <div className="border-b border-[#64748B] pb-3">
              <TabsList
                aria-label="Secciones de administración GPS"
                className="w-full max-w-full overflow-x-auto justify-start flex-nowrap rounded-none p-1"
              >
                <TabsTrigger
                  value="recharges"
                  className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
                >
                  <Smartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-telemetry">Cola SIMs ({pendingRecharges.length})</span>
                </TabsTrigger>
                <TabsTrigger
                  value="sims_wompi"
                  className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
                >
                  <Calculator className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Catálogo SIMs &amp; Wompi</span>
                </TabsTrigger>
                <TabsTrigger
                  value="models"
                  className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
                >
                  <Cpu className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-telemetry">Modelos GPS ({deviceModels.length})</span>
                </TabsTrigger>
                <TabsTrigger
                  value="fleet"
                  className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="tabular-telemetry">Flota &amp; Talleres ({devices.length})</span>
                </TabsTrigger>
              </TabsList>
            </div>

            {/* TAB 1: COLA DE SIMS */}
            <TabsContent value="recharges" className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none overflow-hidden">
              {pendingRecharges.length === 0 ? (
                <div className="p-8 text-center text-[#334155] dark:text-[#CBD5E1] text-xs font-mono flex flex-col items-center gap-2">
                  <CheckCircle2 className="w-7 h-7 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                  <span>Sin recargas pendientes por ejecutar hoy.</span>
                </div>
              ) : (
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby={`${baseId}-recharges-caption`}
                  className="overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  <table className="w-full text-sm text-left">
                    <caption
                      id={`${baseId}-recharges-caption`}
                      className="p-4 border-b border-[#64748B] text-left bg-[#FFFFFF] dark:bg-[#16181D]"
                    >
                      <span className="block font-display text-base font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                        Cola diaria de SIMs por recargar
                      </span>
                      <span className="block text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                        Renovaciones Mes 2+ pagadas cuya línea SIM requiere recarga de datos.
                      </span>
                    </caption>
                    <thead className="bg-[#E8ECF4] dark:bg-[#121317] border-b border-[#64748B] font-mono text-[#334155] dark:text-[#CBD5E1] text-xs uppercase">
                      <tr>
                        <th scope="col" className="px-4 py-3">
                          Vehículo / SIM
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Operador / Paquete
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Titular Legal (CC)
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Costo
                        </th>
                        <th scope="col" className="px-4 py-3">
                          Referencia &amp; Acción
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#64748B]">
                      {pendingRecharges.map((rec) => (
                        <tr key={rec.recharge_id}>
                          <th scope="row" className="px-4 py-3 font-normal text-left">
                            <div className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {rec.plate}
                            </div>
                            <div className="font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {rec.phone_number}
                            </div>
                            <div className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                              ICCID: {rec.iccid}
                            </div>
                          </th>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {rec.operator}
                            </div>
                            <div className="text-[#334155] dark:text-[#CBD5E1]">
                              {rec.package_name}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            <div className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {rec.holder_name}
                            </div>
                            <div className="font-mono text-[#334155] dark:text-[#CBD5E1]">
                              CC: {rec.holder_document}
                            </div>
                          </td>
                          <td className="px-4 py-3 tabular-telemetry font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {formatCOP(rec.amount_cop)}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <label htmlFor={`${baseId}-ref-${rec.recharge_id}`} className="sr-only">
                                Referencia de operador para {rec.plate}
                              </label>
                              <input
                                id={`${baseId}-ref-${rec.recharge_id}`}
                                type="text"
                                placeholder="Ref. operador"
                                value={extRefs[rec.recharge_id] || ""}
                                onChange={(e) =>
                                  setExtRefs((prev) => ({
                                    ...prev,
                                    [rec.recharge_id]: e.target.value,
                                  }))
                                }
                                className="rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] w-36 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                              />
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => handleCompleteRecharge(rec.recharge_id)}
                                disabled={completingId === rec.recharge_id}
                                className="rounded-[2px] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#E2E8F0] font-mono text-xs font-bold h-auto min-h-9 py-2"
                              >
                                {completingId === rec.recharge_id
                                  ? "Guardando..."
                                  : "Marcar Recargada"}
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </TabsContent>

            {/* TAB 2: CATÁLOGO SIM & CALCULADORA WOMPI */}
            <TabsContent value="sims_wompi" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 space-y-4">
                <div className="flex items-center gap-2 font-display text-base font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <Calculator className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  <span>Calculadora de Margen Neto Post-Wompi</span>
                </div>
                <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                  Simula comisión real Wompi ($800 COP fijos + 2.65% + IVA sobre comisión) para cobro
                  mensual vs trimestral y anual.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={`${baseId}-calc-sim`}
                      className="block font-mono text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Costo SIM / mes
                    </label>
                    <input
                      id={`${baseId}-calc-sim`}
                      type="number"
                      inputMode="numeric"
                      value={calcSimCost}
                      onChange={(e) => setCalcSimCost(Number(e.target.value))}
                      className="w-full rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`${baseId}-calc-margin`}
                      className="block font-mono text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Margen KROVAL / mes
                    </label>
                    <input
                      id={`${baseId}-calc-margin`}
                      type="number"
                      inputMode="numeric"
                      value={calcMargin}
                      onChange={(e) => setCalcMargin(Number(e.target.value))}
                      className="w-full rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`${baseId}-calc-vehicles`}
                      className="block font-mono text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Vehículos checkout
                    </label>
                    <input
                      id={`${baseId}-calc-vehicles`}
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={calcVehicles}
                      onChange={(e) => setCalcVehicles(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    />
                  </div>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => loadCalculator(calcSimCost, calcMargin, calcVehicles)}
                  className="rounded-[2px] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] font-mono text-xs font-bold h-auto min-h-10 py-2"
                >
                  Recalcular Escenarios
                </Button>
                <div className="space-y-2 pt-2">
                  {wompiScenarios.map((sc) => (
                    <div
                      key={sc.months}
                      className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                    >
                      <div>
                        <div className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                          Plan {sc.months} {sc.months === 1 ? "mes" : "meses"} ({sc.vehicle_count} veh.)
                        </div>
                        <div className="font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                          Cobro: {formatCOP(sc.client_price_cop)} · Fee Wompi:{" "}
                          {formatCOP(sc.wompi_fee_estimate_cop)}
                        </div>
                      </div>
                      <div className="text-right tabular-telemetry font-mono">
                        <div className="text-[#0B0B0D] dark:text-[#E2E8F0] font-bold">
                          Neto: {formatCOP(sc.real_net_margin_cop)}
                        </div>
                        <div className="text-[#334155] dark:text-[#CBD5E1]">
                          {formatCOP(sc.real_margin_per_vehicle_month_cop)} /veh/mes
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Planes y Operadores SIM Abiertos
                  </h2>
                  <span className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                    {simPlans.length} configurados
                  </span>
                </div>
                <div
                  tabIndex={0}
                  role="region"
                  aria-label="Lista de planes SIM configurados"
                  className="space-y-2 max-h-60 overflow-y-auto pr-1 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  {simPlans.map((sp) => (
                    <div
                      key={sp.id}
                      className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {sp.operator} — {sp.package_name}
                        </div>
                        <div className="text-[#334155] dark:text-[#CBD5E1] font-mono">
                          APN: {sp.apn}
                        </div>
                      </div>
                      <div className="text-right tabular-telemetry font-mono">
                        <div className="text-[#0B0B0D] dark:text-[#E2E8F0] font-bold">
                          {formatCOP(sp.recharge_cost_cop)}
                        </div>
                        <div className="text-[#334155] dark:text-[#CBD5E1]">
                          {sp.validity_days} días
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handleCreateSimPlan}
                  className="pt-3 border-t border-[#64748B] space-y-3"
                >
                  <div className="font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5">
                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" /> Agregar operador / paquete SIM
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-sim-op`}
                        className="block font-mono text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Operador
                      </label>
                      <input
                        id={`${baseId}-sim-op`}
                        type="text"
                        placeholder="Claro / Tigo / Movistar"
                        value={newOperator}
                        onChange={(e) => setNewOperator(e.target.value)}
                        className="w-full rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-3 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-sim-pkg`}
                        className="block font-mono text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Nombre paquete
                      </label>
                      <input
                        id={`${baseId}-sim-pkg`}
                        type="text"
                        placeholder="IoT 200MB 30d"
                        value={newPackageName}
                        onChange={(e) => setNewPackageName(e.target.value)}
                        className="w-full rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-3 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-sim-apn`}
                        className="block font-mono text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        APN datos
                      </label>
                      <input
                        id={`${baseId}-sim-apn`}
                        type="text"
                        placeholder="internet.comcel.com.co"
                        value={newApn}
                        onChange={(e) => setNewApn(e.target.value)}
                        className="w-full rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-3 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-sim-cost`}
                        className="block font-mono text-[11px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Costo recarga COP
                      </label>
                      <input
                        id={`${baseId}-sim-cost`}
                        type="number"
                        inputMode="numeric"
                        placeholder="7000"
                        value={newCost}
                        onChange={(e) => setNewCost(Number(e.target.value))}
                        className="w-full rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-3 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      />
                    </div>
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={creatingSimPlan}
                    className="rounded-[2px] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#E2E8F0] font-mono text-xs font-bold h-auto min-h-10 py-2"
                  >
                    {creatingSimPlan ? "Guardando..." : "Guardar Plan SIM"}
                  </Button>
                </form>
              </div>
            </TabsContent>

            {/* TAB 3: MODELOS HOMOLOGADOS */}
            <TabsContent value="models" className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none overflow-hidden">
              <div
                tabIndex={0}
                role="region"
                aria-labelledby={`${baseId}-models-caption`}
                className="overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <table className="w-full text-sm text-left">
                  <caption
                    id={`${baseId}-models-caption`}
                    className="p-4 border-b border-[#64748B] text-left bg-[#FFFFFF] dark:bg-[#16181D]"
                  >
                    <span className="inline-flex items-center gap-2 font-display text-base font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                      <Cpu className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                      <span>Modelos GPS Homologados (12 Puertos KROVAL)</span>
                    </span>
                  </caption>
                  <thead className="bg-[#E8ECF4] dark:bg-[#121317] border-b border-[#64748B] font-mono text-[#334155] dark:text-[#CBD5E1] text-xs uppercase">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Marca / Modelo
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Protocolo / Puerto
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Red
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Regla ID
                      </th>
                      <th scope="col" className="px-4 py-3">
                        DNS
                      </th>
                      <th scope="col" className="px-4 py-3">
                        SMS Corte Motor
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#64748B]">
                    {deviceModels.map((m) => (
                      <tr key={m.id}>
                        <th scope="row" className="px-4 py-2.5 font-normal text-left">
                          <div className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {m.brand} {m.model}
                          </div>
                          {m.is_generic && (
                            <span className="inline-block mt-1 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#334155] dark:text-[#CBD5E1]">
                              PERFIL GENÉRICO
                            </span>
                          )}
                        </th>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                          {m.traccar_protocol} :{m.port}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
                          {m.network_type}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {m.id_format_rule}
                        </td>
                        <td className="px-4 py-2.5 text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                          {m.supports_dns ? "Sí (DNS)" : "Solo IP"}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {m.cmd_engine_stop_sms}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </TabsContent>

            {/* TAB 4: FLOTA Y SUBDISTRIBUIDORES */}
            <TabsContent value="fleet" className="space-y-6">
              <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-4 space-y-3">
                <div className="flex items-center gap-2 font-display text-base font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                  <Building2 className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  <span>Subdistribuidores / Talleres Activos</span>
                </div>
                {subdistributors.length === 0 ? (
                  <p className="text-xs text-[#334155] dark:text-[#CBD5E1] font-mono">
                    Sin talleres con equipos GPS vinculados todavía.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {subdistributors.map((org) => (
                      <div
                        key={org.id}
                        className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-3 text-xs"
                      >
                        <div className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {org.name}
                        </div>
                        <div className="font-mono text-[#334155] dark:text-[#CBD5E1]">
                          NIT {org.nit || "-"} · {org.city || "Colombia"}
                        </div>
                        <div className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mt-1 tabular-telemetry">
                          {org.devices_count} vehículos GPS
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-labelledby={`${baseId}-fleet-caption`}
                className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <table className="w-full text-sm text-left">
                  <caption
                    id={`${baseId}-fleet-caption`}
                    className="p-4 border-b border-[#64748B] text-left font-display text-base font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#FFFFFF] dark:bg-[#16181D]"
                  >
                    Flota Global GPS
                  </caption>
                  <thead className="bg-[#E8ECF4] dark:bg-[#121317] border-b border-[#64748B] font-mono text-[#334155] dark:text-[#CBD5E1] text-xs uppercase">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Placa / Alias
                      </th>
                      <th scope="col" className="px-4 py-3">
                        IMEI / UniqueID
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Propietario
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Técnico Certificado
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Operador SIM
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Estado
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#64748B]">
                    {devices.map((d) => {
                      const statusMeta = getFleetStatusMeta(d.status)
                      return (
                        <tr key={d.id}>
                          <th scope="row" className="px-4 py-3 font-normal text-left">
                            <div className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {d.plate}
                            </div>
                            <div className="text-xs text-[#334155] dark:text-[#CBD5E1]">
                              {d.alias}
                            </div>
                          </th>
                          <td className="px-4 py-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                            <div>{d.imei_raw}</div>
                            <div className="text-[#334155] dark:text-[#CBD5E1]">
                              ID: {d.traccar_unique_id}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {d.owner_name}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#334155] dark:text-[#CBD5E1]">
                            {d.installer_name}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
                            <div>{d.sim_operator}</div>
                            <div className="text-[#334155] dark:text-[#CBD5E1]">
                              {d.sim_phone}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-[2px] border border-[#64748B] ${statusMeta.railClass} bg-[#E8ECF4] dark:bg-[#121317] font-mono text-[11px] font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                    {devices.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-8 text-center text-[#334155] dark:text-[#CBD5E1] text-xs font-mono"
                        >
                          Sin dispositivos GPS registrados todavía.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </TabsContent>
          </Tabs>
        </>
      )}
    </section>
  )
}
