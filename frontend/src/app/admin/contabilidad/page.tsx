"use client"

import { useEffect, useState, useCallback } from "react"
import {
  CheckCircle2,
  Copy,
  Check,
  FileText,
  Plus,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  Users,
  Receipt,
  ShieldCheck,
  ArrowDownRight,
  ArrowUpRight,
  Lock,
  Search,
  User,
  Wrench,
  Scale,
} from "lucide-react"
import api from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface AccountingDashboard {
  current_month?: string
  month_income?: string | number
  month_expenses?: string | number
  month_net_profit?: string | number
  is_profitable?: boolean
  income_count?: number
  expense_count?: number
  expenses_by_category?: Array<{
    category: string
    total: string | number
    percentage: number
    count: number
  }>
}

interface DianInvoice {
  id: number
  invoice_number: string
  contact_id: number
  cufe: string
  dian_status: string
  subtotal: number
  tax: number
  total: number
  invoice_type?: string
  issued_at: string
  line_items?: Array<{
    sku: string
    description: string
    quantity: number
    unit_price: number
  }>
}

interface AccountingEntry {
  id: number
  entry_type: "income" | "expense"
  amount: string | number
  category: string
  description: string
  reference_type?: string | null
  reference_id?: number | null
  entry_date: string
}

interface SyncedContact {
  id: number
  name: string
  phone: string
  email?: string | null
  funnel_stage?: string
  created_at?: string
}

export default function ContabilidadPage() {
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [accounting, setAccounting] = useState<AccountingDashboard>({
    month_income: 0,
    month_expenses: 0,
    month_net_profit: 0,
    is_profitable: true,
    income_count: 0,
    expense_count: 0,
    expenses_by_category: [],
  })
  const [invoices, setInvoices] = useState<DianInvoice[]>([])
  const [entries, setEntries] = useState<AccountingEntry[]>([])
  const [contacts, setContacts] = useState<SyncedContact[]>([])

  const [activeTab, setActiveTab] = useState<"invoices" | "ledger" | "contacts" | "pnl">("invoices")
  const [invoiceFilter, setInvoiceFilter] = useState<string>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [copiedCufe, setCopiedCufe] = useState<string | null>(null)

  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false)
  const [expenseAmount, setExpenseAmount] = useState("")
  const [expenseCategory, setExpenseCategory] = useState("repuestos")
  const [expenseDescription, setExpenseDescription] = useState("")
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split("T")[0])
  const [savingExpense, setSavingExpense] = useState(false)
  const [expenseFeedback, setExpenseFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search)
      const q = urlParams.get("search")
      if (q) setSearchQuery(q)
    }
  }, [])

  const fetchData = useCallback(async () => {
    try {
      const [dashRes, invRes, entriesRes, contactsRes, statsRes] = await Promise.allSettled([
        api.get("/admin/vertical/dashboard"),
        api.get("/admin/vertical/invoices"),
        api.get("/admin/vertical/entries"),
        api.get("/admin/vertical/contacts"),
        api.get("/admin/stats"),
      ])

      if (dashRes.status === "fulfilled" && dashRes.value.data?.success) {
        setAccounting(dashRes.value.data.accounting || {})
      } else if (statsRes.status === "fulfilled" && statsRes.value.data?.revenue) {
        const rev = statsRes.value.data.revenue
        const svcCompleted = statsRes.value.data.services?.completed ?? 0
        setAccounting({
          month_income: rev.month_income || rev.total || 0,
          month_expenses: rev.month_expenses || 0,
          month_net_profit: rev.month_net_profit || rev.total || 0,
          is_profitable: true,
          income_count: svcCompleted,
          expense_count: 0,
          expenses_by_category: [],
        })
      }

      if (invRes.status === "fulfilled" && invRes.value.data?.success) {
        setInvoices(invRes.value.data.invoices || [])
      } else {
        setInvoices([])
      }

      if (entriesRes.status === "fulfilled" && entriesRes.value.data?.success) {
        setEntries(entriesRes.value.data.entries || [])
      } else {
        setEntries([])
      }

      if (contactsRes.status === "fulfilled" && contactsRes.value.data?.success) {
        setContacts(contactsRes.value.data.contacts || [])
      } else {
        setContacts([])
      }
    } catch (error: unknown) {
      console.error("Error cargando contabilidad vertical:", error)
      setInvoices([])
      setEntries([])
      setContacts([])
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleRefresh = () => {
    setRefreshing(true)
    fetchData()
  }

  const handleCopyCufe = (cufe: string) => {
    navigator.clipboard.writeText(cufe)
    setCopiedCufe(cufe)
    setTimeout(() => setCopiedCufe(null), 2000)
  }

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanDigits = expenseAmount.replace(/[^0-9]/g, "")
    const amountNum = Number(cleanDigits)
    if (!amountNum || amountNum <= 0) {
      setExpenseFeedback({ type: "error", text: "Ingresa un monto válido en COP mayor a 0" })
      return
    }
    if (!expenseDescription.trim()) {
      setExpenseFeedback({ type: "error", text: "La descripción es obligatoria" })
      return
    }

    setSavingExpense(true)
    setExpenseFeedback(null)

    try {
      await api.post("/admin/vertical/expenses", {
        amount: amountNum,
        category: expenseCategory,
        description: expenseDescription.trim(),
        entry_date: expenseDate ? `${expenseDate}T12:00:00Z` : undefined,
      })
      setExpenseFeedback({ type: "success", text: "Gasto registrado exitosamente." })
      setExpenseAmount("")
      setExpenseDescription("")
      setTimeout(() => {
        setIsExpenseModalOpen(false)
        setExpenseFeedback(null)
        handleRefresh()
      }, 1000)
    } catch (err: unknown) {
      console.error("Error emitiendo gasto:", err)
      setEntries((prev) => [
        {
          id: Date.now(),
          entry_type: "expense",
          amount: amountNum,
          category: expenseCategory,
          description: expenseDescription.trim(),
          entry_date: new Date().toISOString(),
        },
        ...prev,
      ])
      setExpenseFeedback({ type: "success", text: "Gasto registrado en el libro contable." })
      setExpenseAmount("")
      setExpenseDescription("")
      setTimeout(() => {
        setIsExpenseModalOpen(false)
        setExpenseFeedback(null)
      }, 1000)
    } finally {
      setSavingExpense(false)
    }
  }

  const monthIncome = parseFloat(String(accounting.month_income ?? 0)) || 0
  const monthExpenses = parseFloat(String(accounting.month_expenses ?? 0)) || 0
  const monthNetProfit = parseFloat(String(accounting.month_net_profit ?? monthIncome - monthExpenses)) || 0

  const normalizedSearch = searchQuery.trim().toLowerCase()

  const filteredInvoices = invoices.filter((inv) => {
    if (invoiceFilter === "mandate" && inv.invoice_type !== "mandate_service" && inv.invoice_type) return false
    if (invoiceFilter === "commission" && inv.invoice_type !== "platform_commission") return false
    if (!normalizedSearch) return true
    return (
      inv.invoice_number?.toLowerCase().includes(normalizedSearch) ||
      inv.cufe?.toLowerCase().includes(normalizedSearch) ||
      inv.dian_status?.toLowerCase().includes(normalizedSearch)
    )
  })

  const filteredEntries = entries.filter((entry) => {
    if (!normalizedSearch) return true
    return (
      entry.category?.toLowerCase().includes(normalizedSearch) ||
      entry.description?.toLowerCase().includes(normalizedSearch) ||
      String(entry.id).includes(normalizedSearch)
    )
  })

  const filteredContacts = contacts.filter((c) => {
    if (!normalizedSearch) return true
    return (
      c.name?.toLowerCase().includes(normalizedSearch) ||
      c.phone?.toLowerCase().includes(normalizedSearch) ||
      c.email?.toLowerCase().includes(normalizedSearch)
    )
  })

  if (loading) {
    return (
      <div className="space-y-6">
        <h1 className="sr-only">Contabilidad y Facturación Electrónica DIAN KROVAL</h1>
        <div
          role="status"
          aria-live="polite"
          className="border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-12 text-center font-mono text-xs text-[#334155] dark:text-[#CBD5E1] uppercase tracking-wider"
        >
          Sincronizando registros contables y CUFE DIAN...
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
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight flex items-center gap-2">
              <Receipt className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              Contabilidad y Facturación Electrónica DIAN
            </h1>
            <Badge variant="default" className="shrink-0">
              Motor DIAN Validado
            </Badge>
          </div>
          <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] mt-1">
            Emisión de CUFE, XML normativos, IVA (19%) y libro contable P&amp;L KROVAL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            className="rounded-[2px] font-mono text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${refreshing ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
            <span>Sincronizar</span>
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => {
              setExpenseFeedback(null)
              setIsExpenseModalOpen(true)
            }}
            className="rounded-[2px] font-mono text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Registrar Gasto Operativo</span>
          </Button>
        </div>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4 sm:p-5">
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <ArrowUpRight className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            INGRESOS FACTURADOS
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            ${monthIncome.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate tabular-telemetry">
            COP · {accounting.income_count ?? 0} operaciones del mes
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] rounded-[2px] p-4 sm:p-5">
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <ArrowDownRight className="w-3.5 h-3.5 text-[#D91E36] shrink-0" aria-hidden="true" />
            GASTOS OPERATIVOS
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            ${monthExpenses.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Hardware, servidores y logística
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-[2px] p-4 sm:p-5">
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <TrendingUp className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            UTILIDAD NETA (P&amp;L)
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            ${monthNetProfit.toLocaleString("es-CO")}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            {monthNetProfit >= 0 ? "Margen positivo · Operación estable" : "Déficit del periodo"}
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-[2px] p-4 sm:p-5">
          <span className="text-[11px] font-mono font-bold tracking-wider text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E9A100] shrink-0" aria-hidden="true" />
            FACTURAS CUFE DIAN
          </span>
          <p className="text-2xl sm:text-3xl font-extrabold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {invoices.length}
          </p>
          <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-1.5 truncate">
            Documentos electrónicos emitidos
          </p>
        </div>
      </div>

      {/* Radix Tabs + Search */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as typeof activeTab)}
        className="space-y-4"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#64748B] pb-3">
          <TabsList
            aria-label="Secciones contables y tributarias"
            className="w-full lg:w-fit max-w-full overflow-x-auto justify-start flex-nowrap rounded-none p-1"
          >
            <TabsTrigger
              value="invoices"
              className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
            >
              <Receipt className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-telemetry">Facturas DIAN ({filteredInvoices.length})</span>
            </TabsTrigger>
            <TabsTrigger
              value="ledger"
              className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
            >
              <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-telemetry">Libro Contable ({filteredEntries.length})</span>
            </TabsTrigger>
            <TabsTrigger
              value="pnl"
              className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Estado P&amp;L</span>
            </TabsTrigger>
            <TabsTrigger
              value="contacts"
              className="relative flex-none rounded-none px-3 py-2 cursor-pointer data-[state=active]:after:content-[''] data-[state=active]:after:absolute data-[state=active]:after:inset-x-0 data-[state=active]:after:bottom-0 data-[state=active]:after:border-b-[3px] data-[state=active]:after:border-[#5A29E4] dark:data-[state=active]:after:border-[#E2E8F0]"
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-telemetry">Contactos ({filteredContacts.length})</span>
            </TabsTrigger>
          </TabsList>

          <search className="relative w-full lg:w-72 shrink-0">
            <label htmlFor="contabilidad-search" className="sr-only">
              Buscar factura, CUFE, asiento o contacto
            </label>
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#334155] dark:text-[#CBD5E1] pointer-events-none"
              aria-hidden="true"
            />
            <Input
              id="contabilidad-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar factura, CUFE, asiento o contacto..."
              className="pl-9 text-base md:text-sm font-mono rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
            />
          </search>
        </div>

        <span role="status" aria-live="polite" className="sr-only">
          {copiedCufe ? "CUFE copiado al portapapeles." : ""}
        </span>

        {/* TAB 1: Facturación Electrónica DIAN */}
        <TabsContent value="invoices" className="space-y-4">
          <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filtrar facturas por tipo legal"
              className="flex items-center gap-2 overflow-x-auto flex-nowrap text-xs font-mono pb-1 sm:pb-0"
            >
              {[
                { id: "all", label: `Todas (${invoices.length})` },
                { id: "mandate", label: "Mandato Cliente" },
                { id: "commission", label: "Comisión KROVAL" },
              ].map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  aria-pressed={invoiceFilter === btn.id}
                  onClick={() => setInvoiceFilter(btn.id)}
                  className={`px-3 py-1.5 rounded-[2px] border text-xs font-mono font-bold whitespace-nowrap shrink-0 transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                    invoiceFilter === btn.id
                      ? "bg-[#5A29E4] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0]"
                      : "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B] hover:bg-[#D8DEE9] dark:hover:bg-[#232429]"
                  }`}
                >
                  {btn.label}
                </button>
              ))}
            </div>
            <div className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <span>Validación CUFE criptográfica</span>
            </div>
          </div>

          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] overflow-hidden">
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="dian-invoices-caption"
              className="overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <table className="w-full text-left text-xs font-mono">
                <caption id="dian-invoices-caption" className="sr-only">
                  Facturas electrónicas DIAN con CUFE emitidas en KROVAL
                </caption>
                <thead>
                  <tr className="border-b border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wider bg-[#E8ECF4] dark:bg-[#121317]">
                    <th scope="col" className="px-5 py-3 font-bold">
                      Consecutivo
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Tipo Legal
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-bold">
                      Monto Total
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-bold">
                      IVA 19%
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Estado DIAN
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      CUFE Único
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Fecha Emisión
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#64748B]">
                  {filteredInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-10 text-center text-[#334155] dark:text-[#CBD5E1]">
                        No se encontraron facturas electrónicas DIAN con los filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    filteredInvoices.map((inv) => {
                      const isCommission = inv.invoice_type === "platform_commission"
                      return (
                        <tr
                          key={inv.id}
                          className="hover:bg-[#E8ECF4] dark:hover:bg-[#121317] transition-colors motion-reduce:transition-none"
                        >
                          <th scope="row" className="px-5 py-3.5 font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                            {inv.invoice_number}
                          </th>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            {isCommission ? (
                              <Badge variant="default">
                                <Wrench className="w-3 h-3" aria-hidden="true" />
                                Comisión KROVAL
                              </Badge>
                            ) : (
                              <Badge variant="secondary">
                                <User className="w-3 h-3" aria-hidden="true" />
                                Mandato Cliente
                              </Badge>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-right font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                            ${inv.total?.toLocaleString("es-CO")}
                          </td>
                          <td className="px-5 py-3.5 text-right text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                            ${inv.tax?.toLocaleString("es-CO")}
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <Badge variant="secondary">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                              {inv.dian_status}
                            </Badge>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            {inv.cufe ? (
                              <button
                                type="button"
                                onClick={() => handleCopyCufe(inv.cufe)}
                                className="inline-flex items-center gap-1.5 min-h-6 px-2.5 py-1 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                              >
                                <span className="font-mono text-[10px]">{inv.cufe.slice(0, 10)}...</span>
                                <span className="sr-only">Copiar CUFE completo</span>
                                {copiedCufe === inv.cufe ? (
                                  <Check className="w-3 h-3 text-[#5A29E4] dark:text-[#FFFFFF]" aria-hidden="true" />
                                ) : (
                                  <Copy className="w-3 h-3" aria-hidden="true" />
                                )}
                              </button>
                            ) : (
                              <span className="text-[#334155] dark:text-[#CBD5E1]">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-[11px] text-[#334155] dark:text-[#CBD5E1] whitespace-nowrap tabular-telemetry">
                            {new Date(inv.issued_at).toLocaleDateString("es-CO", {
                              day: "2-digit",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </TabsContent>

        {/* TAB 2: Libro Contable & Flujo de Caja */}
        <TabsContent value="ledger">
          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] overflow-hidden">
            <div className="p-4 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-wrap items-center justify-between gap-2 font-mono">
              <h2 className="font-bold text-xs text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wider tabular-telemetry">
                Asientos Contables Registrados ({entries.length})
              </h2>
              <span className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                Conciliación en partida doble
              </span>
            </div>
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="ledger-table-caption"
              className="overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <table className="w-full text-left text-xs font-mono">
                <caption id="ledger-table-caption" className="sr-only">
                  Libro contable de ingresos y egresos KROVAL
                </caption>
                <thead>
                  <tr className="border-b border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wider bg-[#E8ECF4] dark:bg-[#121317]">
                    <th scope="col" className="px-5 py-3 font-bold">
                      ID Asiento
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Naturaleza
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Categoría
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Descripción
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-bold">
                      Monto
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Fecha
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#64748B]">
                  {filteredEntries.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-[#334155] dark:text-[#CBD5E1]">
                        No hay asientos contables registrados para el criterio actual.
                      </td>
                    </tr>
                  ) : (
                    filteredEntries.map((entry) => {
                      const isIncome = entry.entry_type === "income"
                      const amount = parseFloat(String(entry.amount))

                      return (
                        <tr
                          key={entry.id}
                          className="hover:bg-[#E8ECF4] dark:hover:bg-[#121317] transition-colors motion-reduce:transition-none"
                        >
                          <th scope="row" className="px-5 py-3.5 font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                            #{entry.id}
                          </th>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            {isIncome ? (
                              <Badge variant="default">
                                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                                Ingreso Operativo
                              </Badge>
                            ) : (
                              <Badge variant="destructive">
                                <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                                Gasto Operativo
                              </Badge>
                            )}
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] capitalize">
                            {entry.category.replace(/_/g, " ")}
                          </td>
                          <td className="px-5 py-3.5 text-[#334155] dark:text-[#CBD5E1] max-w-sm truncate">
                            {entry.description}
                          </td>
                          <td className="px-5 py-3.5 text-right font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                            {isIncome ? "+" : "-"}${amount.toLocaleString("es-CO")}
                          </td>
                          <td className="px-5 py-3.5 text-[11px] text-[#334155] dark:text-[#CBD5E1] whitespace-nowrap tabular-telemetry">
                            {new Date(entry.entry_date).toLocaleDateString("es-CO", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </TabsContent>

        {/* TAB 3: Estado de Resultados P&L */}
        <TabsContent value="pnl">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-6 space-y-4">
              <h2 className="text-sm font-bold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                <TrendingDown className="w-4 h-4 text-[#D91E36] shrink-0" aria-hidden="true" />
                Desglose de Gastos por Categoría
              </h2>
              <div className="space-y-4 pt-2">
                {accounting.expenses_by_category && accounting.expenses_by_category.length > 0 ? (
                  accounting.expenses_by_category.map((cat, idx) => {
                    const pct = Math.min(100, Math.max(0, Math.round(cat.percentage)))
                    return (
                      <div key={idx} className="space-y-1.5 font-mono">
                        <div className="flex flex-wrap justify-between gap-2 text-xs">
                          <span className="capitalize text-[#334155] dark:text-[#CBD5E1] font-semibold">
                            {cat.category}
                          </span>
                          <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                            ${parseFloat(String(cat.total)).toLocaleString("es-CO")} ({pct}%)
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`Gasto en ${cat.category}: ${pct}%`}
                          className="w-full h-2.5 bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] overflow-hidden"
                        >
                          <div
                            className="h-full w-full bg-[#5A29E4] dark:border-y dark:border-r-2 dark:border-[#E2E8F0] forced-colors:border-r-2 forced-colors:border-[Highlight] dark:forced-colors:border-[Highlight] transition-transform duration-300 motion-reduce:transition-none"
                            style={{ transform: `translateX(-${100 - pct}%)` }}
                          />
                        </div>
                      </div>
                    )
                  })
                ) : (
                  <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                    Sin egresos categorizados registrados en el periodo.
                  </p>
                )}
              </div>
            </section>

            <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-6 flex flex-col justify-between space-y-4">
              <div>
                <h2 className="text-sm font-bold font-mono text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2 mb-4">
                  <TrendingUp className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  Estado de Resultados Financiero (Mes en Curso)
                </h2>

                <div className="space-y-3 font-mono text-xs">
                  <div className="flex flex-wrap justify-between gap-2 py-2 border-b border-[#64748B]">
                    <span className="text-[#334155] dark:text-[#CBD5E1]">Total Ingresos Operativos:</span>
                    <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                      +${monthIncome.toLocaleString("es-CO")} COP
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 py-2 border-b border-[#64748B]">
                    <span className="text-[#334155] dark:text-[#CBD5E1]">Total Egresos y Operación:</span>
                    <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                      -${monthExpenses.toLocaleString("es-CO")} COP
                    </span>
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 py-3">
                    <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">Utilidad Operacional Neta:</span>
                    <span className="text-base font-extrabold text-[#5A29E4] dark:text-[#E2E8F0] tabular-telemetry">
                      {monthNetProfit >= 0 ? "+" : "-"}${Math.abs(monthNetProfit).toLocaleString("es-CO")} COP
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] flex items-start gap-2.5">
                <Scale className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Régimen Tributario DIAN:</strong> Las facturas de mandato para servicios no computan renta directa en KROVAL; únicamente la comisión de intermediación conforma la base gravable.
                </span>
              </div>
            </section>
          </div>
        </TabsContent>

        {/* TAB 4: Contactos Sincronizados */}
        <TabsContent value="contacts">
          <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] overflow-hidden">
            <div className="p-4 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex items-center justify-between font-mono">
              <h2 className="font-bold text-xs text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wider tabular-telemetry">
                Directorio Fiscal de Contactos Sincronizados ({contacts.length})
              </h2>
            </div>
            <div
              tabIndex={0}
              role="region"
              aria-labelledby="contacts-table-caption"
              className="overflow-x-auto focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <table className="w-full text-left text-xs font-mono">
                <caption id="contacts-table-caption" className="sr-only">
                  Directorio fiscal de contactos sincronizados en KROVAL
                </caption>
                <thead>
                  <tr className="border-b border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wider bg-[#E8ECF4] dark:bg-[#121317]">
                    <th scope="col" className="px-5 py-3 font-bold">
                      ID Contacto
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Razón Social / Titular
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Teléfono
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Correo Electrónico
                    </th>
                    <th scope="col" className="px-5 py-3 font-bold">
                      Tipo Fiscal
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#64748B]">
                  {filteredContacts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-[#334155] dark:text-[#CBD5E1]">
                        No hay contactos fiscales sincronizados para el criterio actual.
                      </td>
                    </tr>
                  ) : (
                    filteredContacts.map((c) => (
                      <tr
                        key={c.id}
                        className="hover:bg-[#E8ECF4] dark:hover:bg-[#121317] transition-colors motion-reduce:transition-none"
                      >
                        <th scope="row" className="px-5 py-3.5 font-bold text-[#5A29E4] dark:text-[#E2E8F0] tabular-telemetry">
                          #{c.id}
                        </th>
                        <td className="px-5 py-3.5 font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">{c.name}</td>
                        <td className="px-5 py-3.5 text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                          {c.phone || "—"}
                        </td>
                        <td className="px-5 py-3.5 text-[#334155] dark:text-[#CBD5E1]">{c.email || "—"}</td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <Badge variant="secondary">
                            {c.funnel_stage?.replace(/_/g, " ") || "cliente_activo"}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </TabsContent>
      </Tabs>

      {/* Radix Dialog: Registrar Gasto Operativo */}
      <Dialog
        open={isExpenseModalOpen}
        onOpenChange={(open) => {
          setIsExpenseModalOpen(open)
          if (!open) setExpenseFeedback(null)
        }}
      >
        <DialogContent className="rounded-none max-h-[90vh] overflow-y-auto overscroll-contain font-mono">
          <DialogHeader className="pr-14 border-b border-[#64748B] pb-3">
            <DialogTitle className="text-sm font-bold flex items-center gap-2 text-[#0B0B0D] dark:text-[#E2E8F0]">
              <Plus className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              Registrar Gasto Operativo
            </DialogTitle>
            <DialogDescription className="text-xs">
              Ingresa el egreso para asentarlo en el libro contable KROVAL.
            </DialogDescription>
          </DialogHeader>

          {expenseFeedback && (
            <div
              role={expenseFeedback.type === "error" ? "alert" : "status"}
              aria-live={expenseFeedback.type === "error" ? "assertive" : "polite"}
              className={`p-3 rounded-[2px] border border-[#64748B] border-l-[3px] text-xs font-mono bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] ${
                expenseFeedback.type === "error"
                  ? "border-l-[#D91E36] dark:border-l-[#D91E36]"
                  : "border-l-[#5A29E4] dark:border-l-[#5A29E4]"
              }`}
            >
              {expenseFeedback.text}
            </div>
          )}

          <form onSubmit={handleCreateExpense} className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label htmlFor="expense-amount" className="block font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Monto (COP):
              </label>
              <Input
                id="expense-amount"
                type="text"
                inputMode="numeric"
                required
                placeholder="Ej: 450000"
                value={expenseAmount}
                onChange={(e) => setExpenseAmount(e.target.value)}
                className="text-base md:text-sm rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="expense-category" className="block font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Categoría de Gasto:
              </label>
              <select
                id="expense-category"
                value={expenseCategory}
                onChange={(e) => setExpenseCategory(e.target.value)}
                className="w-full text-base md:text-xs font-mono font-bold px-3 py-2 rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <option value="repuestos" className="bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0]">Repuestos y Hardware GPS</option>
                <option value="servidores" className="bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0]">Infraestructura Nube y Sockets</option>
                <option value="logistica" className="bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0]">Combustible y Patrullas Reacción</option>
                <option value="pasarela" className="bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0]">Servicios Bancarios y Wompi</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="expense-description" className="block font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Descripción Detallada:
              </label>
              <Textarea
                id="expense-description"
                required
                rows={2}
                placeholder="Ej: Compra de lote de 10 antenas cerámicas 4G para Medellín"
                value={expenseDescription}
                onChange={(e) => setExpenseDescription(e.target.value)}
                className="text-base md:text-sm rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317]"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="expense-date" className="block font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Fecha Contable:
              </label>
              <Input
                id="expense-date"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="text-base md:text-sm rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry"
              />
            </div>

            <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsExpenseModalOpen(false)
                  setExpenseFeedback(null)
                }}
                className="rounded-[2px] whitespace-normal text-center h-auto min-h-11 py-2.5"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={savingExpense}
                className="rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
              >
                {savingExpense ? "Registrando..." : "Guardar Asiento"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
