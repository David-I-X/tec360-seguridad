"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import {
  GraduationCap,
  ArrowLeft,
  Clock,
  BookOpen,
  Award,
  CheckCircle2,
  PlayCircle,
  Lock,
  Star,
  Download,
  ChevronRight,
  AlertTriangle,
} from "lucide-react"
import api from "@/lib/api"
import { ProtectedRoute } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface LessonItem {
  id: string
  course_id: string
  title: string
  slug: string
  video_duration_seconds: number
  sort_order: number
  is_free_preview: boolean
  is_completed: boolean
}

interface CourseDetail {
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
  lessons: LessonItem[]
  is_enrolled: boolean
  enrollment_status?: string
  progress_pct: number
  completed_lessons: number
  quiz_passed: boolean
  certificate_code?: string
}

const CATEGORY_NAMES: Record<string, string> = {
  dashcam: "Dashcams HD",
  gps_alarmas: "GPS y Alarmas",
  basicos: "Fundamentos",
  mecanica_basica: "Mecánica y Redes",
  proveedor: "Por Proveedor",
}

const DIFFICULTY_LABELS: Record<string, string> = {
  beginner: "Principiante",
  intermediate: "Intermedio",
  advanced: "Avanzado",
}

function DetailCourseImage({
  thumbnailUrl,
  title,
  category,
}: {
  thumbnailUrl?: string
  title: string
  category: string
}) {
  const [hasError, setHasError] = useState(false)

  if (!thumbnailUrl || hasError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#E8ECF4] dark:bg-[#121317] p-4 text-center">
        <GraduationCap className="w-10 h-10 text-[#5A29E4] dark:text-[#E2E8F0] mb-1.5" aria-hidden="true" />
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
          {CATEGORY_NAMES[category] || "KROVAL Academia"}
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
      className="w-full h-full object-cover"
    />
  )
}

export default function CourseDetailPage() {
  const params = useParams()
  const slug = params?.slug as string

  const [course, setCourse] = useState<CourseDetail | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isEnrolling, setIsEnrolling] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [enrollError, setEnrollError] = useState<string | null>(null)

  useEffect(() => {
    async function loadCourseDetail() {
      if (!slug) return
      try {
        setIsLoading(true)
        setErrorMsg(null)
        const res = await api.courses.getDetail(slug)
        setCourse(res.data)
      } catch (err: unknown) {
        console.error("Error al cargar detalle del curso:", err)
        setErrorMsg("No se pudo cargar la información del curso.")
      } finally {
        setIsLoading(false)
      }
    }
    loadCourseDetail()
  }, [slug])

  const handleEnroll = async () => {
    if (!course) return
    try {
      setIsEnrolling(true)
      setEnrollError(null)
      await api.courses.enroll(course.slug)
      const res = await api.courses.getDetail(course.slug)
      setCourse(res.data)
    } catch (err: unknown) {
      console.error("Error al inscribirse:", err)
      setEnrollError("No se pudo completar la inscripción. Intenta nuevamente.")
    } finally {
      setIsEnrolling(false)
    }
  }

  const allLessonsCompleted = course
    ? course.lessons.length > 0 && course.completed_lessons >= course.lessons.length
    : false

  if (isLoading) {
    return (
      <ProtectedRoute>
        <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 md:px-8">
          <h1 className="sr-only">Cargando curso KROVAL Academia</h1>
          <div role="status" aria-live="polite" className="sr-only">
            Cargando detalles del curso...
          </div>
          <div className="max-w-5xl mx-auto space-y-6">
            <div className="h-6 w-48 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
            <div className="h-72 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
            <div className="h-80 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
          </div>
        </main>
      </ProtectedRoute>
    )
  }

  if (!course || errorMsg) {
    return (
      <ProtectedRoute>
        <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 text-center">
          <div className="max-w-md mx-auto py-16 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-8 space-y-4">
            <AlertTriangle className="w-10 h-10 text-[#0B0B0D] dark:text-[#E9A100] mx-auto" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">Curso no encontrado</h1>
            <p className="text-[#334155] dark:text-[#CBD5E1] text-sm">
              {errorMsg || "El curso solicitado no existe o fue deshabilitado."}
            </p>
            <Button
              asChild
              variant="outline"
              className="rounded-[2px] whitespace-normal text-center h-auto min-h-10 py-2"
            >
              <Link href="/escuela">
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                Volver al Catálogo
              </Link>
            </Button>
          </div>
        </main>
      </ProtectedRoute>
    )
  }

  const progressPct = Math.min(100, Math.max(0, Math.round(course.progress_pct)))

  return (
    <ProtectedRoute>
      <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-24 px-4 md:px-8">
        <div className="max-w-5xl mx-auto space-y-8">
          {/* Breadcrumb */}
          <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-2 text-xs text-[#334155] dark:text-[#CBD5E1]">
            <Link
              href="/escuela"
              className="hover:text-[#5A29E4] dark:hover:text-[#FFFFFF] transition-colors motion-reduce:transition-none flex items-center gap-1 font-bold text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              KROVAL Academia
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#334155] dark:text-[#CBD5E1] truncate">{course.title}</span>
          </nav>

          {/* Hero Banner Card */}
          <section className="rounded-[2px] p-6 md:p-10 border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D]">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
              {/* Left Details */}
              <div className="md:col-span-2 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default">
                    {CATEGORY_NAMES[course.category] || course.category}
                  </Badge>
                  <Badge variant="secondary">
                    {DIFFICULTY_LABELS[course.difficulty] || course.difficulty}
                  </Badge>
                  {course.is_required_for_technicians && (
                    <Badge variant="amber">
                      <Star className="w-3 h-3" aria-hidden="true" /> Requisito Oficial
                    </Badge>
                  )}
                </div>

                <h1 className="text-2xl md:text-4xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] leading-tight">
                  {course.title}
                </h1>

                {course.description && (
                  <p className="text-[#334155] dark:text-[#CBD5E1] text-sm md:text-base leading-relaxed">
                    {course.description}
                  </p>
                )}

                {/* Metadata Pills */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry pt-2">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {course.estimated_hours} horas estimadas
                  </span>
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                    {course.lessons.length} lecciones prácticas
                  </span>
                  <span className="flex items-center gap-1.5 text-[#5A29E4] dark:text-[#E2E8F0] font-bold">
                    <Award className="w-4 h-4 shrink-0" aria-hidden="true" />+{course.rank_points_reward} puntos de rango
                  </span>
                </div>

                {/* Progress if Enrolled */}
                {course.is_enrolled && (
                  <div className="pt-4 border-t border-[#64748B] space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-[#334155] dark:text-[#CBD5E1]">Progreso del programa:</span>
                      <span className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                        {progressPct}% completado
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={progressPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`Progreso del curso ${course.title}: ${progressPct}%`}
                      className="w-full bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] h-2.5 overflow-hidden"
                    >
                      <div
                        className="h-full w-full bg-[#5A29E4] dark:border-y dark:border-r-2 dark:border-[#E2E8F0] forced-colors:border-r-2 forced-colors:border-[Highlight] dark:forced-colors:border-[Highlight] transition-transform duration-300 motion-reduce:transition-none"
                        style={{ transform: `translateX(-${100 - progressPct}%)` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Right Action / Thumbnail Card */}
              <div className="bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] rounded-[2px] p-5 text-center space-y-5">
                <div className="rounded-[2px] overflow-hidden aspect-video w-full bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]">
                  <DetailCourseImage
                    thumbnailUrl={course.thumbnail_url}
                    title={course.title}
                    category={course.category}
                  />
                </div>

                <div>
                  <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] block font-bold">
                    Acceso
                  </span>
                  {course.is_paid ? (
                    <span className="text-2xl font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                      ${course.price.toLocaleString("es-CO")} COP
                    </span>
                  ) : (
                    <span className="text-2xl font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      100% Gratuito
                    </span>
                  )}
                </div>

                {enrollError && (
                  <div
                    role="alert"
                    className="text-left border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] bg-[#FFFFFF] dark:bg-[#16181D] p-3 text-xs text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    {enrollError}
                  </div>
                )}

                {!course.is_enrolled ? (
                  <Button
                    type="button"
                    onClick={handleEnroll}
                    disabled={isEnrolling}
                    className="w-full rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    {isEnrolling ? "Inscribiendo..." : "Inscribirme al Curso"}
                  </Button>
                ) : course.lessons.length > 0 ? (
                  <Button
                    asChild
                    className="w-full rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    <Link href={`/escuela/${course.slug}/leccion/${course.lessons[0].slug}`}>
                      <PlayCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Continuar Aula Virtual
                    </Link>
                  </Button>
                ) : null}

                <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                  Acceso 24/7 en plataforma web y app móvil KROVAL.
                </p>
              </div>
            </div>
          </section>

          {/* Temario / Syllabus */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                Temario de Formación Técnica ({course.lessons.length} lecciones)
              </h2>
            </div>

            <div className="space-y-3">
              {course.lessons.map((lesson, idx) => {
                const isLocked = course.is_paid && !course.is_enrolled && !lesson.is_free_preview

                return (
                  <div
                    key={lesson.id}
                    className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-[2px] border border-[#64748B] transition-colors motion-reduce:transition-none ${
                      lesson.is_completed
                        ? "bg-[#FFFFFF] dark:bg-[#16181D] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                        : "bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317]"
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-[2px] flex items-center justify-center font-mono text-xs font-bold shrink-0 border ${
                          lesson.is_completed
                            ? "bg-[#5A29E4] text-[#FFFFFF] border-[#0B0B0D] dark:border-[#E2E8F0]"
                            : "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B]"
                        }`}
                      >
                        {lesson.is_completed ? (
                          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          idx + 1
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-bold text-sm text-[#0B0B0D] dark:text-[#E2E8F0]">
                            {lesson.title}
                          </h3>
                          {lesson.is_free_preview && !course.is_enrolled && (
                            <Badge variant="secondary">Vista Gratuita</Badge>
                          )}
                        </div>
                        <span className="text-xs text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry flex items-center gap-1 mt-1">
                          <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                          {Math.round(lesson.video_duration_seconds / 60)} min de duración
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isLocked ? (
                        <span className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1] flex items-center gap-1.5 font-semibold px-3 py-2 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] rounded-[2px]">
                          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Bloqueado
                        </span>
                      ) : (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="w-full sm:w-auto rounded-[2px] text-xs font-bold whitespace-normal text-center h-auto min-h-10 py-2"
                        >
                          <Link
                            href={`/escuela/${course.slug}/leccion/${lesson.slug}`}
                            aria-label={`${lesson.is_completed ? "Repasar" : "Ver Lección"}: ${lesson.title}`}
                          >
                            {lesson.is_completed ? "Repasar" : "Ver Lección"}
                            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          {/* Final Certification Exam Card */}
          <section className="rounded-[2px] p-6 md:p-8 border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] bg-[#FFFFFF] dark:bg-[#16181D]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#5A29E4] dark:text-[#E2E8F0]">
                  <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Certificación Oficial · 100% Requerido
                </div>
                <h2 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  Examen de Evaluación Técnica
                </h2>
                <p className="text-xs md:text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                  Para emitir tu certificado verificable y acreditar{" "}
                  <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] font-mono">
                    +{course.rank_points_reward} puntos
                  </strong>{" "}
                  en tu perfil, debes responder correctamente el 100% del cuestionario.
                </p>
              </div>

              <div className="shrink-0">
                {course.quiz_passed ? (
                  <div className="space-y-2.5 md:text-right">
                    <Badge variant="default">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Aprobado al 100%
                    </Badge>
                    {course.certificate_code && (
                      <p className="text-xs text-[#334155] dark:text-[#CBD5E1] font-mono">
                        Cód: {course.certificate_code}
                      </p>
                    )}
                    {course.certificate_code && (
                      <div className="flex md:justify-end pt-1">
                        <Button
                          asChild
                          size="sm"
                          className="w-full sm:w-auto rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                        >
                          <a
                            href={api.courses.getCertificateDownloadUrl(course.certificate_code)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                            Descargar Certificado PDF
                          </a>
                        </Button>
                      </div>
                    )}
                  </div>
                ) : allLessonsCompleted ? (
                  <Button
                    asChild
                    className="w-full md:w-auto rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    <Link href={`/escuela/${course.slug}/quiz`}>
                      <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Iniciar Examen de Certificación
                    </Link>
                  </Button>
                ) : (
                  <div className="md:text-right space-y-2">
                    <span className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1] block tabular-telemetry">
                      {course.completed_lessons} de {course.lessons.length} lecciones vistas
                    </span>
                    <Button
                      type="button"
                      disabled
                      variant="outline"
                      className="w-full md:w-auto rounded-[2px] whitespace-normal text-center h-auto min-h-11 py-2.5"
                    >
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Completa las lecciones primero
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>
    </ProtectedRoute>
  )
}
