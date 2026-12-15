"use client"

import { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import {
  GraduationCap,
  Search,
  ShieldCheck,
  Clock,
  Award,
  BookOpen,
  CheckCircle2,
  ArrowRight,
  Filter,
  Camera,
  Radio,
  Cpu,
  Truck,
  Layers,
  ChevronRight,
  Star,
  type LucideIcon,
} from "lucide-react"
import api from "@/lib/api"
import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

interface CourseItem {
  id: string
  title: string
  slug: string
  description?: string
  category: string
  thumbnail_url?: string
  difficulty: string
  estimated_hours: number
  instructor_name?: string
  is_published: boolean
  is_paid: boolean
  price: number
  is_required_for_technicians: boolean
  rank_points_reward: number
  badge_name?: string
  badge_icon?: string
  sort_order: number
  enrolled_count: number
  rating: number
  lessons_count: number
  is_enrolled: boolean
  progress_pct: number
  is_completed: boolean
}

const CATEGORY_CONFIG: Record<string, { label: string; icon: LucideIcon }> = {
  dashcam: { label: "Dashcams HD", icon: Camera },
  gps_alarmas: { label: "GPS y Alarmas", icon: Radio },
  basicos: { label: "Fundamentos", icon: ShieldCheck },
  mecanica_basica: { label: "Mecánica y Redes", icon: Cpu },
  proveedor: { label: "Por Proveedor", icon: Truck },
}

const DIFFICULTY_MAP: Record<string, { label: string; variant: "secondary" | "amber" | "destructive" }> = {
  beginner: { label: "Principiante", variant: "secondary" },
  intermediate: { label: "Intermedio", variant: "amber" },
  advanced: { label: "Avanzado", variant: "destructive" },
}

const ROLE_LABELS: Record<string, string> = {
  technician: "Técnico KROVAL",
  admin: "Administrador",
  workshop_admin: "Admin Taller",
  client: "Cliente",
}

function CourseCardImage({
  thumbnailUrl,
  title,
  category,
}: {
  thumbnailUrl?: string
  title: string
  category: string
}) {
  const [hasError, setHasError] = useState(false)
  const categoryFallback = CATEGORY_CONFIG[category]
  const FallbackIcon = categoryFallback?.icon || GraduationCap

  if (!thumbnailUrl || hasError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#E8ECF4] dark:bg-[#121317] p-4 text-center">
        <div className="w-12 h-12 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] flex items-center justify-center text-[#5A29E4] dark:text-[#E2E8F0] mb-2">
          <FallbackIcon className="w-6 h-6" aria-hidden="true" />
        </div>
        <span className="font-mono text-[11px] font-bold text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em]">
          {categoryFallback?.label || "KROVAL Academia"}
        </span>
      </div>
    )
  }

  return (
    <img
      src={thumbnailUrl}
      alt={title}
      width={640}
      height={360}
      onError={() => setHasError(true)}
      loading="lazy"
      referrerPolicy="no-referrer"
      className="w-full h-full object-cover transition-transform duration-300 motion-reduce:transition-none group-hover:scale-[1.02]"
    />
  )
}

export default function EscuelaPage() {
  const { user } = useAuth()
  const shouldReduceMotion = useReducedMotion()
  const [courses, setCourses] = useState<CourseItem[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [selectedCategory, setSelectedCategory] = useState<string>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [onlyRequired, setOnlyRequired] = useState(false)

  useEffect(() => {
    async function loadCourses() {
      try {
        setIsLoading(true)
        setLoadError(null)
        const res = await api.courses.list()
        setCourses(res.data || [])
      } catch (err: unknown) {
        console.error("Error al cargar cursos de KROVAL Academia:", err)
        setLoadError("No se pudo cargar el catálogo de KROVAL Academia. Intenta nuevamente.")
      } finally {
        setIsLoading(false)
      }
    }
    loadCourses()
  }, [])

  const filteredCourses = useMemo(() => {
    return courses.filter((c) => {
      if (selectedCategory !== "all" && c.category !== selectedCategory) return false
      if (onlyRequired && !c.is_required_for_technicians) return false
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchTitle = c.title.toLowerCase().includes(q)
        const matchDesc = c.description?.toLowerCase().includes(q)
        if (!matchTitle && !matchDesc) return false
      }
      return true
    })
  }, [courses, selectedCategory, onlyRequired, searchQuery])

  const myEnrolledCourses = useMemo(() => {
    return courses.filter((c) => c.is_enrolled)
  }, [courses])

  const completedCount = useMemo(() => {
    return myEnrolledCourses.filter((c) => c.is_completed).length
  }, [myEnrolledCourses])

  return (
    <ProtectedRoute>
      <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 md:px-8">
        <div className="max-w-7xl mx-auto space-y-8">
          {/* Header Banner — Swiss Architectural Security */}
          <section className="border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-6 md:p-10 rounded-[2px]">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-4 max-w-2xl">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#5A29E4] dark:text-[#E2E8F0]">
                  KROVAL ACADEMIA · CAMPUS TÉCNICO
                </p>
                <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight text-[#0B0B0D] dark:text-[#E2E8F0] leading-tight">
                  KROVAL Academia
                </h1>
                <p className="text-[#334155] dark:text-[#CBD5E1] text-sm md:text-base leading-relaxed">
                  Aprende procedimientos verificados en campo y certifícate en instalación de telemetría GPS 4G, dashcams HD y redes CAN-Bus automotrices.
                </p>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#334155] dark:text-[#CBD5E1] pt-1">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    Evaluaciones con aprobación 100%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    Certificados digitales verificables
                  </span>
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    Puntos de rango para técnicos KROVAL
                  </span>
                </div>
                <div className="pt-2">
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="rounded-[2px] whitespace-normal text-center h-auto min-h-10 py-2"
                  >
                    <Link href="/escuela/verificar">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      Verificar Certificado
                    </Link>
                  </Button>
                </div>
              </div>

              {/* Technician Profile Summary */}
              {user && (
                <aside
                  aria-label="Perfil del técnico"
                  className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-[2px] p-5 w-full lg:w-80 shrink-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[#E2E8F0] flex items-center justify-center text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
                      <GraduationCap className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] font-bold">
                        Perfil del Técnico
                      </p>
                      <p className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                        {user.full_name || user.email}
                      </p>
                      <span className="inline-block mt-0.5 font-mono text-xs text-[#5A29E4] dark:text-[#CBD5E1] font-bold">
                        {(user.role && ROLE_LABELS[user.role]) || user.role || "Usuario"}
                      </span>
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#64748B] grid grid-cols-2 gap-3 text-xs text-[#334155] dark:text-[#CBD5E1]">
                    <div>
                      <span className="block font-mono text-[10px] uppercase tracking-[0.1em]">Inscritos</span>
                      <strong className="text-sm font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                        {myEnrolledCourses.length}
                      </strong>
                    </div>
                    <div>
                      <span className="block font-mono text-[10px] uppercase tracking-[0.1em]">Aprobados</span>
                      <strong className="text-sm font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                        {completedCount}
                      </strong>
                    </div>
                  </div>
                </aside>
              )}
            </div>
          </section>

          {/* Load Error Banner */}
          {loadError && (
            <div
              role="alert"
              className="border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] bg-[#FFFFFF] dark:bg-[#16181D] p-4 rounded-[2px] text-sm text-[#0B0B0D] dark:text-[#E2E8F0]"
            >
              {loadError}
            </div>
          )}

          {/* Enrolled Courses Progress */}
          {myEnrolledCourses.length > 0 && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  Tus Cursos en Progreso
                </h2>
                <span className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                  {myEnrolledCourses.length} curso{myEnrolledCourses.length > 1 ? "s" : ""} activo{myEnrolledCourses.length > 1 ? "s" : ""}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {myEnrolledCourses.map((enrolled) => {
                  const pct = Math.min(100, Math.max(0, Math.round(enrolled.progress_pct)))
                  return (
                    <Link
                      key={enrolled.id}
                      href={`/escuela/${enrolled.slug}`}
                      className="group bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] border border-[#64748B] rounded-[2px] p-5 transition-colors motion-reduce:transition-none flex flex-col justify-between focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                          <Badge variant="secondary">
                            {CATEGORY_CONFIG[enrolled.category]?.label || enrolled.category}
                          </Badge>
                          {enrolled.is_completed ? (
                            <Badge variant="default">
                              <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Aprobado
                            </Badge>
                          ) : (
                            <span className="text-xs text-[#334155] dark:text-[#CBD5E1] font-mono font-bold tabular-telemetry">
                              {pct}%
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] group-hover:text-[#5A29E4] dark:group-hover:text-[#FFFFFF] transition-colors motion-reduce:transition-none line-clamp-1">
                          {enrolled.title}
                        </h3>
                        {/* Progress Bar */}
                        <div
                          role="progressbar"
                          aria-valuenow={pct}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-label={`Progreso de ${enrolled.title}: ${pct}%`}
                          className="w-full bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] h-2.5 mt-3 overflow-hidden"
                        >
                          <div
                            className="h-full w-full bg-[#5A29E4] dark:border-y dark:border-r-2 dark:border-[#E2E8F0] forced-colors:border-r-2 forced-colors:border-[Highlight] dark:forced-colors:border-[Highlight] transition-transform duration-300 motion-reduce:transition-none"
                            style={{ transform: `translateX(-${100 - pct}%)` }}
                          />
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#64748B] flex items-center justify-between text-xs text-[#334155] dark:text-[#CBD5E1]">
                        <span className="font-mono tabular-telemetry">{enrolled.lessons_count} lecciones</span>
                        <span className="text-[#5A29E4] dark:text-[#E2E8F0] font-bold flex items-center gap-1">
                          {enrolled.is_completed ? "Ver Certificado" : "Continuar"}
                          <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        </span>
                      </div>
                    </Link>
                  )
                })}
              </div>
            </section>
          )}

          {/* Catalog Section */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Catálogo Técnico KROVAL
              </h2>
              {!isLoading && (
                <span className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                  {filteredCourses.length} resultado{filteredCourses.length === 1 ? "" : "s"}
                </span>
              )}
            </div>

            {/* Catalog Controls */}
            <div className="space-y-4">
              <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                <search className="relative flex-1 max-w-md">
                  <label htmlFor="escuela-search" className="sr-only">
                    Buscar cursos técnicos
                  </label>
                  <Search
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#334155] dark:text-[#CBD5E1] pointer-events-none"
                    aria-hidden="true"
                  />
                  <Input
                    id="escuela-search"
                    type="search"
                    placeholder="Buscar curso, tecnología o relé..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10 text-base md:text-sm rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
                  />
                </search>

                <Button
                  type="button"
                  variant={onlyRequired ? "default" : "outline"}
                  size="sm"
                  aria-pressed={onlyRequired}
                  onClick={() => setOnlyRequired(!onlyRequired)}
                  className="rounded-[2px] text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
                >
                  <Star className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Solo Certificación KROVAL
                </Button>
              </div>

              {/* Category Filter Pills — single scrollable row */}
              <div
                role="group"
                aria-label="Filtrar cursos por categoría"
                className="flex items-center gap-2 overflow-x-auto flex-nowrap pb-2"
              >
                <button
                  type="button"
                  aria-pressed={selectedCategory === "all"}
                  onClick={() => setSelectedCategory("all")}
                  className={`px-3.5 py-2 rounded-[2px] border text-xs font-mono font-bold uppercase tracking-[0.08em] transition-colors motion-reduce:transition-none whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                    selectedCategory === "all"
                      ? "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[#E2E8F0]"
                      : "bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B]"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Todos los Cursos
                </button>

                {Object.entries(CATEGORY_CONFIG).map(([catKey, config]) => {
                  const IconComponent = config.icon
                  const isActive = selectedCategory === catKey
                  return (
                    <button
                      type="button"
                      key={catKey}
                      aria-pressed={isActive}
                      onClick={() => setSelectedCategory(catKey)}
                      className={`px-3.5 py-2 rounded-[2px] border text-xs font-mono font-bold uppercase tracking-[0.08em] transition-colors motion-reduce:transition-none whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                        isActive
                          ? "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[#E2E8F0]"
                          : "bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B]"
                      }`}
                    >
                      <IconComponent className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      {config.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Courses Grid */}
            {isLoading ? (
              <div>
                <div role="status" aria-live="polite" className="sr-only">
                  Cargando catálogo de KROVAL Academia...
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div
                      key={n}
                      className="h-80 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-5 flex flex-col justify-between"
                    >
                      <div className="h-36 bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B]" />
                      <div className="space-y-2">
                        <div className="h-4 w-3/4 bg-[#E8ECF4] dark:bg-[#121317]" />
                        <div className="h-3 w-full bg-[#E8ECF4] dark:bg-[#121317]" />
                      </div>
                      <div className="h-9 w-28 bg-[#E8ECF4] dark:bg-[#121317] self-end" />
                    </div>
                  ))}
                </div>
              </div>
            ) : filteredCourses.length === 0 ? (
              <div className="text-center py-14 bg-[#FFFFFF] dark:bg-[#16181D] rounded-[2px] border border-[#64748B] p-8 space-y-3">
                <Filter className="w-10 h-10 text-[#334155] dark:text-[#CBD5E1] mx-auto" aria-hidden="true" />
                <h3 className="text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  No se encontraron cursos con estos filtros
                </h3>
                <p className="text-sm text-[#334155] dark:text-[#CBD5E1] max-w-sm mx-auto">
                  Prueba limpiar la búsqueda o seleccionar otra categoría técnica.
                </p>
                <div className="pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSelectedCategory("all")
                      setSearchQuery("")
                      setOnlyRequired(false)
                    }}
                    className="rounded-[2px] whitespace-normal text-center h-auto min-h-10 py-2"
                  >
                    Restablecer Filtros
                  </Button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredCourses.map((course, idx) => {
                  const catLabel = CATEGORY_CONFIG[course.category]?.label || course.category
                  const diff = DIFFICULTY_MAP[course.difficulty] || {
                    label: course.difficulty,
                    variant: "secondary" as const,
                  }

                  return (
                    <motion.article
                      key={course.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { duration: 0.25, delay: Math.min(idx * 0.04, 0.24) }
                      }
                      className="group bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] overflow-hidden flex flex-col justify-between"
                    >
                      <div>
                        {/* Thumbnail */}
                        <div className="relative aspect-video w-full overflow-hidden bg-[#E8ECF4] dark:bg-[#121317] border-b border-[#64748B]">
                          <CourseCardImage
                            thumbnailUrl={course.thumbnail_url}
                            title={course.title}
                            category={course.category}
                          />

                          {/* Top Badges */}
                          <div className="p-2.5 flex flex-wrap items-center justify-between gap-2 absolute top-0 left-0 right-0">
                            <Badge variant="secondary">{catLabel}</Badge>
                            <Badge variant={diff.variant}>{diff.label}</Badge>
                          </div>

                          {/* Required Tag */}
                          {course.is_required_for_technicians && (
                            <div className="absolute bottom-2.5 left-2.5">
                              <Badge variant="amber">
                                <Star className="w-3 h-3" aria-hidden="true" /> Requisito Oficial
                              </Badge>
                            </div>
                          )}
                        </div>

                        {/* Content */}
                        <div className="p-5 space-y-3">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              {course.estimated_hours}h estimadas
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="flex items-center gap-1">
                              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              {course.lessons_count} lecciones
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#5A29E4] dark:text-[#E2E8F0] font-bold flex items-center gap-1">
                              <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />+
                              {course.rank_points_reward} pts
                            </span>
                          </div>

                          <h3 className="text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] group-hover:text-[#5A29E4] dark:group-hover:text-[#FFFFFF] transition-colors motion-reduce:transition-none leading-snug">
                            {course.title}
                          </h3>

                          <p className="text-[#334155] dark:text-[#CBD5E1] text-xs line-clamp-2 leading-relaxed">
                            {course.description ||
                              "Procedimientos técnicos de nivel profesional con el estándar de calidad KROVAL."}
                          </p>

                          {course.badge_name && (
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[11px] text-[#0B0B0D] dark:text-[#E2E8F0] font-mono font-semibold">
                              <Award className="w-3 h-3 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                              Insignia: {course.badge_name}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Bottom Pricing & Action */}
                      <div className="p-5 pt-4 border-t border-[#64748B] flex flex-wrap items-center justify-between gap-3">
                        <div>
                          {course.is_paid ? (
                            <div>
                              <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] block">
                                Inversión
                              </span>
                              <span className="text-sm font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                                ${course.price.toLocaleString("es-CO")} COP
                              </span>
                            </div>
                          ) : (
                            <div>
                              <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] block">
                                Acceso
                              </span>
                              <span className="text-sm font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                Gratuito
                              </span>
                            </div>
                          )}
                        </div>

                        <Button
                          asChild
                          size="sm"
                          className="rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-10 py-2"
                        >
                          <Link
                            href={`/escuela/${course.slug}`}
                            aria-label={`${course.is_enrolled ? "Continuar" : "Ver Curso"}: ${course.title}`}
                          >
                            {course.is_enrolled ? "Continuar" : "Ver Curso"}
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          </Link>
                        </Button>
                      </div>
                    </motion.article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </ProtectedRoute>
  )
}
