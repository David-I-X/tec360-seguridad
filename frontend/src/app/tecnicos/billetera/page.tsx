"use client"

import { useEffect, useState, useCallback } from "react"
import {
  ArrowLeft,
  Plus,
  FileText,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Zap,
  AlertTriangle,
  Wallet,
  RefreshCw,
  Clock,
  Gift,
  Building2,
  Lock,
  CheckCircle2,
} from "lucide-react"
import { useRouter } from "next/navigation"
import {
  getCreditBalance,
  getCreditTransactions,
  getMyTopUpRequests,
  subscribeUserTopUpEvents,
  type BalanceData,
  type CreditTransaction,
  type TopUpRequestItem,
} from "@/lib/api"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { BreBTopUpModal } from "@/components/topup/BreBTopUpModal"

function formatCOP(amount: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount)
}

function getTransactionMeta(txn: CreditTransaction) {
  const type = txn.transaction_type
  const isPositive = txn.amount > 0

  if (type === "bonus") {
    return {
      icon: Gift,
      railClass: "border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]",
      label: "Bono de bienvenida KROVAL",
    }
  }
  if (type === "recharge" || type === "refund") {
    return {
      icon: ArrowDownLeft,
      railClass: "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]",
      label: type === "refund" ? "Reembolso de comisión" : "Recarga de créditos",
    }
  }
  if (type === "deduction" || type === "commission") {
    return {
      icon: Zap,
      railClass: "border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]",
      label: "Comisión plataforma (10%)",
    }
  }
  if (type === "penalty") {
    return {
      icon: AlertTriangle,
      railClass: "border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]",
      label: "Penalización operativa",
    }
  }
  return {
    icon: isPositive ? ArrowDownLeft : ArrowUpRight,
    railClass: isPositive
      ? "border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
      : "border-l-[3px] border-l-[#64748B] dark:border-l-[3px] dark:border-l-[#64748B]",
    label: txn.description || "Movimiento operativo",
  }
}

const EMPTY_BALANCE: BalanceData = {
  balance: 0,
  total_recharged: 0,
  total_consumed: 0,
  free_services_remaining: 0,
  can_accept_services: false,
  commission_rate: 0.1,
  welcome_bonus_granted: false,
  welcome_bonus_amount: 0,
}

function WelcomeBonusModal({
  open,
  onClose,
  bonusAmount = 200000,
}: {
  open: boolean
  onClose: () => void
  bonusAmount?: number
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
        <DialogHeader className="shrink-0 p-6 pb-2 pr-12 text-center sm:text-center items-center space-y-3">
          <Badge variant="amber">
            <Gift className="w-3.5 h-3.5" aria-hidden="true" />
            <span>BONO DE BIENVENIDA KROVAL</span>
          </Badge>

          <div className="w-14 h-14 rounded-none bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center mx-auto text-[#FFFFFF]">
            <Gift className="w-7 h-7" aria-hidden="true" />
          </div>

          <DialogTitle className="font-display text-xl sm:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] leading-tight">
            {formatCOP(bonusAmount)} en créditos por bienvenida
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
            Acreditamos{" "}
            <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] font-mono tabular-telemetry">
              {formatCOP(bonusAmount)} COP
            </strong>{" "}
            en tu billetera operativa para aceptar y cotizar servicios sin recarga previa.
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 pt-3 space-y-4 overflow-y-auto overscroll-contain">
          <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-none p-4 text-left space-y-2 font-mono text-xs tabular-telemetry">
            <div className="flex items-center justify-between">
              <span className="text-[#334155] dark:text-[#CBD5E1]">Créditos acreditados:</span>
              <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                +{formatCOP(bonusAmount)} COP
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#334155] dark:text-[#CBD5E1]">Comisión por servicio:</span>
              <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                10% sobre tarifa
              </span>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[#64748B]">
              <span className="text-[#334155] dark:text-[#CBD5E1]">Cobertura operativa:</span>
              <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                {formatCOP(bonusAmount * 10)} en trabajos
              </span>
            </div>
          </div>

          <Button onClick={onClose} size="lg" className="w-full">
            Ver mi billetera
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

type TxnFilter = "all" | "credits" | "deductions"

export default function BilleteraPage() {
  const router = useRouter()
  const [balance, setBalance] = useState<BalanceData | null>(null)
  const [transactions, setTransactions] = useState<CreditTransaction[]>([])
  const [topUpRequests, setTopUpRequests] = useState<TopUpRequestItem[]>([])
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [txnFilter, setTxnFilter] = useState<TxnFilter>("all")
  const [rechargeOpen, setRechargeOpen] = useState(false)
  const [welcomeModalOpen, setWelcomeModalOpen] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const handleCloseWelcomeModal = () => {
    setWelcomeModalOpen(false)
    if (typeof window !== "undefined") {
      localStorage.setItem("tec360_welcome_bonus_200k_seen", "true")
    }
  }

  const fetchData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    else setRefreshing(true)
    try {
      const [balData, txnData, reqsData] = await Promise.all([
        getCreditBalance(),
        getCreditTransactions(0, 50),
        getMyTopUpRequests(5).catch(() => [] as TopUpRequestItem[]),
      ])
      setBalance(balData || EMPTY_BALANCE)
      setTransactions(txnData || [])
      setTopUpRequests(reqsData)
      if (
        typeof window !== "undefined" &&
        balData?.welcome_bonus_granted &&
        (balData?.welcome_bonus_amount || 0) > 0 &&
        !localStorage.getItem("tec360_welcome_bonus_200k_seen")
      ) {
        setWelcomeModalOpen(true)
      }
    } catch {
      setBalance(EMPTY_BALANCE)
      setTransactions([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const hasPendingTopUp = topUpRequests.some((r) => r.status === "pending")

  useEffect(() => {
    if (!hasPendingTopUp) return
    return subscribeUserTopUpEvents(() => fetchData(true))
  }, [hasPendingTopUp, fetchData])

  const filtered = transactions.filter((t) => {
    if (txnFilter === "credits" && t.amount <= 0) return false
    if (txnFilter === "deductions" && t.amount >= 0) return false
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    return (
      t.description?.toLowerCase().includes(q) ||
      t.transaction_type?.toLowerCase().includes(q) ||
      String(t.id).toLowerCase().includes(q) ||
      (t.external_reference && t.external_reference.toLowerCase().includes(q))
    )
  })

  const currentBalance = balance || EMPTY_BALANCE
  const welcomeBonusAmount = currentBalance.welcome_bonus_amount || 0
  const commissionRate = currentBalance.commission_rate || 0.1
  const operationalCoverage = Math.round(currentBalance.balance / commissionRate)

  return (
    <div className="pt-24 pb-12 px-4 md:px-6 lg:px-8 relative min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] font-sans">
      <main className="max-w-4xl mx-auto space-y-6">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
          <div className="flex items-start gap-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => router.back()}
              aria-label="Volver"
              className="rounded-none shrink-0 mt-0.5"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </Button>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#334155] dark:text-[#CBD5E1]">
                KROVAL // BILLETERA OPERATIVA
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2 mt-0.5">
                <Wallet className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>Mi Billetera y Custodia Escrow</span>
              </h1>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                Portal de Especialista Certificado KROVAL · Saldo para comisiones y liquidaciones
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <Button
              variant="outline"
              size="icon"
              onClick={() => fetchData(true)}
              aria-label="Actualizar saldo y movimientos"
              title="Actualizar saldo y movimientos"
              className="rounded-none"
            >
              <RefreshCw
                className={`w-4 h-4 ${refreshing ? "motion-safe:animate-spin" : ""}`}
                aria-hidden="true"
              />
            </Button>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-[11px] font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
              <StatusLed
                tone="amber"
                polarity="light"
                className="h-3.5 w-[4px] dark:border-[#E2E8F0]"
              />
              <span>Cuenta Activa · KROVAL</span>
            </div>
          </div>
        </div>

        {/* Workshop Shared Wallet Banner */}
        {currentBalance.is_organization_wallet && (
          <div className="p-4 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="default">
                  <Building2 className="w-3 h-3" aria-hidden="true" />
                  <span>Billetera de Taller</span>
                </Badge>
                <span className="text-sm font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  {currentBalance.organization_name}
                </span>
              </div>
              <span className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                Modo Despacho:{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">
                  {currentBalance.dispatch_mode === "manual"
                    ? "Asignación Centralizada por Taller"
                    : "Recepción Directa"}
                </strong>
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono pt-1">
              <div className="p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] block">
                  SALDO GENERAL DEL TALLER
                </span>
                <span className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  {formatCOP(currentBalance.org_wallet_balance ?? currentBalance.balance)}
                </span>
              </div>
              <div className="p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] block">
                  MI CUPO ASIGNADO EN TALLER
                </span>
                <span className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  {currentBalance.credit_quota !== null &&
                  currentBalance.credit_quota !== undefined
                    ? formatCOP(currentBalance.credit_quota)
                    : "Sin tope individual"}
                </span>
              </div>
              <div className="p-2.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
                <span className="text-[10px] text-[#334155] dark:text-[#CBD5E1] block">
                  MI CUPO CONSUMIDO
                </span>
                <span className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                  {formatCOP(currentBalance.quota_used ?? currentBalance.total_consumed)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Domain & Escrow Clarification Banner */}
        <div className="p-3.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-2 text-[#334155] dark:text-[#CBD5E1]">
            <Badge variant="amber">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>POLÍTICA DE CRÉDITOS</span>
            </Badge>
            <span>
              Al iniciar en KROVAL recibes $200.000 COP en créditos de bienvenida. Cada servicio aceptado descuenta el 10% de comisión.
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0] font-bold shrink-0">
            <CheckCircle2 className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
            <span>Custodia Escrow</span>
          </span>
        </div>

        {/* Balance Hero Card */}
        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2.5 font-mono">
              <span className="text-[11px] uppercase font-bold text-[#334155] dark:text-[#CBD5E1] tracking-[0.12em]">
                Saldo de Créditos Disponible
              </span>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl sm:text-5xl font-black text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight tabular-telemetry">
                  {loading ? "..." : formatCOP(currentBalance.balance)}
                </span>
                <span className="text-[#334155] dark:text-[#CBD5E1] text-sm font-bold">COP</span>
              </div>

              <button
                type="button"
                onClick={() => setWelcomeModalOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-xs font-medium text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] tabular-telemetry"
              >
                <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Bono de bienvenida: {formatCOP(welcomeBonusAmount)} (Ver detalle)
                </span>
              </button>
            </div>

            <div className="shrink-0">
              <Button onClick={() => setRechargeOpen(true)} size="lg">
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Recargar Créditos</span>
              </Button>
            </div>
          </div>

          {/* Submetrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-5 border-t border-[#64748B] text-xs font-mono">
            <div className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
              <span className="text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] block mb-1">
                BONO BIENVENIDA
              </span>
              <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                +{formatCOP(welcomeBonusAmount)}
              </span>
              <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                Créditos acreditados
              </p>
            </div>

            <div className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
              <span className="text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] block mb-1">
                TOTAL ACREDITADO
              </span>
              <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                {formatCOP(currentBalance.total_recharged)}
              </span>
              <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                Bono + recargas históricas
              </p>
            </div>

            <div className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
              <span className="text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] block mb-1">
                CONSUMIDO COMISIONES
              </span>
              <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                {formatCOP(currentBalance.total_consumed)}
              </span>
              <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                Descontado en servicios
              </p>
            </div>

            <div className="p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]">
              <span className="text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] block mb-1">
                COBERTURA OPERATIVA
              </span>
              <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                {formatCOP(operationalCoverage)}
              </span>
              <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
                En trabajos al {(commissionRate * 100).toFixed(0)}% de comisión
              </p>
            </div>
          </div>
        </div>

        {/* Top-Up Requests Section */}
        {topUpRequests.length > 0 && (
          <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 space-y-3">
            <h2 className="font-display text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Solicitudes de recarga Bre-B</span>
            </h2>
            <div className="space-y-2">
              {topUpRequests.map((req) => {
                const isPending = req.status === "pending"
                const isApproved = req.status === "approved"
                const badgeVariant = isPending
                  ? "amber"
                  : isApproved
                    ? "secondary"
                    : "destructive"
                const label = isPending
                  ? "En revisión"
                  : isApproved
                    ? "Aprobada"
                    : "Rechazada"
                return (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-xs font-mono"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                        {formatCOP(req.amount)} COP
                        {req.reference_hint ? ` · Ref ${req.reference_hint}` : ""}
                      </p>
                      <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] truncate tabular-telemetry">
                        {req.reject_reason ||
                          new Date(
                            /([zZ]|[+-]\d{2}:?\d{2})$/.test(req.created_at)
                              ? req.created_at
                              : `${req.created_at}Z`
                          ).toLocaleString("es-CO")}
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

        {/* History Section */}
        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Historial de Movimientos Operativos</span>
              </h2>
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
                Registro de bono de bienvenida ($200.000 COP), recargas y comisiones
              </p>
            </div>
          </div>

          <search
            aria-label="Buscar y filtrar movimientos"
            className="space-y-3"
          >
            <div
              role="group"
              aria-label="Filtrar tipo de movimiento"
              className="flex flex-wrap items-center gap-1.5 font-mono text-xs"
            >
              {(
                [
                  { key: "all", label: "Todos" },
                  { key: "credits", label: "Bonos y Recargas" },
                  { key: "deductions", label: "Comisiones" },
                ] as { key: TxnFilter; label: string }[]
              ).map((tab) => {
                const isSelected = txnFilter === tab.key
                return (
                  <button
                    key={tab.key}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setTxnFilter(tab.key)}
                    className={`px-3 py-1.5 rounded-none border text-[11px] font-semibold transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                      isSelected
                        ? "bg-[#5A29E4] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0]"
                        : "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] border-[#64748B]"
                    }`}
                  >
                    {tab.label}
                  </button>
                )
              })}
            </div>

            <div className="relative">
              <Label htmlFor="wallet-txn-search" className="sr-only">
                Buscar transacción por concepto, referencia o ID
              </Label>
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#334155] dark:text-[#CBD5E1]"
                aria-hidden="true"
              />
              <Input
                id="wallet-txn-search"
                type="search"
                placeholder="Buscar transacción por concepto, referencia o ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 rounded-none font-mono text-xs"
              />
            </div>
          </search>

          {/* Transaction list */}
          <div className="space-y-2.5">
            {filtered.length === 0 ? (
              <div className="p-8 text-center rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                No se encontraron movimientos para este filtro.
              </div>
            ) : (
              filtered.map((txn) => {
                const meta = getTransactionMeta(txn)
                const Icon = meta.icon
                const isPositive = txn.amount > 0

                return (
                  <div
                    key={txn.id}
                    className={`p-3.5 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] ${meta.railClass} flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] flex items-center justify-center shrink-0 text-[#0B0B0D] dark:text-[#E2E8F0]">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                          {txn.description || meta.label}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
                          <span>{txn.external_reference || String(txn.id).slice(0, 12)}</span>
                          <span>·</span>
                          <span>
                            {new Date(txn.created_at).toLocaleDateString("es-CO", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          {txn.service_id && (
                            <>
                              <span>·</span>
                              <span className="text-[#0B0B0D] dark:text-[#E2E8F0] font-semibold">
                                Servicio #{String(txn.service_id).slice(0, 8)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-telemetry">
                      <span className="font-black text-[#0B0B0D] dark:text-[#E2E8F0]">
                        {isPositive ? "+" : ""}
                        {formatCOP(txn.amount)} COP
                      </span>
                      <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                        Saldo posterior: {formatCOP(txn.balance_after)}
                      </p>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <div className="pt-2 border-t border-[#64748B] flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Sistema de créditos protegido por KROVAL Escrow Architecture</span>
            </span>
            <span>Mostrando {filtered.length} movimiento(s)</span>
          </div>
        </div>
      </main>

      <WelcomeBonusModal
        open={welcomeModalOpen}
        onClose={handleCloseWelcomeModal}
        bonusAmount={welcomeBonusAmount}
      />

      <BreBTopUpModal
        open={rechargeOpen}
        onClose={() => setRechargeOpen(false)}
        onSubmitted={() => fetchData(true)}
      />
    </div>
  )
}
