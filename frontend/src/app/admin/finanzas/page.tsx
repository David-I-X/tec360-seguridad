"use client"

import { useEffect, useState, useCallback } from "react"
import {
  DollarSign,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  Lock,
  ShieldCheck,
  ArrowUpRight,
  Check,
  Download,
  RefreshCw,
  Banknote,
  Landmark,
  Smartphone,
  CreditCard,
  Zap,
  type LucideIcon,
} from "lucide-react"
import api from "@/lib/api"
import Link from "next/link"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"

interface Payment {
  id: string
  service_id: string
  client_id: string
  technician_id: string | null
  amount: number
  currency: string
  payment_method: string
  status: string
  notes: string | null
  paid_at: string | null
  created_at: string
  client_name: string | null
  technician_name: string | null
  service_title: string | null
}

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "default" | "amber" | "secondary" | "destructive" | "outline" }
> = {
  pending: { label: "Pendiente", variant: "amber" },
  confirmed_by_technician: { label: "Por Validar", variant: "amber" },
  confirmed_by_admin: { label: "Validado DIAN", variant: "default" },
  approved: { label: "Custodia Escrow", variant: "secondary" },
  failed: { label: "Fallido", variant: "destructive" },
  refunded: { label: "Reembolsado", variant: "outline" },
}

const METHOD_LABELS: Record<string, { label: string; icon: LucideIcon }> = {
  cash: { label: "Efectivo en Sitio", icon: Banknote },
  pse: { label: "PSE / Wompi", icon: Landmark },
  nequi: { label: "Nequi / Wompi", icon: Smartphone },
  daviplata: { label: "Daviplata", icon: Smartphone },
  card: { label: "Tarjeta Crédito/Débito", icon: CreditCard },
  wompi: { label: "Pasarela Wompi", icon: Zap },
}

export default function FinanzasPage() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<string>("all")
  const [validating, setValidating] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState("")
  const [statsRevenue, setStatsRevenue] = useState<{ grossVolume: number; escrowActive: number } | null>(null)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search)
      const q = urlParams.get("search")
      if (q) setSearchTerm(q)
    }
  }, [])

  const fetchPayments = useCallback(async () => {
    try {
      const [payRes, statsRes] = await Promise.allSettled([
        api.get("/payments?limit=100"),
        api.get("/admin/stats"),
      ])
      if (statsRes.status === "fulfilled" && statsRes.value.data?.revenue) {
        setStatsRevenue({
          grossVolume: statsRes.value.data.revenue.gross_volume ?? 0,
          escrowActive: statsRes.value.data.revenue.escrow_active ?? 0,
        })
      }
      if (payRes.status === "fulfilled") {
        const items = payRes.value.data?.items || []
        setPayments(items)
        setTotal(payRes.value.data?.total ?? items.length)
      } else {
        setPayments([])
        setTotal(0)
      }
    } catch (error: unknown) {
      console.error("Error fetching payments:", error)
      setPayments([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    fetchPayments()
  }, [fetchPayments])

  const handleValidate = async (paymentId: string) => {
    setValidating(paymentId)
    try {
      await api.put(`/payments/${paymentId}/validate`)
      toast.success("Pago validado exitosamente")
      fetchPayments()
    } catch (error: unknown) {
      console.error("Error validating payment:", error)
      toast.error("No se pudo validar el pago")
    } finally {
      setValidating(null)
    }
  }

  const collectedFromPayments = payments
    .filter((p) => ["confirmed_by_technician", "confirmed_by_admin", "approved"].includes(p.status))
    .reduce((sum, p) => sum + p.amount, 0)
  const totalCollected = payments.length > 0 ? collectedFromPayments : statsRevenue?.grossVolume ?? 0
  const pendingCount = payments.filter((p) => p.status === "confirmed_by_technician").length
  const validatedCount = payments.filter((p) => p.status === "confirmed_by_admin").length
  const escrowFromPayments = payments
    .filter((p) => p.status === "approved" || p.status === "confirmed_by_technician")
    .reduce((sum, p) => sum + p.amount, 0)
  const escrowHoldAmount = payments.length > 0 ? escrowFromPayments : statsRevenue?.escrowActive ?? 0

  const filtered = payments.filter((p) => {
    if (filter !== "all" && p.status !== filter) return false
    if (!searchTerm.trim()) return true
    const q = searchTerm.toLowerCase().trim()
    return (
      p.service_title?.toLowerCase().includes(q) ||
      p.technician_name?.toLowerCase().includes(q) ||
      p.client_name?.toLowerCase().includes(q) ||
      p.payment_method?.toLowerCase().includes(q) ||
      p.notes?.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q)
    )
  })

  const handleExportCSV = () => {
    if (filtered.length === 0) {
      toast.error("No hay transacciones para exportar")
      return
    }
    const headers = ["ID", "Servicio", "Cliente", "Especialista", "Metodo", "Estado", "Monto_COP", "Fecha"]
    const rows = filtered.map((p) => [
      p.id,
      `"${(p.service_title || p.service_id).replace(/"/g, '""')}"`,
      `"${(p.client_name || p.client_id).replace(/"/g, '""')}"`,
      `"${(p.technician_name || p.technician_id || "").replace(/"/g, '""')}"`,
      p.payment_method,
      p.status,
      String(p.amount),
      p.created_at,
    ])
    const csv = "data:text/csv;charset=utf-8,\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")
    const link = document.createElement("a")
    link.setAttribute("href", encodeURI(csv))
    link.setAttribute("download", `orva_conciliacion_pagos_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    toast.success(`Exportadas ${filtered.length} transacciones a CSV`)
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="sr-only">Finanzas y Recaudos KROVAL</h1>
        <div
          role="status"
          aria-live="polite"
          className="border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-12 text-center font-mono text-xs text-[#334155] dark:text-[#CBD5E1] uppercase tracking-wider"
        >
          Sincronizando recaudo de pagos y custodia Escrow...
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-[#64748B]">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#5A29E4] dark:text-[#E2E8F0]">
            KROVAL ADMIN · CUSTODIA ESCROW
          </p>
          <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight mt-0.5">
            Finanzas y Recaudos
          </h1>
          <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
            Control de pagos Wompi, fondos en custodia y validación en efectivo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchPayments}
            className="rounded-[2px] font-mono text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Sincronizar</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCSV}
            className="rounded-[2px] font-mono text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Exportar CSV</span>
          </Button>
          <Button
            asChild
            size="sm"
            className="rounded-[2px] font-mono text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
          >
            <Link href="/admin/contabilidad">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Contabilidad y DIAN CUFE</span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4 sm:p-5">
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <DollarSign className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            TOTAL RECAUDADO
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            ${totalCollected.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate tabular-telemetry">
            COP · {total} transacciones procesadas
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-[2px] p-4 sm:p-5">
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <Lock className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
            EN CUSTODIA ESCROW
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            ${escrowHoldAmount.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Asegurado hasta conformidad del cliente
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-[2px] p-4 sm:p-5">
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <Clock className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
            POR VALIDAR (EFECTIVO)
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {pendingCount}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Entregado a especialista · Requiere revisión
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4 sm:p-5">
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            PAGOS VALIDADOS
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {validatedCount}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Fondos conciliados y transmitidos a DIAN
          </p>
        </div>
      </div>

      {/* Escrow Policy Notice */}
      <div className="p-4 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-[#0B0B0D] dark:text-[#E2E8F0]">
          <Badge variant="default" className="shrink-0">
            <Lock className="w-3 h-3" aria-hidden="true" />
            Política de Fondos
          </Badge>
          <span className="text-[#334155] dark:text-[#CBD5E1]">
            Recaudo vía Wompi bajo custodia Escrow sin dispersiones automáticas a cuentas externas.
          </span>
        </div>
        <span className="text-[#5A29E4] dark:text-[#E2E8F0] font-bold shrink-0">
          Escrow KROVAL Activo
        </span>
      </div>

      {/* Filters & Payments Table */}
      <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] overflow-hidden">
        <div className="p-4 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div
            role="group"
            aria-label="Filtrar pagos por estado"
            className="flex items-center gap-1.5 overflow-x-auto flex-nowrap pb-1"
          >
            {[
              { value: "all", label: "Todos los Pagos" },
              { value: "confirmed_by_technician", label: "Por Validar (Efectivo)" },
              { value: "confirmed_by_admin", label: "Validados DIAN" },
              { value: "approved", label: "En Custodia Escrow" },
            ].map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={`px-3 py-1.5 rounded-[2px] border text-xs font-mono font-bold whitespace-nowrap shrink-0 transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                  filter === f.value
                    ? "bg-[#5A29E4] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0]"
                    : "bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B] hover:bg-[#D8DEE9] dark:hover:bg-[#232429]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <search className="relative w-full lg:w-72 shrink-0">
            <label htmlFor="finanzas-search" className="sr-only">
              Buscar pagos por servicio, placa o cliente
            </label>
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#334155] dark:text-[#CBD5E1] pointer-events-none"
              aria-hidden="true"
            />
            <Input
              id="finanzas-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por servicio, placa o cliente..."
              className="pl-9 text-base md:text-sm font-mono rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
            />
          </search>
        </div>

        {/* Responsive Table */}
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="finanzas-table-caption"
          className="overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <table className="w-full text-xs font-mono text-left">
            <caption id="finanzas-table-caption" className="sr-only">
              Registro de transacciones y pagos Escrow KROVAL
            </caption>
            <thead>
              <tr className="border-b border-[#64748B] uppercase tracking-wider text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317]">
                <th scope="col" className="px-4 py-3 font-bold">
                  ID / Fecha
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Servicio y Vehículo
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Especialista
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Cliente
                </th>
                <th scope="col" className="px-4 py-3 text-right font-bold">
                  Monto
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Método
                </th>
                <th scope="col" className="px-4 py-3 font-bold">
                  Estado
                </th>
                <th scope="col" className="px-4 py-3 text-center font-bold">
                  Acción
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#64748B]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-[#334155] dark:text-[#CBD5E1]">
                    <AlertCircle className="w-7 h-7 mx-auto mb-2 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                    <span>No se encontraron pagos con los filtros seleccionados.</span>
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const badge = STATUS_BADGE[p.status] || {
                    label: p.status,
                    variant: "secondary" as const,
                  }
                  const method = METHOD_LABELS[p.payment_method] || {
                    label: p.payment_method,
                    icon: CreditCard,
                  }
                  const MethodIcon = method.icon
                  const dateStr = p.paid_at
                    ? new Date(p.paid_at).toLocaleDateString("es-CO", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Pendiente"

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-[#E8ECF4] dark:hover:bg-[#121317] transition-colors motion-reduce:transition-none"
                    >
                      <th scope="row" className="px-4 py-3 whitespace-nowrap font-normal text-left">
                        <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] block tabular-telemetry">
                          {p.id}
                        </span>
                        <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                          {dateStr}
                        </span>
                      </th>
                      <td className="px-4 py-3 max-w-[220px]">
                        <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                          {p.service_title || "Servicio General"}
                        </p>
                        <span className="text-[10px] text-[#5A29E4] dark:text-[#CBD5E1] font-bold tabular-telemetry">
                          {p.service_id}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[#334155] dark:text-[#CBD5E1] max-w-[180px] truncate">
                        {p.technician_name || "Sin asignar"}
                      </td>
                      <td className="px-4 py-3 text-[#334155] dark:text-[#CBD5E1] max-w-[160px] truncate">
                        {p.client_name || "Cliente KROVAL"}
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] whitespace-nowrap tabular-telemetry">
                        ${p.amount.toLocaleString("es-CO")}{" "}
                        <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] font-normal">COP</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0]">
                          <MethodIcon className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                          <span>{method.label}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {p.status === "confirmed_by_technician" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="default"
                            onClick={() => handleValidate(p.id)}
                            disabled={validating === p.id}
                            aria-label={`Validar pago ${p.id}`}
                            className="rounded-[2px] text-xs font-bold mx-auto"
                          >
                            <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>{validating === p.id ? "Validando..." : "Validar"}</span>
                          </Button>
                        ) : p.status === "confirmed_by_admin" ? (
                          <span className="text-[#5A29E4] dark:text-[#E2E8F0] text-[11px] font-bold inline-flex items-center justify-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            Validado
                          </span>
                        ) : (
                          <span className="text-[#334155] dark:text-[#CBD5E1] text-[11px]">Custodiado</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
          <span className="flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            Pasarela Wompi cifrada · Retención de fondos en garantía Escrow
          </span>
          <span className="tabular-telemetry">
            Mostrando {filtered.length} de {total} transacciones
          </span>
        </div>
      </section>
    </div>
  )
}
