"use client"

import { ReactNode, useEffect, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  Shield,
  LayoutDashboard,
  Users,
  Wrench,
  Settings,
  Radio,
  LogOut,
  Search,
  Bell,
  Menu,
  DollarSign,
  ReceiptText,
  ShieldCheck,
  AlertTriangle,
  ArrowRight,
  Sun,
  Moon,
  Home,
  type LucideIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import api from "@/lib/api"

interface AdminAlertStats {
  pendingVerifications: number
  activeRecovery: number
  activeServices: number
}

interface NavItem {
  href: string
  icon: LucideIcon
  label: string
  badge?: string
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AdminLayoutShell>{children}</AdminLayoutShell>
    </ProtectedRoute>
  )
}

function AdminNavLinks({
  navItems,
  pathname,
  onNavigate,
}: {
  navItems: NavItem[]
  pathname: string
  onNavigate?: () => void
}) {
  return (
    <nav aria-label="Secciones administrativas" className="flex-1 px-3 space-y-1.5 mt-4 overflow-y-auto">
      {navItems.map((item) => {
        const isActive = pathname === item.href
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            onClick={onNavigate}
            className={`flex items-center justify-between px-3 py-2.5 rounded-[2px] border font-mono text-xs font-bold tracking-tight transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
              isActive
                ? "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[#E2E8F0]"
                : "bg-transparent text-[#334155] dark:text-[#CBD5E1] border-transparent hover:bg-[#E8ECF4] dark:hover:bg-[#121317] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] hover:border-[#64748B]"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {isActive && <StatusLed tone="violet" />}
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </div>
            {item.badge && (
              <span
                className={`px-1.5 py-0.5 rounded-[2px] text-[10px] font-mono font-bold tabular-telemetry border ${
                  isActive
                    ? "bg-[#FFFFFF] text-[#0B0B0D] border-[#0B0B0D]"
                    : "bg-[#E9A100] text-[#0B0B0D] border-[#0B0B0D]"
                }`}
              >
                {item.badge}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}

function AdminUserFooter({
  initials,
  fullName,
  contactLabel,
  onLogout,
}: {
  initials: string
  fullName: string
  contactLabel: string
  onLogout: () => void
}) {
  return (
    <div className="p-4 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] shrink-0">
      <div className="flex items-center gap-3 px-2.5 py-2.5 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
        <div className="w-8 h-8 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#0B0B0D] dark:border-[#E2E8F0] shrink-0 flex items-center justify-center font-mono text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[#0B0B0D] dark:text-[#E2E8F0] text-xs font-bold truncate font-mono">
            {fullName}
          </p>
          <p className="text-[#334155] dark:text-[#CBD5E1] text-[10px] truncate font-mono">
            {contactLabel}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onLogout}
          aria-label="Cerrar sesión administrativa"
          className="h-8 w-8 p-0 text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D91E36] hover:text-[#FFFFFF] dark:hover:bg-[#D91E36] dark:hover:text-[#FFFFFF] rounded-[2px] shrink-0"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  )
}

function AdminLayoutShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { resolvedTheme, setTheme } = useTheme()
  const { user, logout } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [globalSearch, setGlobalSearch] = useState("")
  const [searchFocused, setSearchFocused] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [alertStats, setAlertStats] = useState<AdminAlertStats>({
    pendingVerifications: 0,
    activeRecovery: 0,
    activeServices: 0,
  })

  useEffect(() => {
    let active = true
    const loadHeaderStats = async () => {
      try {
        const res = await api.get("/admin/stats")
        if (!active || !res.data) return
        setAlertStats({
          pendingVerifications: res.data.users?.pending_verifications ?? 0,
          activeRecovery: res.data.recovery?.active ?? 0,
          activeServices: res.data.services?.active ?? 0,
        })
      } catch {
        // Silent fallback if stats endpoint not ready
      }
    }
    loadHeaderStats()
    return () => {
      active = false
    }
  }, [pathname])

  const handleGlobalSearch = (targetSection?: "servicios" | "usuarios" | "contabilidad" | "finanzas") => {
    const q = globalSearch.trim()
    if (!q) return
    setSearchFocused(false)
    if (targetSection) {
      router.push(`/admin/${targetSection}?search=${encodeURIComponent(q)}`)
      return
    }
    if (pathname.startsWith("/admin/usuarios")) {
      router.push(`/admin/usuarios?search=${encodeURIComponent(q)}`)
    } else if (pathname.startsWith("/admin/contabilidad")) {
      router.push(`/admin/contabilidad?search=${encodeURIComponent(q)}`)
    } else if (pathname.startsWith("/admin/finanzas")) {
      router.push(`/admin/finanzas?search=${encodeURIComponent(q)}`)
    } else if (pathname.startsWith("/admin/verificaciones")) {
      router.push(`/admin/verificaciones?search=${encodeURIComponent(q)}`)
    } else if (q.includes("@") || q.startsWith("+57") || q.startsWith("+52")) {
      router.push(`/admin/usuarios?search=${encodeURIComponent(q)}`)
    } else if (q.toUpperCase().startsWith("SETT-") || q.toUpperCase().startsWith("COM-") || q.length >= 24) {
      router.push(`/admin/contabilidad?search=${encodeURIComponent(q)}`)
    } else {
      router.push(`/admin/servicios?search=${encodeURIComponent(q)}`)
    }
  }

  const totalAlerts = alertStats.pendingVerifications + alertStats.activeRecovery
  const isSearchMenuOpen = searchFocused && globalSearch.trim().length > 0

  const initials = (user?.full_name || "Admin KROVAL")
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()

  const navItems: NavItem[] = [
    { href: "/admin", icon: LayoutDashboard, label: "Dashboard" },
    { href: "/admin/usuarios", icon: Users, label: "Usuarios" },
    {
      href: "/admin/verificaciones",
      icon: ShieldCheck,
      label: "Verificaciones",
      badge: alertStats.pendingVerifications > 0 ? String(alertStats.pendingVerifications) : undefined,
    },
    { href: "/admin/servicios", icon: Wrench, label: "Servicios" },
    { href: "/admin/gps", icon: Radio, label: "GPS y SIMs (Traccar)" },
    { href: "/admin/finanzas", icon: DollarSign, label: "Finanzas y Recaudos" },
    { href: "/admin/contabilidad", icon: ReceiptText, label: "Contabilidad y DIAN" },
    { href: "/configuracion", icon: Settings, label: "Configuración" },
  ]

  const fullName = user?.full_name || "Super Admin"
  const contactLabel = user?.email || user?.phone || "admin@orva.co"

  return (
    <div className="flex h-dvh overflow-hidden bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] font-sans">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Navegación administrativa"
        className="hidden md:flex w-64 shrink-0 bg-[#FFFFFF] dark:bg-[#16181D] border-r border-[#64748B] flex-col h-full"
      >
        <div className="p-5 flex items-center justify-between border-b border-[#64748B] shrink-0">
          <Link
            href="/admin"
            aria-label="Inicio de Consola Administrativa KROVAL"
            className="flex items-center focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <OrvaLogo size="sm" tone="adaptive" badgeLabel="ADMIN CONSOLE" />
          </Link>
        </div>

        <AdminNavLinks navItems={navItems} pathname={pathname} />

        <AdminUserFooter
          initials={initials}
          fullName={fullName}
          contactLabel={contactLabel}
          onLogout={logout}
        />
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#D8DEE9] dark:bg-[#0B0B0D]">
        {/* Admin Control Bar */}
        <header className="h-16 border-b border-[#64748B] flex items-center justify-between gap-3 px-4 md:px-8 bg-[#FFFFFF] dark:bg-[#16181D] shrink-0 z-20">
          {/* Mobile Drawer Trigger via Radix Sheet */}
          <div className="flex items-center gap-2 md:hidden">
            <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
              <SheetTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Abrir menú administrativo"
                  className="rounded-[2px] h-9 px-2.5 gap-1.5"
                >
                  <Menu className="w-4 h-4" aria-hidden="true" />
                  <span className="font-mono text-xs font-bold">Menú</span>
                </Button>
              </SheetTrigger>
              <SheetContent
                side="left"
                className="w-[85vw] max-w-xs p-0 gap-0 flex flex-col bg-[#FFFFFF] dark:bg-[#16181D] border-r border-[#64748B] overscroll-contain"
              >
                <SheetHeader className="p-4 pr-14 border-b border-[#64748B] shrink-0">
                  <SheetTitle className="text-left">
                    <OrvaLogo size="sm" tone="adaptive" badgeLabel="ADMIN CONSOLE" />
                  </SheetTitle>
                  <SheetDescription className="sr-only">
                    Menú de navegación de secciones administrativas KROVAL
                  </SheetDescription>
                </SheetHeader>
                <div className="flex-1 flex flex-col min-h-0 overflow-y-auto overscroll-contain">
                  <search className="p-3 border-b border-[#64748B]">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        handleGlobalSearch()
                        setSidebarOpen(false)
                      }}
                      className="relative"
                    >
                      <label htmlFor="admin-mobile-search" className="sr-only">
                        Buscar en consola administrativa
                      </label>
                      <Search
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-[#334155] dark:text-[#CBD5E1] w-4 h-4 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="admin-mobile-search"
                        value={globalSearch}
                        onChange={(e) => setGlobalSearch(e.target.value)}
                        placeholder="Buscar usuarios, servicios o CUFE..."
                        type="search"
                        className="w-full pl-9 pr-3 py-2 bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-[2px] text-base font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                      />
                    </form>
                  </search>
                  <AdminNavLinks
                    navItems={navItems}
                    pathname={pathname}
                    onNavigate={() => setSidebarOpen(false)}
                  />
                </div>
                <AdminUserFooter
                  initials={initials}
                  fullName={fullName}
                  contactLabel={contactLabel}
                  onLogout={logout}
                />
              </SheetContent>
            </Sheet>
          </div>

          {/* Global Search */}
          <search
            className="max-w-md w-full hidden sm:block relative"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) {
                setSearchFocused(false)
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearchFocused(false)
              }
            }}
          >
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleGlobalSearch()
              }}
              className="relative"
            >
              <label htmlFor="admin-global-search" className="sr-only">
                Buscar usuarios, servicios, placas o CUFE
              </label>
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#334155] dark:text-[#CBD5E1] w-4 h-4 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="admin-global-search"
                role="combobox"
                aria-autocomplete="list"
                aria-controls={isSearchMenuOpen ? "admin-global-search-menu" : undefined}
                aria-expanded={isSearchMenuOpen}
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                className="w-full pl-9 pr-12 py-1.5 bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-[2px] text-base md:text-sm font-mono text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] transition-colors motion-reduce:transition-none"
                placeholder="Buscar usuarios, servicios, placas o CUFE..."
                type="search"
              />
              {globalSearch && (
                <button
                  type="submit"
                  aria-label="Ir a resultados de búsqueda global"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-6 min-w-6 px-2 py-0.5 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#0B0B0D] dark:border-[#E2E8F0] font-mono text-[10px] font-bold text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  Ir
                </button>
              )}
            </form>

            {isSearchMenuOpen && (
              <div
                id="admin-global-search-menu"
                role="listbox"
                aria-label="Secciones sugeridas"
                className="absolute left-0 right-0 mt-1.5 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-1.5 z-50 text-xs font-mono space-y-1"
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => handleGlobalSearch("servicios")}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[2px] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Wrench className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    Buscar &ldquo;{globalSearch.trim()}&rdquo; en Servicios
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => handleGlobalSearch("usuarios")}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[2px] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Users className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    Buscar &ldquo;{globalSearch.trim()}&rdquo; en Usuarios
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => handleGlobalSearch("contabilidad")}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[2px] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <ReceiptText className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    Buscar &ldquo;{globalSearch.trim()}&rdquo; en Facturas / CUFE
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </button>
              </div>
            )}
          </search>

          {/* Right Controls */}
          <div className="flex items-center gap-3 ml-auto">
            <Popover open={notificationsOpen} onOpenChange={setNotificationsOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label={`Centro de alertas operativas (${totalAlerts} alertas)`}
                  className="relative h-9 w-9 p-0 rounded-[2px]"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {totalAlerts > 0 && (
                    <span className="w-2 h-2 bg-[#D91E36] border border-[#0B0B0D] dark:border-[#E2E8F0] absolute top-1 right-1" />
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="w-80 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-4 font-mono text-xs space-y-3"
              >
                <div className="flex items-center justify-between border-b border-[#64748B] pb-2">
                  <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Alertas Operativas
                  </span>
                  <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                    {totalAlerts} alertas
                  </span>
                </div>
                <div className="space-y-2">
                  <Link
                    href="/admin/verificaciones"
                    onClick={() => setNotificationsOpen(false)}
                    className="flex items-center justify-between p-2.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] border border-[#64748B] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ShieldCheck className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                      <span className="text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                        Verificaciones pendientes
                      </span>
                    </div>
                    <Badge variant="default" className="tabular-telemetry">
                      {alertStats.pendingVerifications}
                    </Badge>
                  </Link>
                  <Link
                    href="/admin/servicios"
                    onClick={() => setNotificationsOpen(false)}
                    className="flex items-center justify-between p-2.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] border border-[#64748B] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <AlertTriangle className="w-4 h-4 text-[#D91E36] shrink-0" aria-hidden="true" />
                      <span className="text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                        Reacción 24/7 activas
                      </span>
                    </div>
                    <Badge variant="destructive" className="tabular-telemetry">
                      {alertStats.activeRecovery}
                    </Badge>
                  </Link>
                  <Link
                    href="/admin/servicios"
                    onClick={() => setNotificationsOpen(false)}
                    className="flex items-center justify-between p-2.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] hover:bg-[#D8DEE9] dark:hover:bg-[#232429] border border-[#64748B] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Wrench className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                      <span className="text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                        Servicios activos
                      </span>
                    </div>
                    <Badge variant="secondary" className="tabular-telemetry">
                      {alertStats.activeServices}
                    </Badge>
                  </Link>
                </div>
              </PopoverContent>
            </Popover>

            <div className="h-6 w-[1px] bg-[#64748B] hidden sm:block" aria-hidden="true" />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              aria-label={resolvedTheme === "dark" ? "Cambiar a polaridad clara" : "Cambiar a polaridad oscura"}
              className="h-9 w-9 p-0 rounded-[2px]"
            >
              {resolvedTheme === "dark" ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </Button>
            <Button asChild variant="outline" size="sm" className="h-9 px-2.5 rounded-[2px] hidden sm:inline-flex gap-1.5">
              <Link href="/" aria-label="Volver al portal principal KROVAL">
                <Home className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="font-mono text-xs font-bold">Portal</span>
              </Link>
            </Button>
            <div className="flex items-center gap-2.5">
              <span className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] hidden md:block">
                Centro de Control KROVAL
              </span>
              <div className="w-8 h-8 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0]">
                <Shield className="w-4 h-4" aria-hidden="true" />
              </div>
            </div>
          </div>
        </header>

        {/* Page Content Landmark */}
        <main className="p-4 md:p-8 flex-1 overflow-y-auto bg-[#D8DEE9] dark:bg-[#0B0B0D]">
          {children}
        </main>
      </div>
    </div>
  )
}
