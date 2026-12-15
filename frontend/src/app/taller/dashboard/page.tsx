"use client"

import { useState, useEffect, useCallback } from "react"
import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import {
  fetchWithAuth,
  getMyTopUpRequests,
  saveTokens,
  saveUser,
  subscribeUserTopUpEvents,
  type TopUpRequestItem,
} from "@/lib/api"
import { BreBTopUpModal } from "@/components/topup/BreBTopUpModal"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Building2,
  Users,
  Wallet,
  CheckCircle2,
  ShieldCheck,
  Plus,
  RefreshCw,
  Wrench,
  Sliders,
  GraduationCap,
  ArrowRight,
  Gift,
  AlertCircle,
  UserPlus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Briefcase,
  MapPin,
  Loader2,
  Award,
  X,
} from "lucide-react"

interface OrgMember {
  id: string
  organization_id: string
  user_id: string
  full_name: string
  phone: string
  email?: string | null
  org_role: "owner" | "manager" | "technician"
  status: "invited" | "active" | "suspended"
  credit_quota: number | null
  quota_used: number
  quota_remaining: number | null
  specializations: string[]
  is_available: boolean
  is_verified: boolean
  average_rating: number
  courses_validated: boolean
  is_admin_validated: boolean
  completed_required_courses: number
  total_required_courses: number
  active_services_count: number
  completed_services_count: number
}

interface OrganizationData {
  id: string
  name: string
  nit?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  city: string
  dispatch_mode: "manual" | "direct"
  is_verified: boolean
  is_active: boolean
  wallet: {
    balance: number
    total_recharged: number
    total_consumed: number
    welcome_bonus_granted: boolean
    welcome_bonus_amount: number
    total_quota_assigned: number
    total_quota_used: number
  }
  my_membership: {
    member_id: string
    org_role: "owner" | "manager" | "technician"
    status: string
    credit_quota: number | null
    quota_used: number
  }
  metrics: {
    total_members: number
    total_technicians: number
    available_technicians: number
    validated_technicians: number
    active_services: number
    completed_services: number
  }
  members: OrgMember[]
}

interface AvailableServiceItem {
  id: string
  title: string
  description?: string | null
  service_type: string
  status: string
  service_address: string
  service_city: string
  estimated_price?: number | null
  vehicle_type?: string | null
  vehicle_model?: string | null
  vehicle_plate?: string | null
  scheduled_date?: string | null
}

interface TeamServiceItem {
  id: string
  title: string
  service_type: string
  status: string
  service_address: string
  estimated_price?: number | null
  final_price?: number | null
  technician_id?: string | null
  technician_name: string
  scheduled_date?: string | null
}

function formatCOP(amount: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0)
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message.trim().length > 0) {
    return err.message
  }
  return fallback
}

const SPECIALIZATION_OPTIONS = [
  { value: "gps_installation", label: "Instalación GPS" },
  { value: "alarm_installation", label: "Alarmas Vehiculares" },
  { value: "camera_installation", label: "Dashcams / Cámaras" },
  { value: "battery_jump", label: "Desvare / Batería" },
  { value: "locksmith", label: "Cerrajería Automotriz" },
  { value: "tire_change", label: "Llantas en Ruta" },
]

export default function TallerDashboardPage() {
  return (
    <ProtectedRoute allowedRoles={["company_admin", "admin"]}>
      <TallerDashboardContent />
    </ProtectedRoute>
  )
}

function TallerDashboardContent() {
  const { user, refreshUser } = useAuth()
  const [org, setOrg] = useState<OrganizationData | null>(null)
  const [notRegisteredYet, setNotRegisteredYet] = useState(false)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [activeTab, setActiveTab] = useState<"team" | "dispatch">("team")
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  )

  // Services state for Dispatch tab
  const [availableServices, setAvailableServices] = useState<AvailableServiceItem[]>([])
  const [teamServices, setTeamServices] = useState<TeamServiceItem[]>([])
  const [selectedTechByService, setSelectedTechByService] = useState<Record<string, string>>({})
  const [assigningServiceId, setAssigningServiceId] = useState<string | null>(null)

  // Register Workshop Form
  const [regName, setRegName] = useState("")
  const [regNit, setRegNit] = useState("")
  const [regCity, setRegCity] = useState("Medellín")
  const [regAddress, setRegAddress] = useState("")
  const [regDispatchMode, setRegDispatchMode] = useState<"manual" | "direct">("manual")
  const [submittingReg, setSubmittingReg] = useState(false)

  // Add Member Modal
  const [addMemberOpen, setAddMemberOpen] = useState(false)
  const [newTechName, setNewTechName] = useState("")
  const [newTechPhone, setNewTechPhone] = useState("")
  const [newTechQuota, setNewTechQuota] = useState("")
  const [newTechRole, setNewTechRole] = useState<"technician" | "manager">("technician")
  const [newTechValidateCourses, setNewTechValidateCourses] = useState(true)
  const [newTechSpecs, setNewTechSpecs] = useState<string[]>([
    "gps_installation",
    "alarm_installation",
  ])
  const [addingMember, setAddingMember] = useState(false)
  const [memberModalError, setMemberModalError] = useState<string | null>(null)

  // Quota Modal
  const [quotaModalMember, setQuotaModalMember] = useState<OrgMember | null>(null)
  const [quotaInput, setQuotaInput] = useState("")
  const [quotaUnlimited, setQuotaUnlimited] = useState(false)
  const [quotaResetUsed, setQuotaResetUsed] = useState(false)
  const [savingQuota, setSavingQuota] = useState(false)
  const [quotaModalError, setQuotaModalError] = useState<string | null>(null)

  // Remove Member Confirmation Dialog
  const [memberToRemove, setMemberToRemove] = useState<OrgMember | null>(null)
  const [removingMember, setRemovingMember] = useState(false)
  const [removeModalError, setRemoveModalError] = useState<string | null>(null)

  // Recharge Modal
  const [rechargeOpen, setRechargeOpen] = useState(false)
  const [topUpRequests, setTopUpRequests] = useState<TopUpRequestItem[]>([])

  const loadOrganization = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    try {
      const res = await fetchWithAuth("/organizations/me")
      if (res.status === 404) {
        setNotRegisteredYet(true)
        setOrg(null)
        return
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail || "No se pudo cargar la información del taller")
      }
      const data: OrganizationData = await res.json()
      setOrg(data)
      setNotRegisteredYet(false)

      if (data.my_membership.org_role === "owner" || data.my_membership.org_role === "manager") {
        const [svcRes, reqsData] = await Promise.all([
          fetchWithAuth("/organizations/me/services"),
          getMyTopUpRequests(3).catch(() => [] as TopUpRequestItem[]),
        ])
        if (svcRes.ok) {
          const svcData = await svcRes.json()
          setAvailableServices(svcData.available_services || [])
          setTeamServices(svcData.team_services || [])
        }
        setTopUpRequests(reqsData)
      }
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: getErrorMessage(err, "Error al cargar el taller"),
      })
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadOrganization()
  }, [loadOrganization])

  const hasPendingTopUp = topUpRequests.some((r) => r.status === "pending")

  useEffect(() => {
    if (!hasPendingTopUp) return
    return subscribeUserTopUpEvents(() => loadOrganization(true))
  }, [hasPendingTopUp, loadOrganization])

  useEffect(() => {
    if (typeof window === "undefined") return
    const syncFromUrl = () => {
      const sp = new URLSearchParams(window.location.search)
      const tabParam = sp.get("tab")
      if (tabParam === "dispatch") {
        setActiveTab("dispatch")
      } else if (tabParam === "team") {
        setActiveTab("team")
      } else if (tabParam === "wallet") {
        setRechargeOpen(true)
      }
    }
    syncFromUrl()
    window.addEventListener("popstate", syncFromUrl)
    return () => window.removeEventListener("popstate", syncFromUrl)
  }, [])

  // Handlers
  const handleRegisterWorkshop = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!regName.trim()) return
    setSubmittingReg(true)
    setFeedback(null)
    try {
      const res = await fetchWithAuth("/organizations/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName.trim(),
          nit: regNit.trim() || null,
          city: regCity.trim() || "Medellín",
          address: regAddress.trim() || null,
          dispatch_mode: regDispatchMode,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.detail || "Error al crear la cuenta de taller")
      }
      if (data.access_token && data.refresh_token) {
        saveTokens(data.access_token, data.refresh_token)
      }
      if (user) {
        saveUser({ ...user, role: "company_admin" })
      }
      await refreshUser()
      setFeedback({
        type: "success",
        message: data.message || "Taller registrado con bono de bienvenida de $200.000 COP.",
      })
      await loadOrganization()
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: getErrorMessage(err, "No se pudo registrar el taller"),
      })
    } finally {
      setSubmittingReg(false)
    }
  }

  const handleToggleDispatchMode = async () => {
    if (!org) return
    const nextMode = org.dispatch_mode === "manual" ? "direct" : "manual"
    try {
      const res = await fetchWithAuth("/organizations/me", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dispatch_mode: nextMode }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || "No se pudo cambiar el modo de despacho")
      setOrg({ ...org, dispatch_mode: nextMode })
      setFeedback({
        type: "success",
        message:
          nextMode === "manual"
            ? "Modo activado: El taller asigna los trabajos a cada técnico."
            : "Modo activado: Los técnicos pueden aceptar ofertas directamente.",
      })
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: getErrorMessage(err, "Error al cambiar el modo de despacho"),
      })
    }
  }

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTechName.trim() || !newTechPhone.trim()) return
    setAddingMember(true)
    setFeedback(null)
    setMemberModalError(null)
    try {
      const parsedQuota = newTechQuota.trim() !== "" ? Number(newTechQuota) : null
      const res = await fetchWithAuth("/organizations/me/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: newTechName.trim(),
          phone: newTechPhone.trim(),
          org_role: newTechRole,
          specializations: newTechSpecs,
          credit_quota: parsedQuota,
          validate_courses_immediately: newTechValidateCourses,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || "No se pudo agregar el técnico")
      setAddMemberOpen(false)
      setMemberModalError(null)
      setNewTechName("")
      setNewTechPhone("")
      setNewTechQuota("")
      setFeedback({ type: "success", message: data.message })
      await loadOrganization(true)
    } catch (err: unknown) {
      setMemberModalError(getErrorMessage(err, "No se pudo agregar el técnico"))
    } finally {
      setAddingMember(false)
    }
  }

  const handleValidateCourses = async (member: OrgMember) => {
    try {
      const res = await fetchWithAuth(`/organizations/me/members/${member.id}/validate-courses`, {
        method: "POST",
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || "Error al validar cursos")
      setFeedback({ type: "success", message: data.message })
      await loadOrganization(true)
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: getErrorMessage(err, "Error al validar cursos"),
      })
    }
  }

  const openQuotaModal = (member: OrgMember) => {
    setQuotaModalError(null)
    setQuotaModalMember(member)
    setQuotaUnlimited(member.credit_quota === null)
    setQuotaInput(member.credit_quota !== null ? String(member.credit_quota) : "50000")
    setQuotaResetUsed(false)
  }

  const handleSaveQuota = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!quotaModalMember) return
    setSavingQuota(true)
    setQuotaModalError(null)
    try {
      const creditQuotaVal = quotaUnlimited ? null : Number(quotaInput || 0)
      const res = await fetchWithAuth(`/organizations/me/members/${quotaModalMember.id}/quota`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          credit_quota: creditQuotaVal,
          reset_used: quotaResetUsed,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || "Error actualizando cupo")
      setQuotaModalMember(null)
      setQuotaModalError(null)
      setFeedback({ type: "success", message: data.message })
      await loadOrganization(true)
    } catch (err: unknown) {
      setQuotaModalError(getErrorMessage(err, "Error al actualizar cupo"))
    } finally {
      setSavingQuota(false)
    }
  }

  const confirmRemoveMember = async () => {
    if (!memberToRemove) return
    setRemovingMember(true)
    setRemoveModalError(null)
    try {
      const res = await fetchWithAuth(`/organizations/me/members/${memberToRemove.id}`, {
        method: "DELETE",
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || "No se pudo desvincular al miembro")
      setMemberToRemove(null)
      setRemoveModalError(null)
      setFeedback({ type: "success", message: data.message })
      await loadOrganization(true)
    } catch (err: unknown) {
      setRemoveModalError(getErrorMessage(err, "No se pudo desvincular al miembro"))
    } finally {
      setRemovingMember(false)
    }
  }

  const handleAssignService = async (serviceId: string) => {
    const techUserId = selectedTechByService[serviceId]
    if (!techUserId) {
      setFeedback({
        type: "error",
        message: "Selecciona un técnico del taller para asignarle el servicio.",
      })
      return
    }
    setAssigningServiceId(serviceId)
    setFeedback(null)
    try {
      const res = await fetchWithAuth(`/organizations/me/services/${serviceId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ technician_user_id: techUserId }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.detail || "No se pudo asignar el servicio")
      setFeedback({ type: "success", message: data.message })
      await loadOrganization(true)
    } catch (err: unknown) {
      setFeedback({
        type: "error",
        message: getErrorMessage(err, "No se pudo asignar el servicio"),
      })
    } finally {
      setAssigningServiceId(null)
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen pt-24 pb-16 px-4 bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center">
        <h1 className="sr-only">Consola KROVAL de Taller</h1>
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center justify-center gap-3 font-mono"
        >
          <Loader2
            className="w-8 h-8 motion-safe:animate-spin text-[#0B0B0D] dark:text-[#E2E8F0]"
            aria-hidden="true"
          />
          <p className="text-xs uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
            Cargando consola corporativa de taller...
          </p>
        </div>
      </main>
    )
  }

  // Initial Workshop Registration View
  if (notRegisteredYet || !org) {
    return (
      <main className="min-h-screen pt-24 pb-16 px-4 bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0]">
        <div className="max-w-xl mx-auto">
          <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-5 sm:p-8 space-y-6">
            <Badge
              variant="amber"
              className="max-w-full whitespace-normal text-left leading-tight gap-1.5 tabular-telemetry"
            >
              <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>BONO ÚNICO DE BIENVENIDA: $200.000 COP POR TALLER</span>
            </Badge>

            <div className="space-y-2">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" aria-hidden="true" />
                </div>
                <h1
                  id="register-workshop-title"
                  className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight"
                >
                  Activar Cuenta Taller / Empresa
                </h1>
              </div>
              <p className="text-xs sm:text-sm font-sans text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                Centraliza a tus técnicos bajo una cuenta corporativa KROVAL. Administra la{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">billetera compartida</strong>
                , asigna{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">cupos por técnico</strong>,
                valida formación en{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">KROVAL Academia</strong> y
                define el modo de despacho.
              </p>
            </div>

            {feedback && (
              <div
                role={feedback.type === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`p-3.5 rounded-none border border-[#64748B] border-l-[3px] text-xs font-mono ${
                  feedback.type === "success"
                    ? "border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]"
                    : "border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]"
                }`}
              >
                {feedback.message}
              </div>
            )}

            <form
              aria-labelledby="register-workshop-title"
              onSubmit={handleRegisterWorkshop}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label
                  htmlFor="reg-workshop-name"
                  className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Nombre Comercial del Taller *
                </Label>
                <Input
                  id="reg-workshop-name"
                  name="organization"
                  type="text"
                  autoComplete="organization"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Ej: ElectroAuto & GPS Medellín SAS"
                  className="rounded-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="reg-workshop-nit"
                    className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    NIT / RUT (Opcional)
                  </Label>
                  <Input
                    id="reg-workshop-nit"
                    name="nit"
                    type="text"
                    value={regNit}
                    onChange={(e) => setRegNit(e.target.value)}
                    placeholder="Ej: 901.234.567-8"
                    className="rounded-none font-mono tabular-telemetry"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label
                    htmlFor="reg-workshop-city"
                    className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    Ciudad Principal *
                  </Label>
                  <Input
                    id="reg-workshop-city"
                    name="city"
                    type="text"
                    autoComplete="address-level2"
                    required
                    value={regCity}
                    onChange={(e) => setRegCity(e.target.value)}
                    placeholder="Medellín"
                    className="rounded-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="reg-workshop-address"
                  className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Dirección de Sede Principal
                </Label>
                <Input
                  id="reg-workshop-address"
                  name="address"
                  type="text"
                  autoComplete="street-address"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                  placeholder="Ej: Calle 30 # 65-20"
                  className="rounded-none"
                />
              </div>

              <fieldset className="space-y-2">
                <legend className="text-xs font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Modo de Despacho Inicial (Alternable luego)
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    aria-pressed={regDispatchMode === "manual"}
                    onClick={() => setRegDispatchMode("manual")}
                    className={`p-3.5 rounded-none text-left cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                      regDispatchMode === "manual"
                        ? "border-2 border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]"
                        : "border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E8ECF4] dark:hover:bg-[#232429]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      <span>Asignación por el Taller</span>
                      {regDispatchMode === "manual" && (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 leading-relaxed">
                      Recibes los servicios y asignas cada orden a tu técnico disponible.
                    </p>
                  </button>

                  <button
                    type="button"
                    aria-pressed={regDispatchMode === "direct"}
                    onClick={() => setRegDispatchMode("direct")}
                    className={`p-3.5 rounded-none text-left cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                      regDispatchMode === "direct"
                        ? "border-2 border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]"
                        : "border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#334155] dark:text-[#CBD5E1] hover:bg-[#E8ECF4] dark:hover:bg-[#232429]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      <span>Recepción Directa</span>
                      {regDispatchMode === "direct" && (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1 leading-relaxed">
                      Tus técnicos aceptan servicios directamente usando su cupo asignado.
                    </p>
                  </button>
                </div>
              </fieldset>

              <div className="p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-[11px] text-[#334155] dark:text-[#CBD5E1] font-mono space-y-1">
                <p>• Tu cuenta de dueño es administrativa (no apareces como técnico en ruta).</p>
                <p>• Acreditas $200.000 COP de bienvenida en la billetera compartida del taller.</p>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={submittingReg}
                className="w-full whitespace-normal text-center h-auto min-h-12 py-2.5"
              >
                <span>
                  {submittingReg
                    ? "Creando Taller..."
                    : "Crear Taller y Recibir $200.000 COP de Bienvenida"}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Button>
            </form>
          </div>
        </div>
      </main>
    )
  }

  const techniciansList = org.members.filter((m) => m.org_role === "technician")
  const canManage =
    org.my_membership.org_role === "owner" || org.my_membership.org_role === "manager"

  return (
    <main className="min-h-screen pt-24 pb-16 px-4 md:px-8 bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0]">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Workshop Header & Dispatch Mode Switch */}
        <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default" className="gap-1.5">
                <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>CUENTA TALLER KROVAL</span>
              </Badge>
              {org.nit && (
                <span className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-0.5 rounded-none border border-[#64748B] tabular-telemetry">
                  NIT: {org.nit}
                </span>
              )}
              <span className="inline-flex items-center gap-1 text-xs font-mono text-[#334155] dark:text-[#CBD5E1] bg-[#E8ECF4] dark:bg-[#121317] px-2.5 py-0.5 rounded-none border border-[#64748B]">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{org.city}</span>
              </span>
              <Badge variant="secondary" className="whitespace-normal text-left">
                Rol:{" "}
                {org.my_membership.org_role === "owner"
                  ? "Dueño Administrativo"
                  : org.my_membership.org_role === "manager"
                    ? "Coordinador / Manager"
                    : "Técnico Operativo"}
              </Badge>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight break-words">
              {org.name}
            </h1>
            <p className="text-xs text-[#334155] dark:text-[#CBD5E1] font-mono">
              Gestión centralizada de subcuentas técnicas, cupos de billetera, cursos KROVAL Academia
              y despacho.
            </p>
          </div>

          {canManage && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] p-3.5 rounded-none shrink-0">
              <div className="space-y-0.5 sm:pr-2 min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-[0.12em] font-bold text-[#334155] dark:text-[#CBD5E1]">
                  Modo de Despacho del Taller
                </div>
                <div className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                  <StatusLed
                    tone={org.dispatch_mode === "manual" ? "violet" : "amber"}
                    polarity="light"
                    className="h-3.5 w-[4px] dark:border-[#E2E8F0]"
                  />
                  <span>
                    {org.dispatch_mode === "manual"
                      ? "Asignación por el Taller (Manual)"
                      : "Recepción Directa por Técnicos"}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleToggleDispatchMode}
                  className="flex-1 sm:flex-initial rounded-none font-mono text-xs whitespace-normal text-center h-auto min-h-9 py-1.5"
                >
                  {org.dispatch_mode === "manual" ? (
                    <>
                      <ToggleLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Cambiar a Directo</span>
                    </>
                  ) : (
                    <>
                      <ToggleRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Cambiar a Manual</span>
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => loadOrganization(true)}
                  aria-label="Actualizar panel del taller"
                  title="Actualizar panel"
                  className="rounded-none shrink-0"
                >
                  <RefreshCw
                    className={`w-4 h-4 ${refreshing ? "motion-safe:animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Feedback Banner */}
        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            aria-live="polite"
            className={`p-3.5 sm:p-4 rounded-none border border-[#64748B] border-l-[3px] bg-[#FFFFFF] dark:bg-[#16181D] text-xs font-mono flex items-center justify-between gap-3 ${
              feedback.type === "success"
                ? "border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                : "border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]"
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {feedback.type === "success" ? (
                <CheckCircle2
                  className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <AlertCircle
                  className="w-4 h-4 text-[#D91E36] shrink-0"
                  aria-hidden="true"
                />
              )}
              <span className="text-[#0B0B0D] dark:text-[#E2E8F0] break-words">
                {feedback.message}
              </span>
            </div>
            <Button
              type="button"
              variant="outline"
              size="icon-sm"
              onClick={() => setFeedback(null)}
              aria-label="Cerrar aviso"
              className="rounded-none shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        {/* Shared Wallet + KPIs Grid */}
        <section
          aria-label="Resumen financiero y operativo del taller"
          className="grid grid-cols-1 lg:grid-cols-12 gap-5"
        >
          {/* Shared Organization Wallet Card */}
          <div className="lg:col-span-7 rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1]">
                  <Wallet className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <h2>Billetera Compartida del Taller</h2>
                </div>
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="text-3xl sm:text-4xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] font-mono tabular-telemetry">
                    {formatCOP(org.wallet.balance)}
                  </span>
                  <span className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                    COP disponibles
                  </span>
                </div>
                <Badge
                  variant="amber"
                  className="max-w-full whitespace-normal text-left leading-tight gap-1.5 tabular-telemetry"
                >
                  <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    Bono único por taller acreditado: {formatCOP(org.wallet.welcome_bonus_amount)}
                  </span>
                </Badge>
              </div>

              {canManage && (
                <Button
                  type="button"
                  onClick={() => setRechargeOpen(true)}
                  className="w-full sm:w-auto whitespace-normal text-center h-auto min-h-10 py-2 shrink-0"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Recargar Billetera Taller</span>
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#64748B] border border-[#64748B] text-xs font-mono">
              <div className="bg-[#E8ECF4] dark:bg-[#121317] p-2.5 min-w-0">
                <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] block">
                  TOTAL ACREDITADO
                </span>
                <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] block truncate tabular-telemetry">
                  {formatCOP(org.wallet.total_recharged)}
                </span>
              </div>
              <div className="bg-[#E8ECF4] dark:bg-[#121317] p-2.5 min-w-0">
                <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] block">
                  CONSUMIDO EQUIPO
                </span>
                <span className="font-bold text-[#0B0B0D] dark:text-[#E9A100] block truncate tabular-telemetry">
                  {formatCOP(org.wallet.total_consumed)}
                </span>
              </div>
              <div className="bg-[#E8ECF4] dark:bg-[#121317] p-2.5 min-w-0">
                <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] block">
                  CUPOS ASIGNADOS
                </span>
                <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] block truncate tabular-telemetry">
                  {formatCOP(org.wallet.total_quota_assigned)}
                </span>
              </div>
              <div className="bg-[#E8ECF4] dark:bg-[#121317] p-2.5 min-w-0">
                <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] block">
                  COBERTURA SERVICIOS
                </span>
                <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] block truncate tabular-telemetry">
                  {formatCOP(org.wallet.balance * 10)}
                </span>
              </div>
            </div>

            {topUpRequests.length > 0 && (
              <div className="pt-3 border-t border-[#64748B] space-y-2">
                <h3 className="text-[10px] font-mono font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1]">
                  ÚLTIMAS SOLICITUDES BRE-B
                </h3>
                <div className="space-y-1.5">
                  {topUpRequests.map((req) => {
                    const isPending = req.status === "pending"
                    const isApproved = req.status === "approved"
                    const badgeVariant = isPending
                      ? "amber"
                      : isApproved
                        ? "default"
                        : "destructive"
                    const label = isPending ? "En revisión" : isApproved ? "Aprobada" : "Rechazada"
                    const iso = /([zZ]|[+-]\d{2}:?\d{2})$/.test(req.created_at)
                      ? req.created_at
                      : `${req.created_at}Z`
                    return (
                      <div
                        key={req.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[11px] font-mono"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate tabular-telemetry">
                            {formatCOP(req.amount)} COP
                            {req.reference_hint ? ` · Ref ${req.reference_hint}` : ""}
                          </p>
                          <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] truncate tabular-telemetry">
                            {req.reject_reason || new Date(iso).toLocaleString("es-CO")}
                          </p>
                        </div>
                        <Badge variant={badgeVariant} className="shrink-0">
                          {label}
                        </Badge>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Workshop Team KPIs */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3.5 font-mono">
            <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-4 flex flex-col justify-between min-w-0">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#334155] dark:text-[#CBD5E1]">
                <span className="truncate">TÉCNICOS</span>
                <Users className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              </div>
              <div className="mt-2">
                <div className="text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  {org.metrics.total_technicians}
                </div>
                <div className="text-[11px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                  {org.metrics.available_technicians} disponibles ahora
                </div>
              </div>
            </div>

            <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-4 flex flex-col justify-between min-w-0">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#334155] dark:text-[#CBD5E1]">
                <span className="truncate">CURSOS</span>
                <GraduationCap
                  className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-2">
                <div className="text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  {org.metrics.validated_technicians} / {org.metrics.total_technicians}
                </div>
                <div className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                  Habilitados para operar
                </div>
              </div>
            </div>

            <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] bg-[#FFFFFF] dark:bg-[#16181D] p-4 flex flex-col justify-between min-w-0">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#334155] dark:text-[#CBD5E1]">
                <span className="truncate">EN EJECUCIÓN</span>
                <Wrench
                  className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-2">
                <div className="text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  {org.metrics.active_services}
                </div>
                <div className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                  Trabajos activos
                </div>
              </div>
            </div>

            <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-4 flex flex-col justify-between min-w-0">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-[0.06em] text-[#334155] dark:text-[#CBD5E1]">
                <span className="truncate">COMPLETADOS</span>
                <ShieldCheck
                  className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0"
                  aria-hidden="true"
                />
              </div>
              <div className="mt-2">
                <div className="text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  {org.metrics.completed_services}
                </div>
                <div className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                  Servicios finalizados
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Navigation Tabs (Single Row Horizontal Scroll, Outside Action CTA) */}
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as "team" | "dispatch")}
          className="space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#64748B] pb-3">
            <TabsList
              aria-label="Secciones de gestión del taller"
              className="w-full sm:w-fit max-w-full overflow-x-auto justify-start flex-nowrap rounded-none p-1"
            >
              <TabsTrigger
                value="team"
                className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
              >
                <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Técnicos y Cupos ({techniciansList.length})</span>
              </TabsTrigger>

              <TabsTrigger
                value="dispatch"
                className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
              >
                <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Despacho ({availableServices.length})</span>
              </TabsTrigger>
            </TabsList>

            {canManage && (
              <Button
                type="button"
                onClick={() => setAddMemberOpen(true)}
                className="w-full sm:w-auto whitespace-normal text-center h-auto min-h-10 py-2"
              >
                <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Agregar Técnico al Taller</span>
              </Button>
            )}
          </div>

          {/* TAB 1: SUBCUENTAS DE TÉCNICOS, CUPOS Y VALIDACIÓN DE CURSOS */}
          <TabsContent value="team" className="space-y-4">
            <h2 className="sr-only">Subcuentas de Técnicos, Cupos y Validación de Cursos</h2>
            {techniciansList.length === 0 ? (
              <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-8 sm:p-10 text-center space-y-3">
                <Users
                  className="w-10 h-10 text-[#0B0B0D] dark:text-[#E2E8F0] mx-auto"
                  aria-hidden="true"
                />
                <h3 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Aún no has vinculado técnicos a tu taller
                </h3>
                <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] max-w-md mx-auto leading-relaxed">
                  Agrega a tus técnicos por su número celular, asígnales un cupo específico de la
                  billetera del taller y valida sus cursos para habilitar operación inmediata.
                </p>
                {canManage && (
                  <Button
                    type="button"
                    onClick={() => setAddMemberOpen(true)}
                    className="w-full sm:w-auto whitespace-normal text-center h-auto min-h-10 py-2"
                  >
                    <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Agregar Primer Técnico</span>
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {techniciansList.map((tech) => {
                  const hasQuota = tech.credit_quota !== null && tech.credit_quota !== undefined
                  const rawPct =
                    hasQuota && tech.credit_quota! > 0
                      ? Math.round((tech.quota_used / tech.credit_quota!) * 100)
                      : 0
                  const quotaPct = Math.min(100, Math.max(0, rawPct))
                  const barToneClass =
                    quotaPct >= 90
                      ? "bg-[#D91E36]"
                      : quotaPct >= 70
                        ? "bg-[#E9A100] border-y border-r-2 border-[#0B0B0D] dark:border-transparent"
                        : "bg-[#5A29E4] dark:border-y dark:border-r-2 dark:border-[#E2E8F0]"

                  return (
                    <div
                      key={tech.id}
                      className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-5 space-y-4 flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] break-words">
                                {tech.full_name}
                              </h3>
                              <Badge
                                variant={tech.is_available ? "default" : "secondary"}
                                className="shrink-0"
                              >
                                {tech.is_available ? "Disponible" : "Ocupado / Offline"}
                              </Badge>
                            </div>
                            <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
                              {tech.phone}
                            </p>
                          </div>

                          {/* Course Validation Status Badge */}
                          <div className="shrink-0">
                            {tech.courses_validated ? (
                              <Badge variant="default" className="gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Cursos Validados</span>
                              </Badge>
                            ) : (
                              <Badge variant="amber" className="gap-1">
                                <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Falta Validar Cursos</span>
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Quota Bar */}
                        <div className="p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] space-y-2 font-mono text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <span className="text-[#334155] dark:text-[#CBD5E1]">
                              CUPO ASIGNADO:
                            </span>
                            <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                              {hasQuota
                                ? formatCOP(tech.credit_quota!)
                                : "Sin tope individual (Saldo taller)"}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                            <span className="text-[#334155] dark:text-[#CBD5E1]">
                              Consumido por técnico:
                            </span>
                            <span className="text-[#0B0B0D] dark:text-[#E9A100] font-bold tabular-telemetry">
                              {formatCOP(tech.quota_used)}
                            </span>
                          </div>
                          {hasQuota && (
                            <>
                              <div
                                role="progressbar"
                                aria-valuenow={quotaPct}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`Uso del cupo de ${tech.full_name}: ${quotaPct}%`}
                                className="w-full h-2.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] overflow-hidden"
                              >
                                <div
                                  className={`h-full w-full transition-transform motion-reduce:transition-none ${
                                    quotaPct > 0
                                      ? `${barToneClass} forced-colors:border-r-2 forced-colors:border-[Highlight] dark:forced-colors:border-[Highlight]`
                                      : "bg-transparent"
                                  }`}
                                  style={{ transform: `translateX(-${100 - quotaPct}%)` }}
                                />
                              </div>
                              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[10px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                                <span>Uso del cupo: {quotaPct}%</span>
                                <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                  Restante: {formatCOP(tech.quota_remaining || 0)}
                                </span>
                              </div>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Action Buttons for Owner/Manager */}
                      {canManage && (
                        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#64748B]">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => openQuotaModal(tech)}
                            className="rounded-none font-mono text-xs whitespace-normal text-center h-auto min-h-9 py-1.5"
                          >
                            <Sliders className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Asignar Cupo</span>
                          </Button>

                          {!tech.courses_validated && (
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => handleValidateCourses(tech)}
                              className="rounded-none font-mono text-xs whitespace-normal text-center h-auto min-h-9 py-1.5"
                            >
                              <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Validar Cursos</span>
                            </Button>
                          )}

                          <Button
                            type="button"
                            variant="outline"
                            size="icon-sm"
                            onClick={() => setMemberToRemove(tech)}
                            aria-label={`Desvincular a ${tech.full_name} del taller`}
                            title="Desvincular técnico del taller"
                            className="ml-auto rounded-none border-[#64748B] hover:border-[#D91E36] text-[#D91E36] hover:bg-[#E8ECF4] dark:hover:bg-[#232429]"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: CONSOLA DE DESPACHO Y ASIGNACIÓN DE SERVICIOS */}
          <TabsContent value="dispatch" className="space-y-6">
            <div className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Servicios Disponibles para Asignar al Equipo
                </h2>
                <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                  Selecciona qué técnico del taller atenderá cada servicio. La comisión (10%) se
                  descuenta de la billetera del taller y del cupo asignado.
                </p>
              </div>

              {availableServices.length === 0 ? (
                <div className="p-8 text-center text-xs font-mono text-[#334155] dark:text-[#CBD5E1] border border-dashed border-[#64748B] rounded-none bg-[#E8ECF4] dark:bg-[#121317]">
                  No hay solicitudes pendientes sin asignar en este momento.
                </div>
              ) : (
                <div className="space-y-3">
                  {availableServices.map((svc) => {
                    const estPrice = svc.estimated_price || 0
                    const estCommission = Math.round(estPrice * 0.1)
                    const selectId = `assign-tech-${svc.id}`
                    return (
                      <div
                        key={svc.id}
                        className="p-4 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="default" className="shrink-0">
                              {svc.service_type}
                            </Badge>
                            <h3 className="font-display text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] break-words">
                              {svc.title}
                            </h3>
                          </div>
                          <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                            {svc.service_address}
                          </p>
                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono pt-1 tabular-telemetry">
                            <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-bold">
                              Tarifa estimada: {formatCOP(estPrice)}
                            </span>
                            <span className="text-[#334155] dark:text-[#E9A100]">
                              Comisión (10%): {formatCOP(estCommission)}
                            </span>
                            {svc.vehicle_model && (
                              <span className="text-[#334155] dark:text-[#CBD5E1]">
                                Vehículo: {svc.vehicle_model} ({svc.vehicle_plate || "S/P"})
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                          <Label htmlFor={selectId} className="sr-only">
                            Seleccionar técnico para {svc.title}
                          </Label>
                          <select
                            id={selectId}
                            name={selectId}
                            value={selectedTechByService[svc.id] || ""}
                            onChange={(e) =>
                              setSelectedTechByService((prev) => ({
                                ...prev,
                                [svc.id]: e.target.value,
                              }))
                            }
                            className="h-10 w-full sm:w-auto sm:max-w-xs rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] px-3 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                          >
                            <option value="">Seleccionar técnico del taller...</option>
                            {techniciansList.map((t) => (
                              <option key={t.user_id} value={t.user_id}>
                                {t.full_name}{" "}
                                {t.courses_validated ? "(Validado)" : "(Validar cursos primero)"} —
                                Cupo:{" "}
                                {t.credit_quota !== null
                                  ? formatCOP(t.quota_remaining || 0)
                                  : "Ilimitado"}
                              </option>
                            ))}
                          </select>

                          <Button
                            type="button"
                            disabled={assigningServiceId === svc.id}
                            onClick={() => handleAssignService(svc.id)}
                            className="w-full sm:w-auto whitespace-normal text-center h-auto min-h-10 py-2"
                          >
                            {assigningServiceId === svc.id ? "Asignando..." : "Asignar Trabajo"}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Active & Historical Team Services */}
            <div className="rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-5 space-y-4">
              <h2 className="font-display text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Servicios Asignados a Técnicos del Taller ({teamServices.length})
              </h2>
              {teamServices.length === 0 ? (
                <div className="p-6 text-center text-xs font-mono text-[#334155] dark:text-[#CBD5E1] border border-dashed border-[#64748B] rounded-none bg-[#E8ECF4] dark:bg-[#121317]">
                  Aún no hay servicios asignados a los técnicos de tu taller.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {teamServices.map((ts) => (
                    <div
                      key={ts.id}
                      className="p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs font-mono"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {ts.title}
                        </span>
                        <span className="text-[#334155] dark:text-[#CBD5E1] ml-2 break-words">
                          ({ts.service_address})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="text-[#334155] dark:text-[#CBD5E1]">
                          Técnico: {ts.technician_name}
                        </span>
                        <Badge variant="secondary">{ts.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* MODAL: AGREGAR TÉCNICO SUBCUENTA */}
      <Dialog
        open={addMemberOpen}
        onOpenChange={(open) => {
          setAddMemberOpen(open)
          if (!open) setMemberModalError(null)
        }}
      >
        <DialogContent className="max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden sm:max-w-md rounded-none">
          <DialogHeader className="shrink-0 p-5 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left">
            <div className="flex items-center gap-2">
              <UserPlus
                className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0"
                aria-hidden="true"
              />
              <DialogTitle className="font-display text-lg font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Agregar Técnico al Taller
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
              Vincula un técnico por su celular OTP, define su cupo en COP y asigna especialidades.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddMember} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4 text-xs">
              {memberModalError && (
                <div
                  role="alert"
                  className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] flex items-start gap-2 text-left"
                >
                  <AlertCircle className="w-4 h-4 text-[#D91E36] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{memberModalError}</span>
                </div>
              )}
              <div className="space-y-1.5">
                <Label
                  htmlFor="new-tech-name"
                  className="font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Nombre Completo *
                </Label>
                <Input
                  id="new-tech-name"
                  name="new_tech_name"
                  type="text"
                  autoComplete="name"
                  required
                  value={newTechName}
                  onChange={(e) => setNewTechName(e.target.value)}
                  placeholder="Ej: Andrés Gómez"
                  className="rounded-none"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="new-tech-phone"
                  className="font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Teléfono Celular (Login OTP) *
                </Label>
                <Input
                  id="new-tech-phone"
                  name="new_tech_phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  value={newTechPhone}
                  onChange={(e) => setNewTechPhone(e.target.value)}
                  placeholder="Ej: 3101234567"
                  className="rounded-none font-mono tabular-telemetry"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="new-tech-role"
                    className="font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    Rol en el Taller
                  </Label>
                  <select
                    id="new-tech-role"
                    name="new_tech_role"
                    value={newTechRole}
                    onChange={(e) => setNewTechRole(e.target.value as "technician" | "manager")}
                    className="h-10 w-full rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#121317] px-3 py-2 text-base md:text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    <option value="technician">Técnico Operativo</option>
                    <option value="manager">Coordinador / Manager</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="new-tech-quota"
                    className="font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    Cupo Créditos (COP)
                  </Label>
                  <Input
                    id="new-tech-quota"
                    name="new_tech_quota"
                    type="text"
                    inputMode="numeric"
                    value={newTechQuota}
                    onChange={(e) => setNewTechQuota(e.target.value.replace(/[^0-9]/g, ""))}
                    placeholder="Vacío = sin tope"
                    className="rounded-none font-mono tabular-telemetry"
                  />
                </div>
              </div>

              <fieldset className="space-y-2">
                <legend className="font-mono uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Especialidades
                </legend>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {SPECIALIZATION_OPTIONS.map((sp) => {
                    const selected = newTechSpecs.includes(sp.value)
                    return (
                      <button
                        key={sp.value}
                        type="button"
                        aria-pressed={selected}
                        onClick={() =>
                          setNewTechSpecs((prev) =>
                            selected ? prev.filter((x) => x !== sp.value) : [...prev, sp.value]
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-none font-mono text-[11px] cursor-pointer transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                          selected
                            ? "border-2 border-[#0B0B0D] dark:border-[#E2E8F0] bg-[#5A29E4] text-[#FFFFFF] font-bold"
                            : "border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#334155] dark:text-[#CBD5E1]"
                        }`}
                      >
                        {sp.label}
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              <div className="flex items-start gap-2.5 p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]">
                <Checkbox
                  id="new-tech-validate-courses"
                  checked={newTechValidateCourses}
                  onCheckedChange={(checked) => setNewTechValidateCourses(checked === true)}
                  className="mt-0.5"
                />
                <Label
                  htmlFor="new-tech-validate-courses"
                  className="font-mono text-[11px] text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed cursor-pointer"
                >
                  Dar por cursados y validados los módulos obligatorios de KROVAL Academia para este
                  técnico
                </Label>
              </div>
            </div>

            <div className="shrink-0 p-5 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col-reverse sm:flex-row gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setAddMemberOpen(false)
                  setMemberModalError(null)
                }}
                disabled={addingMember}
                className="w-full sm:flex-1 rounded-none min-h-10"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={addingMember}
                className="w-full sm:flex-1 whitespace-normal text-center h-auto min-h-10 py-2 font-bold"
              >
                {addingMember ? "Agregando..." : "Guardar Técnico en el Taller"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* MODAL: ASIGNAR / EDITAR CUPO DE CRÉDITOS */}
      <Dialog
        open={Boolean(quotaModalMember)}
        onOpenChange={(open) => {
          if (!open) {
            setQuotaModalMember(null)
            setQuotaModalError(null)
          }
        }}
      >
        <DialogContent className="max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden sm:max-w-md rounded-none">
          <DialogHeader className="shrink-0 p-5 pr-14 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-left">
            <DialogTitle className="font-display text-base font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
              Cupo de Billetera — {quotaModalMember?.full_name}
            </DialogTitle>
            <DialogDescription className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
              Configura el tope máximo asignado en COP o habilita uso libre sobre el saldo del
              taller.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveQuota} className="flex flex-col flex-1 min-h-0">
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4 text-xs font-mono">
              {quotaModalError && (
                <div
                  role="alert"
                  className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] flex items-start gap-2 text-left"
                >
                  <AlertCircle className="w-4 h-4 text-[#D91E36] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{quotaModalError}</span>
                </div>
              )}

              <div className="flex items-start gap-2.5 p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                <Checkbox
                  id="quota-unlimited-toggle"
                  checked={quotaUnlimited}
                  onCheckedChange={(checked) => setQuotaUnlimited(checked === true)}
                  className="mt-0.5"
                />
                <Label
                  htmlFor="quota-unlimited-toggle"
                  className="text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed cursor-pointer"
                >
                  Sin tope individual (usa hasta el saldo disponible del taller)
                </Label>
              </div>

              {!quotaUnlimited && (
                <div className="space-y-1.5">
                  <Label
                    htmlFor="quota-amount-cop"
                    className="uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    Cupo Máximo Asignado (COP)
                  </Label>
                  <Input
                    id="quota-amount-cop"
                    name="quota_amount_cop"
                    type="text"
                    inputMode="numeric"
                    value={quotaInput}
                    onChange={(e) => setQuotaInput(e.target.value.replace(/[^0-9]/g, ""))}
                    placeholder="50000"
                    className="rounded-none font-mono font-bold text-base md:text-sm tabular-telemetry"
                  />
                </div>
              )}

              <div className="flex items-start gap-2.5 p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]">
                <Checkbox
                  id="quota-reset-used"
                  checked={quotaResetUsed}
                  onCheckedChange={(checked) => setQuotaResetUsed(checked === true)}
                  className="mt-0.5"
                />
                <Label
                  htmlFor="quota-reset-used"
                  className="text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] leading-relaxed cursor-pointer tabular-telemetry"
                >
                  Reiniciar cupo consumido a $0 COP ({formatCOP(quotaModalMember?.quota_used ?? 0)}{" "}
                  usados)
                </Label>
              </div>
            </div>

            <div className="shrink-0 p-5 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col-reverse sm:flex-row gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setQuotaModalMember(null)
                  setQuotaModalError(null)
                }}
                disabled={savingQuota}
                className="w-full sm:flex-1 rounded-none min-h-10"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={savingQuota}
                className="w-full sm:flex-1 whitespace-normal text-center h-auto min-h-10 py-2 font-bold"
              >
                {savingQuota ? "Guardando..." : "Actualizar Cupo del Técnico"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* ALERT DIALOG: CONFIRMAR DESVINCULACIÓN DE TÉCNICO */}
      <AlertDialog
        open={Boolean(memberToRemove)}
        onOpenChange={(open) => {
          if (!open && !removingMember) {
            setMemberToRemove(null)
            setRemoveModalError(null)
          }
        }}
      >
        <AlertDialogContent className="rounded-none max-h-[90vh] overflow-y-auto overscroll-contain">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
              Desvincular técnico del taller
            </AlertDialogTitle>
            <AlertDialogDescription className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
              ¿Confirmas desvincular a{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                {memberToRemove?.full_name}
              </strong>{" "}
              de la organización? Dejará de usar el saldo compartido y las asignaciones del taller.
            </AlertDialogDescription>
          </AlertDialogHeader>

          {removeModalError && (
            <div
              role="alert"
              className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] flex items-start gap-2 text-left"
            >
              <AlertCircle className="w-4 h-4 text-[#D91E36] shrink-0 mt-0.5" aria-hidden="true" />
              <span>{removeModalError}</span>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel
              disabled={removingMember}
              className="rounded-none"
            >
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={(e) => {
                e.preventDefault()
                void confirmRemoveMember()
              }}
              disabled={removingMember}
              className="rounded-none whitespace-normal text-center h-auto min-h-10 py-2"
            >
              {removingMember ? "Desvinculando..." : "Desvincular Técnico"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* MODAL: RECARGAR BILLETERA DEL TALLER VÍA BRE-B */}
      <BreBTopUpModal
        open={rechargeOpen}
        onClose={() => setRechargeOpen(false)}
        onSubmitted={() => loadOrganization(true)}
        title="Recargar Billetera del Taller"
        subtitle="Transfiere por Bre-B y adjunta el comprobante para acreditar al taller"
        presetAmounts={[50000, 100000, 200000, 500000]}
      />
    </main>
  )
}
