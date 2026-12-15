"use client"

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  AlertOctagon,
  ArrowRightLeft,
  BatteryCharging,
  Building2,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  Gauge,
  GraduationCap,
  KeyRound,
  Lock,
  Navigation,
  Phone,
  Power,
  PowerOff,
  Radio,
  RefreshCw,
  Route,
  Share2,
  ShieldAlert,
  Signal,
  Unlock,
  Wrench,
} from "lucide-react"
import { toast } from "react-hot-toast"
import { useAuth } from "@/lib/auth-context"
import { fetchWithAuth } from "@/lib/api"
import { OrvaLogo } from "@/components/brand/tec360-logo"

interface ClientDeviceTelemetry {
  lat: number | null
  lng: number | null
  speed_kmh: number
  course: number
  ignition: boolean
  engine_blocked: boolean
  battery_level: number | null
  power_voltage: number | null
  gsm_signal: number | null
  power_cut_alert: boolean
  last_seen_at: string | null
}

interface ClientDevice {
  id: string
  plate: string
  alias: string
  vehicle_type: string
  imei_raw: string
  status: string
  is_online: boolean
  model_name: string
  network_type: string
  sim_operator: string
  sim_phone: string | null
  sim_monthly_cost_cop: number
  telemetry: ClientDeviceTelemetry
  subscription: {
    id: string | null
    status: string
    is_first_month: boolean
    expires_at: string | null
    grace_ends_at: string | null
    days_remaining: number
  }
  head_technician: {
    id: string | null
    full_name: string
    phone: string | null
  }
  emergency_share_token: string | null
}

interface GpsPlanOption {
  id: string
  code: string
  name: string
  months: number
  discount_pct: number
  pricing: {
    client_price_cop: number
    price_per_vehicle_month_cop: number
  }
}

interface SmsFallbackInfo {
  recommended: boolean
  phone_number: string | null
  sms_body: string
  reason: string
}

interface PlaybackPoint {
  lat: number
  lng: number
  speed_kmh: number
  ignition: boolean
  fix_time?: string
}

interface TechModelOption {
  id: string
  brand: string
  model: string
  traccar_protocol: string
  port: number
  network_type: string
  id_format_rule: string
  default_device_password: string
  supports_dns: boolean
  is_generic: boolean
}

interface TechSimPlanOption {
  id: string
  operator: string
  package_name: string
  recharge_cost_cop: number
  validity_days: number
  apn: string
}

interface ActiveGpsServiceOption {
  id: string
  title: string
  vehicle_plate: string | null
  vehicle_type: string
  client_id: string
}

interface TechCatalogData {
  is_certified: boolean
  certification_course_slug: string
  active_devices_count: number
  pro_tier_threshold: number
  is_pro_tier: boolean
  effective_commission_rate: number
  public_host: string
  public_ip: string
  models: TechModelOption[]
  sim_plans: TechSimPlanOption[]
  active_gps_services: ActiveGpsServiceOption[]
}

interface TechPortfolioDevice {
  id: string
  plate: string
  alias: string
  imei_raw: string
  traccar_unique_id: string
  status: string
  is_online: boolean
  owner_name: string
  sim_operator: string
  last_seen_at: string | null
  installed_at: string | null
  expires_at: string | null
  subscription_status: string
  location_hidden_privacy: boolean
  last_lat: number | null
  last_lng: number | null
}

interface GeneratedSmsCmd {
  step: number
  title: string
  command: string
}

interface InstallResult {
  device_id: string
  imei_raw: string
  traccar_unique_id: string
  protocol: string
  port: number
  sim_phone: string
  status: string
  claim_code: string | null
  first_month_total_cop: number
  sms_commands: GeneratedSmsCmd[]
}

interface OrganizationPortfolioData {
  organization: { id: string; name: string; nit: string | null; city: string | null } | null
  members: Array<{
    user_id: string
    full_name: string
    org_role: string
    devices_installed: number
  }>
  summary: {
    total: number
    active: number
    grace_period?: number
    suspended?: number
  }
  devices: TechPortfolioDevice[]
}

type GpsConsoleView = "client" | "technician" | "organization"
type LedTone = "violet" | "amber" | "red" | "neutral"

function formatCOP(amount: number): string {
  return `$${Math.round(amount).toLocaleString("es-CO")} COP`
}

function formatCoord(lat: number | null, lng: number | null): string {
  if (lat === null || lng === null) return "ESPERANDO FIX SATELITAL"
  const ns = lat >= 0 ? "N" : "S"
  const ew = lng >= 0 ? "E" : "W"
  return `LAT ${Math.abs(lat).toFixed(4)}° ${ns} · LON ${Math.abs(lng).toFixed(4)}° ${ew}`
}

function MicroLed({ tone }: { tone: LedTone }) {
  const cls =
    tone === "violet"
      ? "bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0]"
      : tone === "amber"
        ? "bg-[#E9A100] border border-[#0B0B0D]"
        : tone === "red"
          ? "bg-[#D91E36] border border-[#0B0B0D] dark:border-[#E2E8F0]"
          : "bg-[#64748B] border border-[#0B0B0D] dark:border-[#E2E8F0]"
  return <span aria-hidden="true" className={`inline-block w-[5px] h-5 shrink-0 rounded-[2px] ${cls}`} />
}

function CopyActionButton({
  text,
  ariaLabel,
}: {
  text: string
  ariaLabel: string
}) {
  const [statusMsg, setStatusMsg] = useState("")
  const [copied, setCopied] = useState(false)
  const lastMsgRef = useRef("")
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const handleCopy = async () => {
    let ok = false
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text)
        ok = true
      } catch {
        ok = false
      }
    }
    if (timerRef.current) clearTimeout(timerRef.current)
    let msg = ok ? "Copiado" : "Error al copiar"
    if (msg === lastMsgRef.current) msg += "\u00A0"
    lastMsgRef.current = msg
    setStatusMsg("")
    requestAnimationFrame(() => setStatusMsg(msg))
    setCopied(ok)
    timerRef.current = setTimeout(() => {
      setCopied(false)
      setStatusMsg("")
    }, 2000)
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={ariaLabel}
        className="neu-raised-light dark:neu-raised-dark rounded-[6px] min-w-6 min-h-6 px-2.5 py-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-1.5 cursor-pointer"
      >
        {copied ? (
          <Check className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
        )}
        <span>{copied ? "Listo" : "Copiar"}</span>
      </button>
      <span role="status" className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1]">
        {statusMsg}
      </span>
    </span>
  )
}

export default function UnifiedGpsPage() {
  const { user } = useAuth()
  const baseId = useId()
  const role = user?.role || "client"
  const isTechCapable = ["technician", "company_admin", "admin", "reaction_team"].includes(role)
  const isOrgCapable = ["company_admin", "technician", "admin"].includes(role)

  const [viewMode, setViewMode] = useState<GpsConsoleView>(
    role === "company_admin" ? "organization" : role === "technician" ? "technician" : "client"
  )

  const tabRefs = useRef<Record<GpsConsoleView, HTMLButtonElement | null>>({
    client: null,
    technician: null,
    organization: null,
  })

  const visibleTabs = useMemo(() => {
    const tabs: Array<{ id: GpsConsoleView; label: string }> = [
      { id: "client", label: "Mis Vehículos" },
    ]
    if (isTechCapable) tabs.push({ id: "technician", label: "Consola Instalador" })
    if (isOrgCapable) tabs.push({ id: "organization", label: "Flota Taller" })
    return tabs
  }, [isTechCapable, isOrgCapable])

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % visibleTabs.length
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + visibleTabs.length) % visibleTabs.length
    else if (e.key === "Home") nextIdx = 0
    else if (e.key === "End") nextIdx = visibleTabs.length - 1
    if (nextIdx !== null) {
      e.preventDefault()
      const nextId = visibleTabs[nextIdx].id
      setViewMode(nextId)
      tabRefs.current[nextId]?.focus()
    }
  }

  useEffect(() => {
    if (role === "company_admin") setViewMode("organization")
    else if (role === "technician") setViewMode("technician")
  }, [role])

  // ---------------- ESTADO VISTA CLIENTE ----------------
  const [myDevices, setMyDevices] = useState<ClientDevice[]>([])
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("")
  const [loadingClient, setLoadingClient] = useState(true)
  const [claimCodeInput, setClaimCodeInput] = useState("")
  const [claiming, setClaiming] = useState(false)

  const engineDialogRef = useRef<HTMLDialogElement | null>(null)
  const [pendingActionConfirm, setPendingActionConfirm] = useState<"stop" | "resume" | null>(null)
  const [sendingCmd, setSendingCmd] = useState(false)
  const [lastSmsFallback, setLastSmsFallback] = useState<SmsFallbackInfo | null>(null)

  const [emergencyShareUrl, setEmergencyShareUrl] = useState<string | null>(null)
  const [playbackPoints, setPlaybackPoints] = useState<PlaybackPoint[]>([])
  const [loadingPlayback, setLoadingPlayback] = useState(false)

  const [plans, setPlans] = useState<GpsPlanOption[]>([])
  const [selectedRenewalIds, setSelectedRenewalIds] = useState<string[] | null>(null)
  const [selectedPlanCode, setSelectedPlanCode] = useState<string>("monthly")
  const [processingRenewal, setProcessingRenewal] = useState(false)

  const [showTransferForm, setShowTransferForm] = useState(false)
  const [transferPhone, setTransferPhone] = useState("")
  const [transferName, setTransferName] = useState("")
  const [transferDoc, setTransferDoc] = useState("")

  // ---------------- ESTADO VISTA TÉCNICO ----------------
  const [catalog, setCatalog] = useState<TechCatalogData | null>(null)
  const [techPortfolio, setTechPortfolio] = useState<TechPortfolioDevice[]>([])
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1)

  const [wizModelId, setWizModelId] = useState("")
  const [wizImei, setWizImei] = useState("")
  const [wizPlate, setWizPlate] = useState("")
  const [wizAlias, setWizAlias] = useState("")
  const [wizVehicleType, setWizVehicleType] = useState("motorcycle")
  const [wizDevicePwd, setWizDevicePwd] = useState("")

  const [wizSimPlanId, setWizSimPlanId] = useState("")
  const [wizIccid, setWizIccid] = useState("")
  const [wizSimPhone, setWizSimPhone] = useState("")
  const [wizHolderName, setWizHolderName] = useState("")
  const [wizHolderDoc, setWizHolderDoc] = useState("")
  const [wizServiceId, setWizServiceId] = useState("")
  const [wizClientPhone, setWizClientPhone] = useState("")

  const [installing, setInstalling] = useState(false)
  const [installResult, setInstallResult] = useState<InstallResult | null>(null)
  const [signalStatus, setSignalStatus] = useState<{
    status: string
    gprs_connected: boolean
    gps_fixed: boolean
    lat: number | null
    lng: number | null
  } | null>(null)

  // ---------------- ESTADO VISTA TALLER ----------------
  const [orgPortfolio, setOrgPortfolio] = useState<OrganizationPortfolioData | null>(null)

  const selectedDevice = useMemo(
    () => myDevices.find((d) => d.id === selectedDeviceId) || myDevices[0] || null,
    [myDevices, selectedDeviceId]
  )

  const effectiveRenewalIds = useMemo(
    () => selectedRenewalIds ?? (selectedDevice ? [selectedDevice.id] : []),
    [selectedRenewalIds, selectedDevice]
  )
  const effectiveWizModelId = wizModelId || catalog?.models[0]?.id || ""
  const effectiveWizSimPlanId = wizSimPlanId || catalog?.sim_plans[0]?.id || ""
  const selectedModel = useMemo(
    () => catalog?.models.find((m) => m.id === effectiveWizModelId) ?? null,
    [catalog, effectiveWizModelId]
  )

  const loadClientData = useCallback(async () => {
    setLoadingClient(true)
    try {
      const res = await fetchWithAuth("/gps/my-devices")
      if (res.ok) {
        const data = await res.json()
        const list: ClientDevice[] = data.devices || []
        setMyDevices(list)
      }
      const plansRes = await fetchWithAuth("/gps/plans?sim_cost_cop=7000&vehicle_count=1")
      if (plansRes.ok) {
        const pData = await plansRes.json()
        setPlans(pData.plans || [])
      }
    } catch {
      // Silenciado si no hay sesión activa todavía
    } finally {
      setLoadingClient(false)
    }
  }, [])

  const loadTechData = useCallback(async () => {
    if (!isTechCapable) return
    try {
      const [catRes, portRes] = await Promise.all([
        fetchWithAuth("/gps-tech/catalog"),
        fetchWithAuth("/gps-tech/my-portfolio"),
      ])
      if (catRes.ok) {
        const cData: TechCatalogData = await catRes.json()
        setCatalog(cData)
      }
      if (portRes.ok) {
        const pData = await portRes.json()
        setTechPortfolio(pData.devices || [])
      }
    } catch {
      // Silenciado
    }
  }, [isTechCapable])

  const loadOrgData = useCallback(async () => {
    if (!isOrgCapable) return
    try {
      const res = await fetchWithAuth("/gps-tech/organization-portfolio")
      if (res.ok) {
        const data: OrganizationPortfolioData = await res.json()
        setOrgPortfolio(data)
      }
    } catch {
      // Silenciado
    }
  }, [isOrgCapable])

  useEffect(() => {
    if (!user) return
    loadClientData()
    loadTechData()
    loadOrgData()
  }, [user, loadClientData, loadTechData, loadOrgData])

  const openEngineConfirmDialog = (action: "stop" | "resume") => {
    setPendingActionConfirm(action)
    engineDialogRef.current?.showModal()
  }

  const handleClaimDevice = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!claimCodeInput.trim()) return
    setClaiming(true)
    try {
      const res = await fetchWithAuth("/gps/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ claim_code: claimCodeInput.trim() }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "Código de reclamación inválido")
      }
      toast.success("Vehículo GPS vinculado a tu cuenta")
      setClaimCodeInput("")
      await loadClientData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo reclamar el vehículo")
    } finally {
      setClaiming(false)
    }
  }

  const handleEngineCommand = async (action: "stop" | "resume") => {
    if (!selectedDevice) return
    setSendingCmd(true)
    try {
      const res = await fetchWithAuth(`/gps/devices/${selectedDevice.id}/command`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "No se pudo ejecutar el comando")
      }
      const data = await res.json()
      setLastSmsFallback(data.sms_fallback || null)
      if (data.gprs_sent) {
        toast.success(
          action === "stop" ? "Corte de motor enviado por datos 4G" : "Motor restaurado por datos 4G"
        )
      } else {
        toast("Equipo sin datos: usa el respaldo SMS debajo")
      }
      engineDialogRef.current?.close()
      setPendingActionConfirm(null)
      await loadClientData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error enviando comando")
    } finally {
      setSendingCmd(false)
    }
  }

  const handleEmergencyMode = async () => {
    if (!selectedDevice) return
    try {
      const res = await fetchWithAuth(`/gps/devices/${selectedDevice.id}/emergency`, {
        method: "POST",
      })
      if (!res.ok) throw new Error("No se pudo activar Token 24h")
      const data = await res.json()
      const origin = typeof window !== "undefined" ? window.location.origin : ""
      setEmergencyShareUrl(`${origin}${data.share_path}?token=${data.share_token}`)
      toast.success("Enlace público de emergencia activado por 24h")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error generando Token 24h")
    }
  }

  const handleLoadPlayback = async () => {
    if (!selectedDevice) return
    setLoadingPlayback(true)
    try {
      const res = await fetchWithAuth(`/gps/devices/${selectedDevice.id}/playback`)
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "No se pudo consultar el recorrido")
      }
      const data = await res.json()
      setPlaybackPoints(data.points || [])
      toast.success(`Recorrido simplificado: ${data.points_count ?? 0} puntos`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error cargando recorrido")
    } finally {
      setLoadingPlayback(false)
    }
  }

  const handleRenewalCheckout = async () => {
    if (effectiveRenewalIds.length === 0) {
      toast.error("Selecciona al menos 1 vehículo para renovar")
      return
    }
    setProcessingRenewal(true)
    try {
      const chkRes = await fetchWithAuth("/gps/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_ids: effectiveRenewalIds,
          plan_code: selectedPlanCode,
        }),
      })
      if (!chkRes.ok) {
        const err = await chkRes.json().catch(() => ({}))
        throw new Error(err.detail || "Error generando orden de renovación")
      }
      const chk = await chkRes.json()

      const confRes = await fetchWithAuth("/gps/subscriptions/confirm-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payment_reference: chk.payment_reference,
          external_tx_id: `WEB-WOMPI-${Date.now()}`,
        }),
      })
      if (!confRes.ok) throw new Error("Error confirmando renovación")
      toast.success(
        `Renovación confirmada (${formatCOP(chk.amount_cop)}). Tu SIM queda en cola de recarga.`
      )
      await loadClientData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error en renovación")
    } finally {
      setProcessingRenewal(false)
    }
  }

  const handleTransferOwnership = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedDevice) return
    try {
      const res = await fetchWithAuth(`/gps/devices/${selectedDevice.id}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          new_owner_phone: transferPhone,
          new_holder_name: transferName,
          new_holder_document: transferDoc,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "No se pudo traspasar el vehículo")
      }
      toast.success("Traspaso realizado")
      setShowTransferForm(false)
      await loadClientData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error traspasando GPS")
    }
  }

  const handleInstallSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setInstalling(true)
    try {
      const res = await fetchWithAuth("/gps-tech/install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imei_raw: wizImei,
          plate: wizPlate,
          alias: wizAlias,
          vehicle_type: wizVehicleType,
          model_id: effectiveWizModelId,
          sim_plan_id: effectiveWizSimPlanId,
          sim_iccid: wizIccid,
          sim_phone: wizSimPhone,
          holder_name: wizHolderName,
          holder_document: wizHolderDoc,
          service_id: wizServiceId || null,
          client_phone: wizClientPhone || null,
          device_password: wizDevicePwd || null,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "No se pudo registrar la instalación")
      }
      const data: InstallResult = await res.json()
      setInstallResult(data)
      setWizardStep(3)
      toast.success("GPS registrado. Envía los comandos SMS al equipo.")
      await loadTechData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error registrando GPS")
    } finally {
      setInstalling(false)
    }
  }

  const handleCheckSignal = useCallback(async () => {
    if (!installResult) return
    try {
      const res = await fetchWithAuth(`/gps-tech/install/${installResult.device_id}/status`)
      if (res.ok) {
        const data = await res.json()
        setSignalStatus(data)
      }
    } catch {
      // Silenciado en polling de fondo para evitar rechazos no capturados
    }
  }, [installResult])

  useEffect(() => {
    if (wizardStep !== 4 || !installResult || signalStatus?.gps_fixed) return
    const timer = setInterval(() => {
      void handleCheckSignal()
    }, 5000)
    return () => clearInterval(timer)
  }, [wizardStep, installResult, signalStatus?.gps_fixed, handleCheckSignal])

  const handleSimulateSignal = async () => {
    if (!installResult) return
    try {
      const res = await fetchWithAuth(
        `/gps-tech/install/${installResult.device_id}/simulate-signal`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ valid_gps: true, lat: 6.2088, lng: -75.5671 }),
        }
      )
      if (!res.ok) throw new Error("No se pudo simular señal GPS")
      toast.success("Señal GPS verificada en KROVAL Live")
      await handleCheckSignal()
      await loadTechData()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Error simulando señal GPS")
    }
  }

  return (
    <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Cabecera Arquitectónica v4.5 */}
        <header className="flat-readout-light dark:flat-readout-dark p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <OrvaLogo size="sm" tone="adaptive" subBrand="Live" />
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-[-0.03em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              Consola de Rastreo Satelital 24/7
            </h1>
            <p className="text-sm text-[#334155] dark:text-[#CBD5E1]">
              Monitoreo en vivo, corte remoto a 0 km/h y gestión de flota con técnicos certificados.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Vistas de consola GPS"
            className="flex items-center gap-1.5 overflow-x-auto border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] p-1.5"
          >
            {visibleTabs.map((tab, idx) => {
              const isSelected = viewMode === tab.id
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el
                  }}
                  type="button"
                  role="tab"
                  id={`${baseId}-tab-${tab.id}`}
                  aria-selected={isSelected}
                  aria-controls={`${baseId}-panel-${tab.id}`}
                  tabIndex={isSelected ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => setViewMode(tab.id)}
                  className={`rounded-[6px] px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] transition-colors whitespace-nowrap inline-flex items-center gap-2 cursor-pointer ${
                    isSelected
                      ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#5A29E4] text-[#0B0B0D] dark:text-[#E2E8F0]"
                      : "neu-raised-light dark:neu-raised-dark text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                  }`}
                >
                  <MicroLed tone={isSelected ? "violet" : "neutral"} />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </header>

        {/* ============================================================
            VISTA CLIENTE: MIS VEHÍCULOS
           ============================================================ */}
        {viewMode === "client" && (
          <div
            role="tabpanel"
            id={`${baseId}-panel-client`}
            tabIndex={0}
            aria-labelledby={`${baseId}-tab-client`}
            className="space-y-6"
          >
            {/* Reclamación por código SMS (colapsada cuando ya hay flota vinculada) */}
            <details
              key={myDevices.length === 0 ? "claim-open" : "claim-collapsed"}
              {...(myDevices.length === 0 ? { open: true } : {})}
              className="flat-readout-light dark:flat-readout-dark p-4"
            >
              <summary className="cursor-pointer font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2">
                <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {myDevices.length === 0
                    ? "Reclamar rastreador instalado"
                    : "Reclamar otro rastreador por código SMS"}
                </span>
              </summary>
              <form
                onSubmit={handleClaimDevice}
                className="mt-4 pt-4 border-t border-[#64748B] flex flex-col sm:flex-row sm:items-end justify-between gap-4"
              >
                <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">
                  Ingresa el código de 6 caracteres enviado por SMS tras la instalación.
                </p>
                <div className="flex flex-wrap items-end gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor={`${baseId}-claim-code`}
                      className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]"
                    >
                      Código SMS
                    </label>
                    <input
                      id={`${baseId}-claim-code`}
                      type="text"
                      placeholder="ORV849"
                      value={claimCodeInput}
                      onChange={(e) => setClaimCodeInput(e.target.value.toUpperCase())}
                      className="neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] w-36"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={claiming}
                    className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2.5 disabled:opacity-50 cursor-pointer"
                  >
                    <MicroLed tone="violet" />
                    <span>{claiming ? "Vinculando..." : "Reclamar GPS →"}</span>
                  </button>
                </div>
              </form>
            </details>

            {loadingClient ? (
              <div className="flat-readout-light dark:flat-readout-dark p-10 text-center font-mono text-xs uppercase tracking-widest text-[#334155] dark:text-[#CBD5E1]">
                Sincronizando flota KROVAL Live...
              </div>
            ) : myDevices.length === 0 ? (
              <div className="flat-readout-light dark:flat-readout-dark p-10 text-center space-y-4">
                <Radio className="w-9 h-9 text-[#0B0B0D] dark:text-[#E2E8F0] mx-auto" aria-hidden="true" />
                <h2 className="font-display text-lg font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Sin vehículos vinculados todavía
                </h2>
                <p className="text-sm text-[#334155] dark:text-[#CBD5E1] max-w-md mx-auto">
                  Solicita una instalación con técnicos certificados o ingresa arriba el código de
                  reclamación recibido en tu celular.
                </p>
                <Link
                  href="/servicios/nuevo"
                  className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-5 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2.5"
                >
                  <MicroLed tone="violet" />
                  <span>Solicitar Servicio →</span>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Columna izquierda: Flota + Renovación colapsable */}
                <div className="lg:col-span-4 space-y-4">
                  <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                    <span>FLOTA ({myDevices.length})</span>
                    <button
                      type="button"
                      onClick={loadClientData}
                      className="inline-flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0] hover:underline cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Actualizar</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {myDevices.map((d) => {
                      const active = selectedDevice?.id === d.id
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setSelectedDeviceId(d.id)
                            setLastSmsFallback(null)
                            setPlaybackPoints([])
                          }}
                          className={`w-full text-left p-4 transition-colors cursor-pointer ${
                            active
                              ? "neu-raised-light dark:neu-raised-dark rounded-[6px] border-l-[3px] border-l-[#5A29E4]"
                              : "flat-readout-light dark:flat-readout-dark hover:bg-[#FFFFFF] dark:hover:bg-[#232429]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-2 font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              <MicroLed tone={d.is_online ? "violet" : "neutral"} />
                              {d.plate}
                            </span>
                            <span className="font-mono text-[11px] uppercase px-2 py-0.5 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {d.is_online ? "EN LÍNEA" : d.status.toUpperCase()}
                            </span>
                          </div>
                          <div className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-1.5 font-mono">
                            {d.alias} · {d.model_name}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-2 font-mono tabular-telemetry">
                            <span>SIM {d.sim_operator}</span>
                            <span>
                              {d.subscription.days_remaining > 0
                                ? `${d.subscription.days_remaining}D PLAN`
                                : d.subscription.status.toUpperCase()}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  {/* Privacidad 24h nota plana */}
                  <div className="flat-readout-light dark:flat-readout-dark p-3.5 text-xs text-[#334155] dark:text-[#CBD5E1] space-y-1">
                    <div className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                      PRIVACIDAD 24H ACTIVA
                    </div>
                    <p>Solo el propietario consulta la ubicación pasadas 24h del montaje.</p>
                  </div>

                  {/* Renovación multi-vehículo Wompi colapsada */}
                  <details className="flat-readout-light dark:flat-readout-dark p-4">
                    <summary className="cursor-pointer flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                      <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Renovar Suscripción (Mes 2+)</span>
                    </summary>
                    <div className="mt-3 pt-3 border-t border-[#64748B] space-y-3">
                      <div className="space-y-1.5">
                        {myDevices.map((d) => (
                          <label
                            key={d.id}
                            htmlFor={`${baseId}-renew-${d.id}`}
                            className="flex items-center gap-2 text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0]"
                          >
                            <input
                              id={`${baseId}-renew-${d.id}`}
                              type="checkbox"
                              checked={effectiveRenewalIds.includes(d.id)}
                              onChange={(e) =>
                                setSelectedRenewalIds((prev) => {
                                  const base = prev ?? (selectedDevice ? [selectedDevice.id] : [])
                                  return e.target.checked
                                    ? [...base, d.id]
                                    : base.filter((id) => id !== d.id)
                                })
                              }
                              className="accent-[#5A29E4]"
                            />
                            <span>
                              {d.plate} ({formatCOP(d.sim_monthly_cost_cop)} base SIM)
                            </span>
                          </label>
                        ))}
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor={`${baseId}-plan-select`}
                          className="block font-mono text-[10px] uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]"
                        >
                          Ciclo de facturación
                        </label>
                        <select
                          id={`${baseId}-plan-select`}
                          value={selectedPlanCode}
                          onChange={(e) => setSelectedPlanCode(e.target.value)}
                          className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                        >
                          {plans.map((p) => (
                            <option key={p.code} value={p.code}>
                              {p.name} — {formatCOP(p.pricing.client_price_cop)}/veh
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={handleRenewalCheckout}
                        disabled={processingRenewal}
                        className="w-full neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center justify-center gap-2.5 disabled:opacity-50 cursor-pointer"
                      >
                        <MicroLed tone="violet" />
                        <span>{processingRenewal ? "Procesando..." : "Renovar Seleccionados →"}</span>
                      </button>
                    </div>
                  </details>
                </div>

                {/* Columna derecha: Monitor en vivo & acciones clonadas */}
                {selectedDevice && (
                  <div className="lg:col-span-8 space-y-4">
                    <div className="flat-readout-light dark:flat-readout-dark p-5 space-y-5">
                      <div className="font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] flex items-center gap-2">
                        <MicroLed tone={selectedDevice.is_online ? "violet" : "neutral"} />
                        <span>MONITOREANDO: {selectedDevice.plate}</span>
                      </div>

                      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#64748B] pb-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="font-display text-xl font-extrabold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {selectedDevice.plate}
                            </h2>
                            <span className="font-mono text-[11px] px-2 py-0.5 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {selectedDevice.network_type}
                            </span>
                            {selectedDevice.telemetry.engine_blocked && (
                              <span className="font-mono text-[11px] px-2 py-0.5 border border-[#D91E36] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                MOTOR BLOQUEADO
                              </span>
                            )}
                          </div>
                          <p className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1] mt-1">
                            {selectedDevice.alias} · IMEI {selectedDevice.imei_raw} · SIM{" "}
                            {selectedDevice.sim_operator} ({selectedDevice.sim_phone || "sin número"})
                          </p>
                          <p className="tabular-telemetry text-xs text-[#0B0B0D] dark:text-[#E2E8F0] mt-2 inline-flex items-center gap-2 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-1">
                            <MicroLed tone={selectedDevice.is_online ? "amber" : "neutral"} />
                            KROVAL LIVE · {formatCoord(selectedDevice.telemetry.lat, selectedDevice.telemetry.lng)}
                          </p>
                        </div>

                        {selectedDevice.telemetry.lat !== null &&
                          selectedDevice.telemetry.lng !== null && (
                            <a
                              href={`https://www.google.com/maps?q=${selectedDevice.telemetry.lat},${selectedDevice.telemetry.lng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-3.5 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2"
                            >
                              <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Abrir Mapa</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          )}
                      </div>

                      {/* Celdas planas (0px) de telemetría */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="flat-readout-light dark:flat-readout-dark bg-[#E8ECF4] dark:bg-[#121317] p-3">
                          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
                            <Gauge className="w-3.5 h-3.5" aria-hidden="true" /> Velocidad
                          </div>
                          <div className="tabular-telemetry text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mt-1">
                            {selectedDevice.telemetry.speed_kmh} KM/H
                          </div>
                        </div>

                        <div className="flat-readout-light dark:flat-readout-dark bg-[#E8ECF4] dark:bg-[#121317] p-3">
                          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
                            <Power className="w-3.5 h-3.5" aria-hidden="true" /> Ignición ACC
                          </div>
                          <div className="tabular-telemetry text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mt-1">
                            {selectedDevice.telemetry.ignition ? "ENCENDIDO" : "APAGADO"}
                          </div>
                        </div>

                        <div className="flat-readout-light dark:flat-readout-dark bg-[#E8ECF4] dark:bg-[#121317] p-3">
                          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
                            <BatteryCharging className="w-3.5 h-3.5" aria-hidden="true" /> Voltaje
                          </div>
                          <div className="tabular-telemetry text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mt-1">
                            {selectedDevice.telemetry.power_voltage
                              ? `${selectedDevice.telemetry.power_voltage.toFixed(1)}V`
                              : selectedDevice.telemetry.battery_level !== null
                                ? `${selectedDevice.telemetry.battery_level}%`
                                : "N/D"}
                          </div>
                        </div>

                        <div className="flat-readout-light dark:flat-readout-dark bg-[#E8ECF4] dark:bg-[#121317] p-3">
                          <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
                            <Signal className="w-3.5 h-3.5" aria-hidden="true" /> Relé Motor
                          </div>
                          <div className="tabular-telemetry text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mt-1">
                            {selectedDevice.telemetry.engine_blocked ? "BLOQUEADO" : "ACTIVO"}
                          </div>
                        </div>
                      </div>

                      {selectedDevice.telemetry.power_cut_alert && (
                        <div className="flat-readout-light dark:flat-readout-dark border-[#D91E36] bg-[#E8ECF4] dark:bg-[#121317] p-3 flex items-center gap-2.5 text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
                          <ShieldAlert className="w-4 h-4 text-[#D91E36] shrink-0" aria-hidden="true" />
                          <span>Alerta de corte de energía o desconexión de batería principal.</span>
                        </div>
                      )}

                      {/* Ley de Proximidad: Control Crítico separado de Gestión e Historial */}
                      <div className="pt-3 border-t border-[#64748B] space-y-4">
                        <div className="space-y-2">
                          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                            Control Crítico
                          </div>
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              onClick={() => openEngineConfirmDialog("stop")}
                              className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2.5 cursor-pointer"
                            >
                              <MicroLed tone="red" />
                              <PowerOff className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>CORTE 0 KM/H →</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openEngineConfirmDialog("resume")}
                              className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2.5 cursor-pointer"
                            >
                              <MicroLed tone="violet" />
                              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>RESTAURAR MOTOR →</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleEmergencyMode}
                              className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2.5 cursor-pointer"
                            >
                              <MicroLed tone="red" />
                              <AlertOctagon className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>TOKEN 24H →</span>
                            </button>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#64748B] space-y-2">
                          <div className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                            Gestión e Historial
                          </div>
                          <div className="flex flex-wrap gap-3">
                            <button
                              type="button"
                              onClick={handleLoadPlayback}
                              disabled={loadingPlayback}
                              className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2.5 disabled:opacity-50 cursor-pointer"
                            >
                              <MicroLed tone="amber" />
                              <Route className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{loadingPlayback ? "Cargando..." : "Ver Recorrido 24h →"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowTransferForm((v) => !v)}
                              className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2.5 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2.5 cursor-pointer"
                            >
                              <MicroLed tone="neutral" />
                              <ArrowRightLeft className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Traspasar →</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Dialog nativo <dialog> modal según modern-web-guidance */}
                    <dialog
                      ref={engineDialogRef}
                      onClose={() => setPendingActionConfirm(null)}
                      aria-labelledby={`${baseId}-engine-dialog-title`}
                      className="m-auto bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] p-6 max-w-md w-[calc(100%-2rem)]"
                    >
                      <h3
                        id={`${baseId}-engine-dialog-title`}
                        className="font-display text-lg font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]"
                      >
                        {pendingActionConfirm === "stop"
                          ? "Confirmar Corte de Motor a 0 KM/H"
                          : "Confirmar Restauración de Motor"}
                      </h3>
                      <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mt-2">
                        {pendingActionConfirm === "stop"
                          ? `Velocidad actual: ${selectedDevice.telemetry.speed_kmh} KM/H. Se enviará orden de bloqueo a ${selectedDevice.plate} por red 4G con respaldo SMS automático.`
                          : `Se habilitará nuevamente el circuito de arranque en ${selectedDevice.plate}.`}
                      </p>
                      <form method="dialog" className="mt-5 flex justify-end gap-3">
                        <button
                          type="submit"
                          autoFocus
                          className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] cursor-pointer"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={sendingCmd || !pendingActionConfirm}
                          onClick={() =>
                            pendingActionConfirm && handleEngineCommand(pendingActionConfirm)
                          }
                          className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                        >
                          <MicroLed tone={pendingActionConfirm === "stop" ? "red" : "violet"} />
                          <span>{sendingCmd ? "Enviando..." : "Ejecutar Orden →"}</span>
                        </button>
                      </form>
                    </dialog>

                    {/* Respaldo híbrido SMS */}
                    {lastSmsFallback && (
                      <div className="flat-readout-light dark:flat-readout-dark p-4 space-y-2.5">
                        <div className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                          Respaldo Híbrido SMS
                        </div>
                        <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">{lastSmsFallback.reason}</p>
                        <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#E8ECF4] dark:bg-[#121317] p-3 border border-[#64748B]">
                          <code className="font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {lastSmsFallback.sms_body}
                          </code>
                          <div className="flex flex-wrap items-center gap-2">
                            <CopyActionButton
                              text={lastSmsFallback.sms_body}
                              ariaLabel="Copiar comando SMS de corte"
                            />
                            {lastSmsFallback.phone_number && (
                              <a
                                href={`sms:${lastSmsFallback.phone_number}?body=${encodeURIComponent(
                                  lastSmsFallback.sms_body
                                )}`}
                                className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2"
                              >
                                <MicroLed tone="amber" />
                                <span>SMS ({lastSmsFallback.phone_number}) →</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Enlace público Token 24h */}
                    {emergencyShareUrl && (
                      <div className="flat-readout-light dark:flat-readout-dark p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2">
                            <Share2 className="w-4 h-4" aria-hidden="true" /> Enlace en Vivo 24h
                            (Policía / Reacción)
                          </span>
                          <Link
                            href={`/servicios/nuevo?type=vehicle_recovery&plate=${encodeURIComponent(
                              selectedDevice.plate
                            )}`}
                            className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2"
                          >
                            <MicroLed tone="red" />
                            <span>Despachar Reacción →</span>
                          </Link>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#E8ECF4] dark:bg-[#121317] p-2.5 border border-[#64748B]">
                          <span className="font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                            {emergencyShareUrl}
                          </span>
                          <CopyActionButton
                            text={emergencyShareUrl}
                            ariaLabel="Copiar enlace público de emergencia"
                          />
                        </div>
                      </div>
                    )}

                    {/* Traspaso */}
                    {showTransferForm && (
                      <form
                        onSubmit={handleTransferOwnership}
                        className="flat-readout-light dark:flat-readout-dark p-4 space-y-3"
                      >
                        <div className="font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                          Traspasar GPS {selectedDevice.plate} a Nuevo Titular
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <label
                              htmlFor={`${baseId}-tr-phone`}
                              className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                            >
                              Celular nuevo dueño
                            </label>
                            <input
                              id={`${baseId}-tr-phone`}
                              type="text"
                              required
                              placeholder="+573..."
                              value={transferPhone}
                              onChange={(e) => setTransferPhone(e.target.value)}
                              className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label
                              htmlFor={`${baseId}-tr-name`}
                              className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                            >
                              Nombre titular SIM
                            </label>
                            <input
                              id={`${baseId}-tr-name`}
                              type="text"
                              required
                              placeholder="Nombre completo"
                              value={transferName}
                              onChange={(e) => setTransferName(e.target.value)}
                              className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                            />
                          </div>
                          <div className="space-y-1">
                            <label
                              htmlFor={`${baseId}-tr-doc`}
                              className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                            >
                              Cédula titular
                            </label>
                            <input
                              id={`${baseId}-tr-doc`}
                              type="text"
                              required
                              placeholder="Documento CC"
                              value={transferDoc}
                              onChange={(e) => setTransferDoc(e.target.value)}
                              className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                            />
                          </div>
                        </div>
                        <button
                          type="submit"
                          className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2 cursor-pointer"
                        >
                          <MicroLed tone="amber" />
                          <span>Confirmar Traspaso →</span>
                        </button>
                      </form>
                    )}

                    {/* Recorrido simplificado */}
                    {playbackPoints.length > 0 && (
                      <div className="flat-readout-light dark:flat-readout-dark p-4 space-y-2">
                        <div className="font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                          Historial Simplificado (24h · {playbackPoints.length} puntos)
                        </div>
                        <div className="max-h-44 overflow-y-auto space-y-1 font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
                          {playbackPoints.slice(0, 20).map((pt, idx) => (
                            <div
                              key={idx}
                              className="flex justify-between border-b border-[#64748B] py-1"
                            >
                              <span className="tabular-telemetry">
                                {formatCoord(pt.lat, pt.lng)}
                              </span>
                              <span className="tabular-telemetry">
                                {pt.speed_kmh} KM/H · {pt.ignition ? "ACC ON" : "ACC OFF"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Técnico Certificado de Cabecera */}
                    <div className="flat-readout-light dark:flat-readout-dark p-4 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-3">
                        <Wrench className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                        <div>
                          <div className="font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]">
                            Técnico Certificado de Cabecera
                          </div>
                          <div className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {selectedDevice.head_technician.full_name}
                          </div>
                        </div>
                      </div>
                      {selectedDevice.head_technician.phone && (
                        <a
                          href={`tel:${selectedDevice.head_technician.phone}`}
                          className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-3 py-1.5 font-mono text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-1.5"
                        >
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{selectedDevice.head_technician.phone}</span>
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ============================================================
            VISTA TÉCNICO: WIZARD 4 PASOS + CARTERA 24H
           ============================================================ */}
        {viewMode === "technician" && isTechCapable && (
          <div
            id={`${baseId}-panel-technician`}
            role="tabpanel"
            tabIndex={0}
            aria-labelledby={`${baseId}-tab-technician`}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flat-readout-light dark:flat-readout-dark p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <MicroLed tone={catalog?.is_certified ? "violet" : "red"} />
                  <GraduationCap className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      {catalog?.is_certified
                        ? "Técnico Certificado en Instalación GPS"
                        : "Certificación GPS Obligatoria Pendiente"}
                    </div>
                    <div className="text-xs text-[#334155] dark:text-[#CBD5E1]">
                      {catalog?.is_certified
                        ? "Autorizado para registrar IMEIs y provisionar hacia KROVAL Live."
                        : "Aprueba el módulo en Escuela KROVAL para activar instalaciones."}
                    </div>
                  </div>
                </div>
                {!catalog?.is_certified && (
                  <Link
                    href="/escuela"
                    className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-3 py-2 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] whitespace-nowrap"
                  >
                    Escuela KROVAL →
                  </Link>
                )}
              </div>

              <div className="flat-readout-light dark:flat-readout-dark p-4 flex items-center justify-between">
                <div>
                  <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                    Comisión en Servicios (Nivel Pro a 20 GPS)
                  </div>
                  <div className="tabular-telemetry text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mt-1">
                    {((catalog?.effective_commission_rate ?? 0.1) * 100).toFixed(0)}% ·{" "}
                    {catalog?.active_devices_count ?? 0}/{catalog?.pro_tier_threshold ?? 20} activos
                  </div>
                </div>
                <MicroLed tone={catalog?.is_pro_tier ? "violet" : "amber"} />
              </div>
            </div>

            {/* Wizard de 4 pasos */}
            <div className="flat-readout-light dark:flat-readout-dark p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#64748B] pb-4">
                <h2 className="font-display text-lg font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Asistente de Instalación GPS
                </h2>
                <div className="flex flex-wrap gap-1.5 font-mono text-xs">
                  {[
                    { n: 1 as const, label: "1. Hardware & IMEI" },
                    { n: 2 as const, label: "2. SIM & Titular" },
                    { n: 3 as const, label: "3. Comandos SMS" },
                    { n: 4 as const, label: "4. Señal KROVAL Live" },
                  ].map((s) => {
                    const stepBlocked = (s.n === 3 || s.n === 4) && !installResult
                    const isStepActive = wizardStep === s.n
                    return (
                      <button
                        key={s.n}
                        type="button"
                        disabled={stepBlocked}
                        title={
                          stepBlocked
                            ? "Registra primero el hardware en los pasos 1 y 2"
                            : undefined
                        }
                        aria-current={isStepActive ? "step" : undefined}
                        onClick={() => setWizardStep(s.n)}
                        className={`px-3 py-1.5 rounded-[6px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                          isStepActive
                            ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#5A29E4] text-[#0B0B0D] dark:text-[#E2E8F0]"
                            : "neu-raised-light dark:neu-raised-dark text-[#334155] dark:text-[#CBD5E1]"
                        }`}
                      >
                        <MicroLed tone={isStepActive ? "violet" : "neutral"} />
                        <span>{s.label}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <form onSubmit={handleInstallSubmit} className="space-y-4">
                {wizardStep === 1 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-model`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Modelo GPS Homologado
                      </label>
                      <select
                        id={`${baseId}-wiz-model`}
                        value={effectiveWizModelId}
                        onChange={(e) => setWizModelId(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      >
                        {catalog?.models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.brand} {m.model} ({m.traccar_protocol}:{m.port} · {m.network_type})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-imei`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        IMEI (15 dígitos)
                      </label>
                      <input
                        id={`${baseId}-wiz-imei`}
                        type="text"
                        required
                        placeholder="864219048291042"
                        value={wizImei}
                        onChange={(e) => setWizImei(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      />
                      {selectedModel?.id_format_rule && (
                        <p className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1]">
                          Formato ID: {selectedModel.id_format_rule}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-plate`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Placa del vehículo
                      </label>
                      <input
                        id={`${baseId}-wiz-plate`}
                        type="text"
                        required
                        placeholder="KJP482"
                        value={wizPlate}
                        onChange={(e) => setWizPlate(e.target.value.toUpperCase())}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs font-mono uppercase text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-alias`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Referencia vehículo
                      </label>
                      <input
                        id={`${baseId}-wiz-alias`}
                        type="text"
                        required
                        placeholder="Mazda CX-30 / Yamaha NMAX"
                        value={wizAlias}
                        onChange={(e) => setWizAlias(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-vtype`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Tipo de vehículo
                      </label>
                      <select
                        id={`${baseId}-wiz-vtype`}
                        value={wizVehicleType}
                        onChange={(e) => setWizVehicleType(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      >
                        <option value="motorcycle">Motocicleta</option>
                        <option value="car">Automóvil</option>
                        <option value="truck">Camión / Carga</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-pwd`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Clave SMS equipo (opcional)
                      </label>
                      <input
                        id={`${baseId}-wiz-pwd`}
                        type="text"
                        placeholder="123456 por defecto"
                        value={wizDevicePwd}
                        onChange={(e) => setWizDevicePwd(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      />
                    </div>
                    <div className="sm:col-span-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => setWizardStep(2)}
                        className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <MicroLed tone="violet" />
                        <span>Siguiente: SIM & Titular →</span>
                      </button>
                    </div>
                  </div>
                )}

                {wizardStep === 2 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-simplan`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Operador SIM (Mes 1 $0 margen)
                      </label>
                      <select
                        id={`${baseId}-wiz-simplan`}
                        value={effectiveWizSimPlanId}
                        onChange={(e) => setWizSimPlanId(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      >
                        {catalog?.sim_plans.map((sp) => (
                          <option key={sp.id} value={sp.id}>
                            {sp.operator} — {sp.package_name} ({formatCOP(sp.recharge_cost_cop)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-iccid`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        ICCID de la SIM
                      </label>
                      <input
                        id={`${baseId}-wiz-iccid`}
                        type="text"
                        required
                        placeholder="8957..."
                        value={wizIccid}
                        onChange={(e) => setWizIccid(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-simphone`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Celular de la SIM
                      </label>
                      <input
                        id={`${baseId}-wiz-simphone`}
                        type="text"
                        required
                        placeholder="+573..."
                        value={wizSimPhone}
                        onChange={(e) => setWizSimPhone(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-hname`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Nombre completo titular SIM
                      </label>
                      <input
                        id={`${baseId}-wiz-hname`}
                        type="text"
                        required
                        placeholder="Nombre cliente"
                        value={wizHolderName}
                        onChange={(e) => setWizHolderName(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-hdoc`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Cédula titular SIM
                      </label>
                      <input
                        id={`${baseId}-wiz-hdoc`}
                        type="text"
                        required
                        placeholder="Documento CC"
                        value={wizHolderDoc}
                        onChange={(e) => setWizHolderDoc(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor={`${baseId}-wiz-svc`}
                        className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                      >
                        Vincular a servicio KROVAL (opcional)
                      </label>
                      <select
                        id={`${baseId}-wiz-svc`}
                        value={wizServiceId}
                        onChange={(e) => setWizServiceId(e.target.value)}
                        className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                      >
                        <option value="">Cliente directo (Bono $5.000 Mes 2)</option>
                        {catalog?.active_gps_services.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title} ({s.vehicle_plate || "Sin placa"})
                          </option>
                        ))}
                      </select>
                    </div>
                    {!wizServiceId && (
                      <div className="sm:col-span-2 space-y-1">
                        <label
                          htmlFor={`${baseId}-wiz-cphone`}
                          className="block font-mono text-[10px] uppercase text-[#334155] dark:text-[#CBD5E1]"
                        >
                          Celular cliente para código de entrega
                        </label>
                        <input
                          id={`${baseId}-wiz-cphone`}
                          type="text"
                          required
                          placeholder="+573..."
                          value={wizClientPhone}
                          onChange={(e) => setWizClientPhone(e.target.value)}
                          className="w-full neu-inset-light dark:neu-inset-dark rounded-[6px] px-3 py-2 text-xs text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                        />
                      </div>
                    )}
                    <div className="sm:col-span-2 flex justify-between">
                      <button
                        type="button"
                        onClick={() => setWizardStep(1)}
                        className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs uppercase text-[#0B0B0D] dark:text-[#E2E8F0] cursor-pointer"
                      >
                        Atrás
                      </button>
                      <button
                        type="submit"
                        disabled={installing || !catalog?.is_certified}
                        className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-5 py-2 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        <MicroLed tone="violet" />
                        <span>{installing ? "Registrando..." : "Registrar & Generar SMS →"}</span>
                      </button>
                    </div>
                  </div>
                )}
              </form>

              {wizardStep === 3 && installResult && (
                <div className="space-y-4">
                  <div className="flat-readout-light dark:flat-readout-dark bg-[#E8ECF4] dark:bg-[#121317] p-4 font-mono text-xs text-[#334155] dark:text-[#CBD5E1] flex flex-wrap justify-between gap-2">
                    <div>
                      UniqueID KROVAL Live:{" "}
                      <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">{installResult.traccar_unique_id}</strong>{" "}
                      · {installResult.protocol}:{installResult.port}
                    </div>
                    {installResult.claim_code && (
                      <div>
                        Código entrega:{" "}
                        <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">{installResult.claim_code}</strong>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    {installResult.sms_commands.map((cmd) => (
                      <div
                        key={cmd.step}
                        className="flat-readout-light dark:flat-readout-dark bg-[#E8ECF4] dark:bg-[#121317] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <div className="font-mono text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                            Paso {cmd.step}: {cmd.title}
                          </div>
                          <code className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">{cmd.command}</code>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <CopyActionButton
                            text={cmd.command}
                            ariaLabel={`Copiar comando paso ${cmd.step}`}
                          />
                          <a
                            href={`sms:${installResult.sim_phone}?body=${encodeURIComponent(
                              cmd.command
                            )}`}
                            className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-3 py-1.5 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-1.5"
                          >
                            <MicroLed tone="amber" />
                            <span>Abrir SMS →</span>
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setWizardStep(4)
                        void handleCheckSignal()
                      }}
                      className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <MicroLed tone="violet" />
                      <span>Verificar Señal en KROVAL Live →</span>
                    </button>
                  </div>
                </div>
              )}

              {wizardStep === 4 && installResult && (
                <div className="flat-readout-light dark:flat-readout-dark bg-[#E8ECF4] dark:bg-[#121317] p-5 space-y-4 text-center">
                  <Radio className="w-8 h-8 mx-auto text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                  <div>
                    <div className="font-mono text-sm font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Estado actual: {signalStatus?.status || installResult.status}
                    </div>
                    <div className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1] mt-1">
                      GPRS: {signalStatus?.gprs_connected ? "OK" : "Pendiente"} · Fix GPS:{" "}
                      {signalStatus?.gps_fixed ? "Confirmado" : "Verificando cada 5s"} ·{" "}
                      {formatCoord(signalStatus?.lat ?? null, signalStatus?.lng ?? null)}
                    </div>
                  </div>
                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleCheckSignal}
                      className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2 cursor-pointer"
                    >
                      <MicroLed tone="amber" />
                      <span>Consultar Estado →</span>
                    </button>
                    {process.env.NODE_ENV === "development" && (
                      <button
                        type="button"
                        onClick={handleSimulateSignal}
                        className="neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 py-2 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center gap-2 cursor-pointer"
                      >
                        <MicroLed tone="neutral" />
                        <span>Simular Señal (Dev)</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Tabla responsiva de cartera técnica con regla 24h */}
            <div
              tabIndex={0}
              role="region"
              aria-labelledby={`${baseId}-tech-portfolio-caption`}
              className="flat-readout-light dark:flat-readout-dark overflow-x-auto"
            >
              <table className="w-full text-sm text-left">
                <caption
                  id={`${baseId}-tech-portfolio-caption`}
                  className="p-4 border-b border-[#64748B] text-left"
                >
                  <span className="block font-display text-base font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Cartera Técnica ({techPortfolio.length})
                  </span>
                  <span className="block text-xs text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                    Las coordenadas se ocultan automáticamente pasadas 24 horas desde la instalación.
                  </span>
                </caption>
                <thead className="bg-[#E8ECF4] dark:bg-[#121317] font-mono text-[#334155] dark:text-[#CBD5E1] text-xs uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Vehículo
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Titular
                    </th>
                    <th scope="col" className="px-4 py-3">
                      SIM / Estado
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Ubicación (Regla 24h)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#64748B]">
                  {techPortfolio.map((item) => (
                    <tr key={item.id}>
                      <th scope="row" className="px-4 py-3 font-normal text-left">
                        <div className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">{item.plate}</div>
                        <div className="text-xs text-[#334155] dark:text-[#CBD5E1]">{item.alias}</div>
                      </th>
                      <td className="px-4 py-3 text-xs text-[#0B0B0D] dark:text-[#E2E8F0]">{item.owner_name}</td>
                      <td className="px-4 py-3 font-mono text-xs">
                        <div className="text-[#0B0B0D] dark:text-[#E2E8F0]">{item.sim_operator}</div>
                        <div className="text-[#334155] dark:text-[#CBD5E1] uppercase">{item.status}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {item.location_hidden_privacy ? (
                          <span className="inline-flex items-center gap-1.5 text-[#334155] dark:text-[#CBD5E1]">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Expirada (&gt;24h)</span>
                          </span>
                        ) : item.last_lat !== null && item.last_lng !== null ? (
                          <span className="tabular-telemetry text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {formatCoord(item.last_lat, item.last_lng)}
                          </span>
                        ) : (
                          <span className="text-[#334155] dark:text-[#CBD5E1]">Sin coordenadas aún</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {techPortfolio.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-[#334155] dark:text-[#CBD5E1] text-xs font-mono">
                        Sin instalaciones GPS registradas desde esta cuenta.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================
            VISTA SUBDISTRIBUIDOR: TALLER / ORGANIZACIÓN
           ============================================================ */}
        {viewMode === "organization" && isOrgCapable && (
          <div
            id={`${baseId}-panel-organization`}
            role="tabpanel"
            tabIndex={0}
            aria-labelledby={`${baseId}-tab-organization`}
            className="space-y-6"
          >
            {!orgPortfolio?.organization ? (
              <div className="flat-readout-light dark:flat-readout-dark p-8 text-center text-[#334155] dark:text-[#CBD5E1] text-sm">
                Tu cuenta aún no pertenece a un taller o subdistribuidor activo.
              </div>
            ) : (
              <>
                <div className="flat-readout-light dark:flat-readout-dark p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <Building2 className="w-6 h-6 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                    <div>
                      <h2 className="font-display text-lg font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                        {orgPortfolio.organization.name}
                      </h2>
                      <p className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
                        NIT {orgPortfolio.organization.nit || "-"} ·{" "}
                        {orgPortfolio.organization.city || "Colombia"}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-4 font-mono text-xs tabular-telemetry text-[#334155] dark:text-[#CBD5E1]">
                    <span>
                      TOTAL <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">{orgPortfolio.summary.total}</strong>
                    </span>
                    <span>
                      ACTIVOS{" "}
                      <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">{orgPortfolio.summary.active}</strong>
                    </span>
                    <span>
                      GRACIA{" "}
                      <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                        {orgPortfolio.summary.grace_period ?? 0}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {orgPortfolio.members.map((m) => (
                    <div key={m.user_id} className="flat-readout-light dark:flat-readout-dark p-4 text-xs space-y-1">
                      <div className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">{m.full_name}</div>
                      <div className="font-mono text-[#334155] dark:text-[#CBD5E1] uppercase">{m.org_role}</div>
                      <div className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] pt-1">
                        {m.devices_installed} vehículos instalados
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </main>
  )
}
