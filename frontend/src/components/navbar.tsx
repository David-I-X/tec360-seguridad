"use client"

import { useState, useEffect, useRef } from "react"
import { Button, buttonVariants, StatusLed } from "@/components/ui/button"
import {
  Moon,
  Sun,
  LogOut,
  User,
  Menu,
  X,
  Shield,
  Wrench,
  FileText,
  Home,
  ClipboardList,
  Settings,
  Download,
  Wallet,
  GraduationCap,
  Building2,
  Users,
  Zap,
  MapPin,
} from "lucide-react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { useAuth } from "@/lib/auth-context"
import { maskPhoneNumber } from "@/lib/validations"
import { NotificationBell } from "@/components/notifications/notification-bell"
import { usePathname } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn, getAvatarUrl } from "@/lib/utils"
import { OrvaLogo } from "@/components/brand/tec360-logo"

const landingSections = [
  { href: "#servicios", label: "SERVICIOS" },
  { href: "#telemetria", label: "KROVAL LIVE" },
  { href: "#b2b-flotas", label: "KROVAL FLOTAS" },
]

export function Navbar() {
  const { resolvedTheme, setTheme } = useTheme()
  const { user, isAuthenticated, logout } = useAuth()
  const [isScrolled, setIsScrolled] = useState(false)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [activeQueryTab, setActiveQueryTab] = useState<string | null>(null)
  const pathname = usePathname()
  const shouldReduceMotion = useReducedMotion()
  const isLanding = pathname === "/"
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null)
  const mobileDrawerRef = useRef<HTMLDivElement>(null)
  const userOrg = (user as { organization?: { name?: string; org_role?: string } } | null)?.organization

  useEffect(() => {
    if (!isMobileMenuOpen) return
    const drawerEl = mobileDrawerRef.current
    const raf = requestAnimationFrame(() => {
      drawerEl?.focus()
    })
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false)
        mobileMenuButtonRef.current?.focus()
        return
      }
      if (event.key === "Tab" && drawerEl) {
        const focusable = drawerEl.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
        if (focusable.length === 0) {
          event.preventDefault()
          drawerEl.focus()
          return
        }
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey) {
          if (document.activeElement === first || document.activeElement === drawerEl) {
            event.preventDefault()
            last.focus()
          }
        } else if (document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener("keydown", handleKeyDown)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [isMobileMenuOpen])

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 12)
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => {
    setIsMobileMenuOpen(false)
    if (typeof window !== "undefined") {
      const sp = new URLSearchParams(window.location.search)
      setActiveQueryTab(sp.get("tab"))
    }
  }, [pathname])

  const getNavLinks = () => {
    if (!isAuthenticated || !user) {
      return [
        { href: "/", label: "Inicio", icon: Home },
        { href: "/gps", label: "Consola GPS", icon: MapPin },
        { href: "/descargar-app", label: "App Móvil", icon: Download },
      ]
    }

    if (user.role === "admin") {
      return [
        { href: "/admin", label: "Dashboard Admin", icon: Shield },
        { href: "/descargar-app", label: "App Móvil", icon: Download },
        { href: "/configuracion", label: "Configuración", icon: Settings },
      ]
    }

    if (user.role === "company_admin") {
      return [
        { href: "/taller/dashboard", label: "Panel Taller", icon: Building2 },
        { href: "/gps", label: "GPS Traccar", icon: MapPin },
        { href: "/taller/dashboard?tab=dispatch", label: "Despacho", icon: Zap },
        { href: "/taller/dashboard?tab=wallet", label: "Billetera", icon: Wallet },
        { href: "/configuracion", label: "Configuración", icon: Settings },
      ]
    }

    if (user.role === "technician" || user.role === "reaction_team") {
      const links =
        userOrg?.org_role === "manager"
          ? [
              { href: "/taller/dashboard", label: "Mi Taller", icon: Building2 },
              { href: "/tecnicos/dashboard", label: "Trabajos", icon: Wrench },
              { href: "/gps", label: "GPS Traccar", icon: MapPin },
              { href: "/tecnicos/mis-cotizaciones", label: "Cotizaciones", icon: FileText },
              { href: "/tecnicos/billetera", label: "Billetera", icon: Wallet },
              { href: "/configuracion", label: "Configuración", icon: Settings },
            ]
          : [
              { href: "/tecnicos/dashboard", label: "Dashboard", icon: Wrench },
              { href: "/gps", label: "GPS Traccar", icon: MapPin },
              { href: "/tecnicos/mis-cotizaciones", label: "Cotizaciones", icon: FileText },
              {
                href: "/tecnicos/billetera",
                label: userOrg ? "Billetera (Cupo)" : "Billetera",
                icon: Wallet,
              },
              { href: "/escuela", label: "Academia", icon: GraduationCap },
              { href: "/configuracion", label: "Configuración", icon: Settings },
            ]
      return links
    }

    return [
      { href: "/servicios", label: "Mis Servicios", icon: ClipboardList },
      { href: "/servicios/nuevo", label: "Solicitar Servicio", icon: Shield },
      { href: "/gps", label: "GPS Traccar", icon: MapPin },
      { href: "/descargar-app", label: "App Móvil", icon: Download },
      { href: "/configuracion", label: "Configuración", icon: Settings },
    ]
  }

  const navLinks = getNavLinks()

  const isLinkActive = (href: string) => {
    const [basePath, qs] = href.split("?")
    if (pathname !== basePath) return false
    if (!qs) return !activeQueryTab
    const targetTab = new URLSearchParams(qs).get("tab")
    return activeQueryTab === targetTab
  }

  const getUserInitials = () => {
    if (!user?.full_name) return "U"
    const parts = user.full_name.split(" ")
    return parts.length > 1
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : parts[0][0].toUpperCase()
  }

  const getRoleBadge = () => {
    if (!user?.role) return null
    const roleMap: Record<string, { label: string; color: string }> = {
      client: { label: "Cliente", color: "bg-[#5A29E4] text-white border-[1.5px] border-[#0B0B0D] dark:border-[#E2E8F0]" },
      technician: {
        label: userOrg ? "Técnico Taller" : "Técnico Certificado",
        color: "bg-[#E9A100] text-[#0B0B0D] border-[1.5px] border-[#0B0B0D]",
      },
      company_admin: { label: "Empresa / Flota", color: "bg-[#232429] text-[#E2E8F0] border border-[#64748B]" },
      admin: { label: "Admin", color: "bg-[#D91E36] text-white border-[1.5px] border-[#0B0B0D]" },
    }
    const role = roleMap[user.role]
    if (!role) return null
    return (
      <span className={cn("text-[10px] font-mono font-bold uppercase px-2 py-0.5", role.color)}>
        {role.label}
      </span>
    )
  }

  if (pathname?.startsWith("/admin")) {
    return null
  }

  return (
    <>
      <nav
        className={cn(
          "left-0 right-0 z-50 transition-colors motion-reduce:transition-none duration-200",
          isLanding
            ? cn(
                "dark fixed top-0 border-b text-[#E2E8F0]",
                isScrolled
                  ? "bg-[#0B0B0D] border-[#64748B]"
                  : "bg-[#0B0B0D] border-[#232429]"
              )
            : "sticky top-0 border-b bg-background border-[#64748B]"
        )}
      >
        <div className="max-w-7xl mx-auto flex h-14 lg:h-16 items-center justify-between px-4 md:px-8 gap-4">
          {/* Official Brand Lockup v4.5 */}
          <Link
            href="/"
            className="flex items-center py-1 shrink-0"
            aria-label="KROVAL — Inicio"
          >
            <OrvaLogo size="sm" tone={isLanding ? "platinum" : "adaptive"} />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden xl:flex min-w-0 items-center gap-6">
            {isLanding && !isAuthenticated ? (
              <div className="flex items-center gap-6">
                {landingSections.map((section) => (
                  <a
                    key={section.href}
                    href={section.href}
                    className="t360-hairline-link font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#CBD5E1] hover:text-white transition-colors motion-reduce:transition-none py-1 whitespace-nowrap"
                  >
                    <span>{section.label}</span>
                  </a>
                ))}
                <Link
                  href="/gps"
                  className="t360-hairline-link font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#E2E8F0] hover:text-white transition-colors motion-reduce:transition-none py-1 whitespace-nowrap"
                >
                  <span>CONSOLA GPS →</span>
                </Link>
              </div>
            ) : (
              <div
                className={cn(
                  "flex max-w-full overflow-x-auto items-center gap-1 border border-[#64748B] px-1.5 py-1 rounded-[6px]",
                  isLanding
                    ? "bg-[#121317]"
                    : "bg-[#C8D0DF] dark:bg-[#121317]"
                )}
              >
                {navLinks.map((link) => {
                  const active = isLinkActive(link.href)
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => {
                        const [, qs] = link.href.split("?")
                        setActiveQueryTab(qs ? new URLSearchParams(qs).get("tab") : null)
                      }}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap rounded-[4px] transition-colors motion-reduce:transition-none",
                        isLanding
                          ? active
                            ? "bg-[#2B2E38] text-[#E2E8F0] border border-[#E2E8F0]"
                            : "text-[#CBD5E1] hover:text-[#E2E8F0] hover:bg-[#232429]"
                          : active
                            ? "bg-[#FFFFFF] text-[#0B0B0D] border border-[#64748B] dark:bg-[#2B2E38] dark:text-[#E2E8F0] dark:border-[#E2E8F0]"
                            : "text-[#334155] hover:text-[#0B0B0D] hover:bg-[#E8ECF4] dark:text-[#CBD5E1] dark:hover:text-[#E2E8F0] dark:hover:bg-[#232429]"
                      )}
                    >
                      <link.icon className="h-3.5 w-3.5" aria-hidden="true" />
                      {link.label}
                    </Link>
                  )
                })}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            {isAuthenticated && user?.role === "company_admin" && (
              <Link
                href="/taller/dashboard?tab=wallet"
                className={cn(
                  "hidden md:inline-flex xl:hidden items-center gap-1.5 px-3 py-1.5 bg-[#16181D] border border-[#64748B] text-[10px] font-mono font-bold uppercase tracking-[0.1em] text-[#E2E8F0] hover:bg-[#232429] transition-colors motion-reduce:transition-none",
                  isLanding
                    ? "focus-visible:outline-[#E2E8F0]"
                    : "focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                )}
              >
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>TALLER · BONO $200.000</span>
              </Link>
            )}

            {isAuthenticated && user?.role === "technician" && userOrg?.name && (
              <Link
                href="/tecnicos/billetera"
                className={cn(
                  "hidden md:inline-flex xl:hidden items-center gap-1.5 px-3 py-1.5 bg-[#16181D] border border-[#64748B] text-[10px] font-mono font-bold uppercase tracking-[0.1em] text-[#E2E8F0] hover:bg-[#232429] transition-colors motion-reduce:transition-none",
                  isLanding
                    ? "focus-visible:outline-[#E2E8F0]"
                    : "focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                )}
              >
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="truncate max-w-[150px]">{userOrg.name}</span>
              </Link>
            )}

            {isAuthenticated && (
              <div className={isLanding ? "dark text-[#E2E8F0]" : undefined}>
                <NotificationBell />
              </div>
            )}

            {!isLanding && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
                className="h-9 w-9 border-[#64748B] bg-transparent text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#FFFFFF] hover:text-[#0B0B0D] dark:hover:bg-[#232429] dark:hover:text-[#E2E8F0] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <Sun
                  className="h-4 w-4 rotate-0 scale-100 transition-all motion-reduce:transition-none dark:-rotate-90 dark:scale-0"
                  aria-hidden="true"
                />
                <Moon
                  className="absolute h-4 w-4 rotate-90 scale-0 transition-all motion-reduce:transition-none dark:rotate-0 dark:scale-100"
                  aria-hidden="true"
                />
                <span className="sr-only">Cambiar tema</span>
              </Button>
            )}

            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      "gap-2 pl-2 pr-3 h-9 border-[#64748B]",
                      isLanding
                        ? "bg-[#232429] text-[#E2E8F0] hover:bg-[#2B2E38] focus-visible:outline-[#E2E8F0]"
                        : "text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#FFFFFF] hover:text-[#0B0B0D] dark:hover:bg-[#232429] dark:hover:text-[#E2E8F0] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    )}
                  >
                    {user?.avatar_url ? (
                      <div className="flex h-6 w-6 items-center justify-center overflow-hidden border border-[#64748B]">
                        <img
                          src={getAvatarUrl(user.avatar_url)}
                          alt={user.full_name || "Usuario"}
                          width={24}
                          height={24}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="flex h-6 w-6 items-center justify-center bg-[#E8ECF4] dark:bg-[#121317] text-[11px] font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#0B0B0D] dark:border-[#E2E8F0]">
                        {getUserInitials()}
                      </div>
                    )}
                    <span className="hidden sm:inline font-mono text-[11px] font-semibold uppercase tracking-[0.08em]">
                      {user?.full_name?.split(" ")[0] || maskPhoneNumber(user?.phone || "")}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className={cn("w-64 rounded-none border-[#64748B]", isLanding && "dark")}
                >
                  <DropdownMenuLabel className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-wider">Mi Cuenta</span>
                    {getRoleBadge()}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    {user?.full_name && <div className="font-medium text-foreground truncate">{user.full_name}</div>}
                    {user?.phone && <div className="font-mono text-xs">{maskPhoneNumber(user.phone)}</div>}
                    {user?.email && <div className="text-xs truncate">{user.email}</div>}
                    {userOrg?.name && (
                      <div className="mt-1.5 inline-flex items-center gap-1.5 px-2 py-0.5 border border-[#64748B] text-[10px] font-mono font-semibold text-foreground">
                        <Building2 className="h-3 w-3" aria-hidden="true" />
                        <span className="truncate max-w-[180px]">{userOrg.name}</span>
                      </div>
                    )}
                  </div>
                  <DropdownMenuSeparator />
                  {user?.role === "company_admin" && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link href="/taller/dashboard" className="cursor-pointer font-semibold">
                          <Building2 className="mr-2 h-4 w-4" aria-hidden="true" />
                          Consola de Taller
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/taller/dashboard?tab=team" className="cursor-pointer">
                          <Users className="mr-2 h-4 w-4" aria-hidden="true" />
                          Subcuentas y Cupos
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/taller/dashboard?tab=dispatch" className="cursor-pointer">
                          <Zap className="mr-2 h-4 w-4" aria-hidden="true" />
                          Despacho de Servicios
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/taller/dashboard?tab=wallet" className="cursor-pointer">
                          <Wallet className="mr-2 h-4 w-4" aria-hidden="true" />
                          Billetera Única ($200.000)
                        </Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  {user?.role === "client" && (
                    <>
                      <DropdownMenuItem asChild>
                        <Link href="/servicios" className="cursor-pointer">
                          <ClipboardList className="mr-2 h-4 w-4" aria-hidden="true" />
                          Mis Servicios
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/servicios/nuevo" className="cursor-pointer">
                          <Shield className="mr-2 h-4 w-4" aria-hidden="true" />
                          Solicitar Servicio
                        </Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  {user?.role === "technician" && (
                    <>
                      {userOrg?.org_role === "manager" && (
                        <DropdownMenuItem asChild>
                          <Link href="/taller/dashboard" className="cursor-pointer font-semibold">
                            <Building2 className="mr-2 h-4 w-4" aria-hidden="true" />
                            Consola de Mi Taller
                          </Link>
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem asChild>
                        <Link href="/tecnicos/dashboard" className="cursor-pointer">
                          <Wrench className="mr-2 h-4 w-4" aria-hidden="true" />
                          Dashboard de Trabajos
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/tecnicos/mis-cotizaciones" className="cursor-pointer">
                          <FileText className="mr-2 h-4 w-4" aria-hidden="true" />
                          Mis Cotizaciones
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/tecnicos/billetera" className="cursor-pointer">
                          <Wallet className="mr-2 h-4 w-4" aria-hidden="true" />
                          {userOrg ? "Billetera (Cupo Taller)" : "Billetera"}
                        </Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild>
                        <Link href="/escuela" className="cursor-pointer">
                          <GraduationCap className="mr-2 h-4 w-4" aria-hidden="true" />
                          Academia KROVAL Pro
                        </Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  {user?.role === "admin" && (
                    <DropdownMenuItem asChild>
                      <Link href="/admin" className="cursor-pointer">
                        <Shield className="mr-2 h-4 w-4" aria-hidden="true" />
                        Panel de Control
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href="/configuracion" className="cursor-pointer">
                      <Settings className="mr-2 h-4 w-4" aria-hidden="true" />
                      Configuración
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={logout}
                    className="text-[#0B0B0D] dark:text-[#E2E8F0] cursor-pointer"
                  >
                    <StatusLed
                      tone="red"
                      polarity="light"
                      className="h-3.5 w-1.5 mr-2 dark:border-[#E2E8F0]"
                    />
                    <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                    Cerrar Sesión
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : isLanding ? (
              <div className="flex items-center gap-2.5 shrink-0">
                <Link
                  href="/login"
                  className="hidden sm:inline-flex items-center px-3 h-9 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#CBD5E1] hover:text-white transition-colors motion-reduce:transition-none whitespace-nowrap"
                >
                  INGRESAR
                </Link>
                <Link
                  href="/servicios/nuevo?tipo=instalacion"
                  className="neu-raised-dark inline-flex items-center gap-2 sm:gap-2.5 h-10 px-3 sm:px-3.5 rounded-[6px] font-mono text-[11px] font-bold uppercase tracking-[0.1em] sm:tracking-[0.12em] text-[#E2E8F0] whitespace-nowrap focus-visible:outline-[#E2E8F0]"
                >
                  <StatusLed tone="violet" polarity="dark" />
                  <span className="sm:hidden">SOLICITAR →</span>
                  <span className="hidden sm:inline">SOLICITAR SERVICIO →</span>
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                className="neu-raised-dark inline-flex items-center justify-center gap-2 h-9 px-3.5 rounded-[6px] font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#E2E8F0] focus-visible:outline-[#E2E8F0]"
              >
                <StatusLed tone="violet" polarity="dark" />
                <span className="sm:hidden">INGRESAR</span>
                <span className="hidden sm:inline">INICIAR SESIÓN →</span>
              </Link>
            )}

            {/* Mobile Menu Button */}
            <button
              ref={mobileMenuButtonRef}
              type="button"
              className={cn(
                buttonVariants({ variant: "outline", size: "icon" }),
                "xl:hidden h-9 w-9 border-[#64748B]",
                isLanding
                  ? "bg-[#232429] text-[#E2E8F0] hover:bg-[#2B2E38] focus-visible:outline-[#E2E8F0]"
                  : "text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#FFFFFF] hover:text-[#0B0B0D] dark:hover:bg-[#232429] dark:hover:text-[#E2E8F0] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              )}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-expanded={isMobileMenuOpen}
              aria-controls="orva-mobile-drawer"
              aria-label={isMobileMenuOpen ? "Cerrar menú" : "Abrir menú"}
            >
              {isMobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Overlay */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <>
            <motion.div
              key="overlay"
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.2 }}
              className="fixed inset-0 z-40 bg-black/75 xl:hidden"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              ref={mobileDrawerRef}
              id="orva-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Menú de navegación"
              tabIndex={-1}
              key="panel"
              initial={shouldReduceMotion ? { x: 0 } : { x: "100%" }}
              animate={{ x: 0 }}
              exit={shouldReduceMotion ? { x: 0 } : { x: "100%" }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: "spring", damping: 30, stiffness: 320 }
              }
              className={cn(
                "fixed top-14 lg:top-16 right-0 z-40 w-80 max-w-full h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-l xl:hidden focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px]",
                isLanding
                  ? "dark bg-[#16181D] border-[#64748B] text-[#E2E8F0] focus-visible:outline-[#E2E8F0]"
                  : "bg-background border-[#64748B] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              )}
            >
              <div className="flex flex-col p-5 gap-2">
                <div className="flex items-center justify-between pb-3 mb-1 border-b border-[#64748B]">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
                    NAVEGACIÓN KROVAL
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileMenuOpen(false)
                      mobileMenuButtonRef.current?.focus()
                    }}
                    aria-label="Cerrar menú"
                    className={cn(
                      "h-8 w-8 inline-flex items-center justify-center border border-[#64748B] rounded-[4px] transition-colors motion-reduce:transition-none",
                      isLanding
                        ? "bg-[#232429] text-[#E2E8F0] hover:bg-[#2B2E38] focus-visible:outline-[#E2E8F0]"
                        : "text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    )}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                {isLanding && !isAuthenticated ? (
                  <>
                    {landingSections.map((section) => (
                      <a
                        key={section.href}
                        href={section.href}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-between px-3.5 py-3 border border-[#64748B] bg-[#121317] font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#E2E8F0] hover:bg-[#232429] transition-colors motion-reduce:transition-none"
                      >
                        <span>{section.label}</span>
                        <span aria-hidden="true">→</span>
                      </a>
                    ))}
                    <Link
                      href="/gps"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center justify-between px-3.5 py-3 border border-[#64748B] bg-[#121317] font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#E2E8F0] hover:bg-[#232429] transition-colors motion-reduce:transition-none"
                    >
                      <span>CONSOLA GPS TRACCAR</span>
                      <span aria-hidden="true">→</span>
                    </Link>
                    <Link
                      href="/descargar-app"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center justify-between px-3.5 py-3 border border-[#64748B] bg-[#121317] font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#CBD5E1] hover:bg-[#232429] transition-colors motion-reduce:transition-none"
                    >
                      <span>DESCARGAR APP MÓVIL</span>
                      <Download className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <div className="border-t border-[#64748B] mt-3 pt-4 flex flex-col gap-3">
                      <Link
                        href="/servicios/nuevo?tipo=instalacion"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="neu-raised-dark flex items-center justify-center gap-2.5 h-12 px-4 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#E2E8F0]"
                      >
                        <StatusLed tone="violet" polarity="dark" />
                        <span>SOLICITAR SERVICIO →</span>
                      </Link>
                      <Link
                        href="/login"
                        onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center justify-center gap-2 h-11 px-4 rounded-[6px] border border-[#64748B] font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#E2E8F0]"
                      >
                        <User className="h-4 w-4" aria-hidden="true" />
                        <span>INICIAR SESIÓN →</span>
                      </Link>
                    </div>
                  </>
                ) : (
                  <>
                    {user?.role === "company_admin" && (
                      <div className="mb-2 px-3.5 py-2.5 border border-[#64748B] bg-[#121317]">
                        <div className="text-[10px] font-mono font-bold text-[#E2E8F0] uppercase tracking-wider">
                          Cuenta Empresa · Taller
                        </div>
                        <div className="text-xs text-[#CBD5E1] mt-0.5">
                          Billetera Única + Subcuentas
                        </div>
                      </div>
                    )}
                    {navLinks.map((link) => {
                      const active = isLinkActive(link.href)
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={() => {
                            const [, qs] = link.href.split("?")
                            setActiveQueryTab(qs ? new URLSearchParams(qs).get("tab") : null)
                            setIsMobileMenuOpen(false)
                          }}
                          className={cn(
                            "flex items-center gap-3 px-4 py-3 font-mono text-xs font-semibold uppercase tracking-[0.08em] rounded-[6px] border transition-colors motion-reduce:transition-none",
                            isLanding
                              ? active
                                ? "bg-[#2B2E38] text-[#E2E8F0] border-[#E2E8F0]"
                                : "bg-transparent border-transparent hover:bg-[#232429] text-[#E2E8F0]"
                              : active
                                ? "bg-[#FFFFFF] text-[#0B0B0D] border-[#64748B] dark:bg-[#2B2E38] dark:text-[#E2E8F0] dark:border-[#E2E8F0]"
                                : "bg-transparent border-transparent hover:bg-[#C8D0DF] dark:hover:bg-[#232429] text-foreground"
                          )}
                        >
                          <link.icon className="h-4 w-4" aria-hidden="true" />
                          {link.label}
                        </Link>
                      )
                    })}
                    {!isAuthenticated && (
                      <div className="border-t border-[#64748B] mt-3 pt-3">
                        <Link
                          href="/login"
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="neu-raised-dark flex items-center justify-center gap-2 h-11 px-4 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#E2E8F0] focus-visible:outline-[#E2E8F0]"
                        >
                          <User className="h-4 w-4" aria-hidden="true" />
                          INICIAR SESIÓN →
                        </Link>
                      </div>
                    )}
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
