"use client"

import { useEffect, useState, useCallback } from "react"
import {
  Ban,
  CheckCircle,
  UserCog,
  Search,
  Users,
  ShieldCheck,
  AlertTriangle,
  ChevronRight,
  Clock,
  ExternalLink,
  Building2,
} from "lucide-react"
import { toast } from "react-hot-toast"
import api from "@/lib/api"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

interface AdminUser {
  id: string
  email: string
  full_name: string | null
  phone: string | null
  role: string
  is_active: boolean
  created_at: string
  avatar_url: string | null
  is_verified?: boolean
  rank?: string
  total_services?: number
  average_rating?: number
  organization_id?: string | null
  organization_name?: string | null
  org_role?: string | null
}

const ROLE_CONFIG: Record<string, { label: string }> = {
  client: { label: "Cliente" },
  technician: { label: "Especialista Certificado" },
  company_admin: { label: "Organización / Taller" },
  reaction_team: { label: "Escuadrón Reacción" },
  admin: { label: "Super Admin" },
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [total, setTotal] = useState(0)
  const [roleFilter, setRoleFilter] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [changingRole, setChangingRole] = useState<string | null>(null)
  const [globalRoleCounts, setGlobalRoleCounts] = useState<{
    clients: number
    technicians: number
    reaction_team: number
    pending_verifications: number
  } | null>(null)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search)
      const q = urlParams.get("search")
      if (q) setSearchQuery(q)
    }
  }, [])

  const fetchGlobalCounts = useCallback(async () => {
    try {
      const res = await api.get("/admin/stats")
      if (res.data?.users) {
        setGlobalRoleCounts({
          clients: res.data.users.clients ?? 0,
          technicians: res.data.users.technicians ?? 0,
          reaction_team: res.data.users.reaction_team ?? 0,
          pending_verifications:
            res.data.users.pending_verifications ??
            res.data.users.unverified_technicians ??
            0,
        })
      }
    } catch {
      // Silent fallback to local calculation
    }
  }, [])

  const fetchUsers = useCallback(async (activeSearch: string, activeRole: string) => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (activeRole) params.append("role", activeRole)
      if (activeSearch.trim().length >= 1) params.append("search", activeSearch.trim())
      const response = await api.get(`/admin/users?${params.toString()}`)
      const items = response.data?.items || []
      setUsers(items)
      setTotal(response.data?.total ?? items.length)
    } catch (error) {
      console.error("Error fetching users:", error)
      toast.error("Error al consultar el directorio de usuarios")
      setUsers([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchGlobalCounts()
  }, [fetchGlobalCounts])

  useEffect(() => {
    const t = setTimeout(() => {
      fetchUsers(searchQuery, roleFilter)
    }, 250)
    return () => clearTimeout(t)
  }, [searchQuery, roleFilter, fetchUsers])

  const handleVerify = async (userId: string, currentStatus: boolean | undefined) => {
    try {
      const res = await api.put(`/admin/users/${userId}/verify?is_verified=${!currentStatus}`)
      const msg =
        res?.data?.message ||
        (currentStatus
          ? "Validación revocada: el técnico deberá realizar los cursos obligatorios"
          : "Técnico validado: cursos obligatorios dados por cursados")
      toast.success(msg)
      fetchUsers(searchQuery, roleFilter)
      fetchGlobalCounts()
    } catch (error) {
      console.error(error)
      toast.error("No se pudo actualizar el estado de validación y cursos")
    }
  }

  const handleStatusChange = async (userId: string, currentActive: boolean) => {
    try {
      await api.put(`/admin/users/${userId}/status?is_active=${!currentActive}`)
      toast.success(currentActive ? "Usuario suspendido" : "Usuario activado")
      fetchUsers(searchQuery, roleFilter)
    } catch (error) {
      console.error(error)
      toast.error("No se pudo cambiar el estado del usuario")
    }
  }

  const handleRoleChange = async (userId: string, newRole: string) => {
    try {
      setChangingRole(userId)
      const res = await api.put(`/admin/users/${userId}/role`, { role: newRole })
      const orgInfo = res?.data?.organization_name ? ` (${res.data.organization_name})` : ""
      toast.success(`Rol cambiado a ${ROLE_CONFIG[newRole]?.label || newRole}${orgInfo}`)
      fetchUsers(searchQuery, roleFilter)
      fetchGlobalCounts()
    } catch (error) {
      console.error(error)
      toast.error("No se pudo actualizar el rol del usuario")
    } finally {
      setChangingRole(null)
    }
  }

  const filteredUsers = users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    return (
      u.full_name?.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.phone?.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q)
    )
  })

  const techCount = globalRoleCounts?.technicians ?? users.filter((u) => u.role === "technician").length
  const clientCount = globalRoleCounts?.clients ?? users.filter((u) => u.role === "client").length
  const reactionCount = globalRoleCounts?.reaction_team ?? users.filter((u) => u.role === "reaction_team").length
  const pendingVerificationCount =
    globalRoleCounts?.pending_verifications ??
    users.filter((u) => u.role === "technician" && !u.is_verified).length

  return (
    <div className="space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-[#64748B]">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight flex items-center gap-2">
            <UserCog className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            Gestión Central de Usuarios
          </h1>
          <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
            Directorio de clientes, especialistas certificados KROVAL, equipo de reacción y permisos.
          </p>
        </div>
        <Button
          asChild
          variant="outline"
          size="sm"
          className="w-full sm:w-auto rounded-[2px] font-mono text-xs font-bold gap-2 whitespace-normal text-center h-auto min-h-10 py-2"
        >
          <Link href="/admin/verificaciones">
            <ShieldCheck className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            <span className="tabular-telemetry">Mesa de Verificación ({pendingVerificationCount})</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {/* Top 4 KPI Filter Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <button
          type="button"
          aria-pressed={roleFilter === "client"}
          onClick={() => setRoleFilter(roleFilter === "client" ? "" : "client")}
          className={`text-left bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border rounded-[2px] p-4 sm:p-5 transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
            roleFilter === "client"
              ? "border-[#64748B] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
              : "border-[#64748B]"
          }`}
        >
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <Users className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            CLIENTES ACTIVOS
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {clientCount.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Registrados en plataforma
          </p>
        </button>

        <button
          type="button"
          aria-pressed={roleFilter === "technician"}
          onClick={() => setRoleFilter(roleFilter === "technician" ? "" : "technician")}
          className={`text-left bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border rounded-[2px] p-4 sm:p-5 transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
            roleFilter === "technician"
              ? "border-[#64748B] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
              : "border-[#64748B]"
          }`}
        >
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            ESPECIALISTAS KROVAL
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {techCount.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Técnicos Certificados KROVAL
          </p>
        </button>

        <button
          type="button"
          aria-pressed={roleFilter === "reaction_team"}
          onClick={() => setRoleFilter(roleFilter === "reaction_team" ? "" : "reaction_team")}
          className={`text-left bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border rounded-[2px] p-4 sm:p-5 transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
            roleFilter === "reaction_team"
              ? "border-[#64748B] dark:border-[#E2E8F0] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]"
              : "border-[#64748B]"
          }`}
        >
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <AlertTriangle className="w-3.5 h-3.5 text-[#D91E36] shrink-0" aria-hidden="true" />
            REACCIÓN 24/7
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {reactionCount.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Patrullas motorizadas
          </p>
        </button>

        <Link
          href="/admin/verificaciones"
          className="bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-[2px] p-4 sm:p-5 transition-colors motion-reduce:transition-none block focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <Clock className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
            PENDIENTES VALIDAR
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {pendingVerificationCount.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Documentos en cola de revisión
          </p>
        </Link>
      </div>

      {/* Main Directory Card */}
      <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] overflow-hidden">
        <div className="p-4 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          {/* Single-row scrollable Role Filter Tabs */}
          <div
            role="group"
            aria-label="Filtrar usuarios por rol"
            className="flex items-center gap-1.5 overflow-x-auto flex-nowrap pb-1"
          >
            <button
              type="button"
              aria-pressed={roleFilter === ""}
              onClick={() => setRoleFilter("")}
              className={`px-3 py-1.5 rounded-[2px] border text-xs font-mono font-bold whitespace-nowrap shrink-0 transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                roleFilter === ""
                  ? "bg-[#5A29E4] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0]"
                  : "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B] hover:bg-[#D8DEE9] dark:hover:bg-[#232429]"
              }`}
            >
              Todos ({total})
            </button>
            {Object.entries(ROLE_CONFIG).map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                aria-pressed={roleFilter === key}
                onClick={() => setRoleFilter(key)}
                className={`px-3 py-1.5 rounded-[2px] border text-xs font-mono font-bold whitespace-nowrap shrink-0 transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                  roleFilter === key
                    ? "bg-[#5A29E4] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0]"
                    : "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B] hover:bg-[#D8DEE9] dark:hover:bg-[#232429]"
                }`}
              >
                {cfg.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <search className="relative w-full lg:w-72 shrink-0">
            <label htmlFor="admin-users-search" className="sr-only">
              Buscar usuarios por nombre, correo o teléfono
            </label>
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#334155] dark:text-[#CBD5E1] pointer-events-none"
              aria-hidden="true"
            />
            <Input
              id="admin-users-search"
              type="search"
              placeholder="Buscar por nombre, email o teléfono..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-base md:text-sm font-mono rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
            />
          </search>
        </div>

        {/* Semantic Scrollable Table */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="admin-users-table-caption"
          className="overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <table className="w-full text-xs font-mono text-left">
            <caption id="admin-users-table-caption" className="sr-only">
              Directorio de usuarios registrados en KROVAL
            </caption>
            <thead>
              <tr className="border-b border-[#64748B] uppercase tracking-wider text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317]">
                <th scope="col" className="px-5 py-3 font-bold">
                  Usuario y Contacto
                </th>
                <th scope="col" className="px-5 py-3 font-bold">
                  Rol en Plataforma
                </th>
                <th scope="col" className="px-5 py-3 font-bold">
                  Estado
                </th>
                <th scope="col" className="px-5 py-3 font-bold">
                  Certificación y Rating
                </th>
                <th scope="col" className="px-5 py-3 text-right font-bold">
                  Acciones Administrativas
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#64748B]">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    role="status"
                    aria-live="polite"
                    className="p-8 text-center text-[#334155] dark:text-[#CBD5E1] font-mono"
                  >
                    Cargando directorio de usuarios...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-[#334155] dark:text-[#CBD5E1] font-mono">
                    No se encontraron usuarios coincidentes.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => {
                  const initials = user.full_name
                    ? user.full_name
                        .split(" ")
                        .filter(Boolean)
                        .map((n) => n[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()
                    : user.email.slice(0, 2).toUpperCase()
                  const userLabel = user.full_name || user.email

                  return (
                    <tr
                      key={user.id}
                      className="hover:bg-[#E8ECF4] dark:hover:bg-[#121317] transition-colors motion-reduce:transition-none"
                    >
                      <th scope="row" className="px-5 py-3.5 font-normal text-left">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-[2px] bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] shrink-0 flex items-center justify-center font-bold text-xs text-[#FFFFFF]">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              {user.full_name || "Sin Nombre"}
                            </p>
                            <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">{user.email}</p>
                            {user.phone && (
                              <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                                {user.phone}
                              </p>
                            )}
                          </div>
                        </div>
                      </th>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <select
                          value={user.role}
                          onChange={(e) => handleRoleChange(user.id, e.target.value)}
                          disabled={changingRole === user.id || user.role === "admin"}
                          aria-label={`Cambiar rol de ${userLabel}`}
                          className="text-base md:text-xs font-mono font-bold px-2.5 py-1.5 rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {Object.entries(ROLE_CONFIG).map(([key, cfg]) => (
                            <option
                              key={key}
                              value={key}
                              className="bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0]"
                            >
                              {cfg.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <Badge variant={user.is_active ? "default" : "destructive"}>
                          {user.is_active ? "Activo" : "Suspendido"}
                        </Badge>
                      </td>

                      <td className="px-5 py-3.5 whitespace-nowrap">
                        {user.role === "technician" ? (
                          <div>
                            {user.is_verified ? (
                              <Badge variant="default">
                                <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                                Certificado KROVAL
                              </Badge>
                            ) : (
                              <Link
                                href="/admin/verificaciones"
                                className="inline-flex items-center gap-1 min-h-6 px-2.5 py-0.5 rounded-[2px] text-[10px] font-bold bg-[#E9A100] border border-[#0B0B0D] text-[#0B0B0D] hover:underline focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                              >
                                <span>En Validación</span>
                                <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                              </Link>
                            )}
                            {user.rank && (
                              <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-1 tabular-telemetry">
                                {user.rank}
                                {user.average_rating ? ` · ${user.average_rating.toFixed(2)} / 5` : ""}
                              </p>
                            )}
                            {user.organization_name && (
                              <p className="text-[11px] text-[#0B0B0D] dark:text-[#E2E8F0] mt-0.5 flex items-center gap-1">
                                <Building2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                                {user.organization_name}
                              </p>
                            )}
                          </div>
                        ) : user.role === "company_admin" ? (
                          <div>
                            <Badge variant="secondary">
                              <Building2 className="w-3 h-3" aria-hidden="true" />
                              {user.organization_name || "Organización / Taller"}
                            </Badge>
                            <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-1">
                              Billetera Compartida · Gestión de Flota
                            </p>
                          </div>
                        ) : user.role === "reaction_team" ? (
                          <Badge variant="destructive">Escuadrón Activo 24/7</Badge>
                        ) : (
                          <span className="text-[11px] text-[#334155] dark:text-[#CBD5E1] font-mono">
                            Cliente Final
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-2">
                          {user.role !== "admin" && (
                            <Button
                              type="button"
                              size="sm"
                              variant={user.is_active ? "destructive" : "default"}
                              onClick={() => handleStatusChange(user.id, user.is_active)}
                              aria-label={`${user.is_active ? "Suspender" : "Activar"} cuenta de ${userLabel}`}
                              className="rounded-[2px] text-[11px] font-bold"
                            >
                              <Ban className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{user.is_active ? "Suspender" : "Activar"}</span>
                            </Button>
                          )}

                          {user.role === "technician" && (
                            <Button
                              type="button"
                              size="sm"
                              variant={user.is_verified ? "outline" : "default"}
                              onClick={() => handleVerify(user.id, user.is_verified)}
                              aria-label={`${user.is_verified ? "Revocar" : "Validar"} certificación de ${userLabel}`}
                              className="rounded-[2px] text-[11px] font-bold"
                            >
                              <CheckCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>{user.is_verified ? "Revocar" : "Validar"}</span>
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="px-5 py-3 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
          <span>Directorio centralizado KROVAL · Permisos RBAC y trazabilidad de identidad</span>
          <span className="tabular-telemetry">
            Mostrando {filteredUsers.length} de {total} usuarios registrados
          </span>
        </div>
      </section>
    </div>
  )
}
