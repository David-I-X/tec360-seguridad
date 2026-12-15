"use client"

import { useState, useEffect, useMemo, useRef } from "react"
import { useParams, useRouter } from "next/navigation"
import Link from "next/link"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  BookOpen,
  Award,
  ChevronLeft,
  ChevronRight,
  Menu,
  AlertTriangle,
  FileText,
  Check,
  Tv,
} from "lucide-react"
import api from "@/lib/api"
import { ProtectedRoute } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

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
  category: string
  lessons: LessonItem[]
  progress_pct: number
  completed_lessons: number
  quiz_passed: boolean
  rank_points_reward: number
}

interface LessonDetailData {
  id: string
  course_id: string
  title: string
  slug: string
  content_markdown?: string | null
  video_url?: string | null
  video_duration_seconds: number
  sort_order: number
  is_free_preview: boolean
  is_completed: boolean
  next_lesson_slug?: string | null
  prev_lesson_slug?: string | null
}

function getEmbedUrl(url?: string | null): string | null {
  if (!url) return null
  let parsed: URL
  try {
    parsed = new URL(url.trim())
  } catch {
    return null
  }
  if (parsed.protocol !== "https:") return null

  const normalized = parsed.toString()
  const ytMatch = normalized.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
  )
  if (ytMatch && ytMatch[1]) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?rel=0&modestbranding=1`
  }
  const vimeoMatch = normalized.match(/vimeo\.com\/(?:video\/)?([0-9]+)/)
  if (vimeoMatch && vimeoMatch[1]) {
    return `https://player.vimeo.com/video/${vimeoMatch[1]}`
  }
  return normalized
}

function TechnicalGuideViewer({ content }: { content?: string | null }) {
  if (!content) {
    return (
      <div className="p-8 text-center text-[#334155] dark:text-[#CBD5E1] border border-[#64748B] rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317]">
        <FileText className="w-9 h-9 mx-auto mb-2 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
        <p className="text-sm">Esta lección se enfoca en el video instructivo superior.</p>
      </div>
    )
  }

  const lines = content.split("\n")
  const elements: React.ReactNode[] = []

  let listBuffer: { type: "bullet" | "number"; items: string[] } | null = null

  const flushList = (key: string) => {
    if (!listBuffer) return
    if (listBuffer.type === "bullet") {
      elements.push(
        <ul key={key} className="space-y-2.5 my-4">
          {listBuffer.items.map((item, idx) => {
            const hasColon = item.includes(":")
            const parts = hasColon ? item.split(":") : [item]
            const titlePart = parts[0].replace(/\*\*/g, "").trim()
            const bodyPart = parts.slice(1).join(":").trim()

            const isWarning =
              titlePart.toLowerCase().includes("prohibid") || titlePart.toLowerCase().includes("peligro")

            return (
              <li
                key={idx}
                className={`flex items-start gap-3 p-3.5 rounded-[2px] border border-[#64748B] ${
                  isWarning
                    ? "bg-[#E8ECF4] dark:bg-[#121317] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-[#0B0B0D] dark:text-[#E2E8F0]"
                    : "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]"
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {isWarning ? (
                    <AlertTriangle className="w-4 h-4 text-[#D91E36]" aria-hidden="true" />
                  ) : (
                    <div className="w-2 h-2 bg-[#5A29E4] mt-1.5" aria-hidden="true" />
                  )}
                </div>
                <div className="text-sm leading-relaxed">
                  {hasColon ? (
                    <>
                      <strong className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">{titlePart}:</strong>{" "}
                      <span className="text-[#334155] dark:text-[#CBD5E1]">{bodyPart}</span>
                    </>
                  ) : (
                    <span className="text-[#334155] dark:text-[#CBD5E1]">{item.replace(/\*\*/g, "")}</span>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )
    } else {
      elements.push(
        <ol key={key} className="space-y-3 my-4">
          {listBuffer.items.map((item, idx) => {
            const hasColon = item.includes(":")
            const parts = hasColon ? item.split(":") : [item]
            const titlePart = parts[0].replace(/\*\*/g, "").trim()
            const bodyPart = parts.slice(1).join(":").trim()

            return (
              <li
                key={idx}
                className="flex items-start gap-3.5 p-4 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                <span className="flex items-center justify-center w-6 h-6 rounded-[2px] bg-[#5A29E4] text-[#FFFFFF] font-mono text-xs font-bold shrink-0 border border-[#0B0B0D] dark:border-[#E2E8F0]">
                  {idx + 1}
                </span>
                <div className="text-sm leading-relaxed">
                  {hasColon ? (
                    <>
                      <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] font-bold block mb-0.5">
                        {titlePart}
                      </strong>
                      <span className="text-[#334155] dark:text-[#CBD5E1]">{bodyPart}</span>
                    </>
                  ) : (
                    <span className="text-[#334155] dark:text-[#CBD5E1]">{item.replace(/\*\*/g, "")}</span>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )
    }
    listBuffer = null
  }

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim()
    if (!rawLine) {
      if (listBuffer) flushList(`list-${i}`)
      continue
    }

    if (rawLine.startsWith("### ")) {
      if (listBuffer) flushList(`list-before-h3-${i}`)
      elements.push(
        <div key={`h3-${i}`} className="mt-8 mb-4 pt-4 border-t border-[#64748B] first:mt-0 first:pt-0 first:border-0">
          <h3 className="text-lg md:text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2.5">
            <span className="w-1 h-5 bg-[#5A29E4] shrink-0" aria-hidden="true" />
            {rawLine.replace("### ", "")}
          </h3>
        </div>
      )
      continue
    }

    if (rawLine.startsWith("#### ")) {
      if (listBuffer) flushList(`list-before-h4-${i}`)
      elements.push(
        <h4
          key={`h4-${i}`}
          className="text-base font-bold text-[#5A29E4] dark:text-[#E2E8F0] mt-6 mb-3 flex items-center gap-2"
        >
          <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          {rawLine.replace("#### ", "")}
        </h4>
      )
      continue
    }

    if (rawLine.startsWith("- ")) {
      const itemText = rawLine.replace("- ", "")
      if (!listBuffer || listBuffer.type !== "bullet") {
        if (listBuffer) flushList(`list-switch-${i}`)
        listBuffer = { type: "bullet", items: [] }
      }
      listBuffer.items.push(itemText)
      continue
    }

    const numMatch = rawLine.match(/^([0-9]+)\.\s+(.*)/)
    if (numMatch) {
      const itemText = numMatch[2]
      if (!listBuffer || listBuffer.type !== "number") {
        if (listBuffer) flushList(`list-switch-${i}`)
        listBuffer = { type: "number", items: [] }
      }
      listBuffer.items.push(itemText)
      continue
    }

    if (listBuffer) flushList(`list-end-${i}`)
    elements.push(
      <p key={`p-${i}`} className="text-[#334155] dark:text-[#CBD5E1] text-sm md:text-base leading-relaxed my-3">
        {rawLine}
      </p>
    )
  }

  if (listBuffer) flushList("list-final")

  return <div className="space-y-2">{elements}</div>
}

function SyllabusPanel({
  course,
  lessonSlug,
  allLessonsCompleted,
  onNavigate,
}: {
  course: CourseDetail
  lessonSlug: string
  allLessonsCompleted: boolean
  onNavigate?: () => void
}) {
  const progressPct = Math.min(100, Math.max(0, Math.round(course.progress_pct)))

  return (
    <div className="space-y-5">
      {/* Progress Mini Card */}
      <div className="space-y-2 bg-[#E8ECF4] dark:bg-[#121317] p-3.5 rounded-[2px] border border-[#64748B]">
        <div className="flex justify-between text-xs">
          <span className="text-[#334155] dark:text-[#CBD5E1]">Progreso actual:</span>
          <span className="font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {progressPct}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Progreso del curso: ${progressPct}%`}
          className="w-full bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] h-2.5 overflow-hidden"
        >
          <div
            className="h-full w-full bg-[#5A29E4] dark:border-y dark:border-r-2 dark:border-[#E2E8F0] forced-colors:border-r-2 forced-colors:border-[Highlight] dark:forced-colors:border-[Highlight] transition-transform duration-300 motion-reduce:transition-none"
            style={{ transform: `translateX(-${100 - progressPct}%)` }}
          />
        </div>
        <div className="flex justify-between font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry pt-0.5">
          <span>{course.completed_lessons} completadas</span>
          <span>{Math.max(0, course.lessons.length - course.completed_lessons)} restantes</span>
        </div>
      </div>

      {/* Lesson List */}
      <nav aria-label="Lista de lecciones" className="space-y-2">
        {course.lessons.map((item, idx) => {
          const isActive = item.slug === lessonSlug

          return (
            <Link
              key={item.id}
              href={`/escuela/${course.slug}/leccion/${item.slug}`}
              aria-current={isActive ? "page" : undefined}
              onClick={onNavigate}
              className={`flex items-start gap-3 p-3 rounded-[2px] border border-[#64748B] transition-colors motion-reduce:transition-none text-xs focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                isActive
                  ? "bg-[#E8ECF4] dark:bg-[#121317] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-[#0B0B0D] dark:text-[#E2E8F0]"
                  : "bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] text-[#334155] dark:text-[#CBD5E1]"
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {item.is_completed ? (
                  <div className="w-5 h-5 rounded-[2px] bg-[#5A29E4] text-[#FFFFFF] flex items-center justify-center border border-[#0B0B0D] dark:border-[#E2E8F0]">
                    <Check className="w-3 h-3" aria-hidden="true" />
                  </div>
                ) : (
                  <div
                    className={`w-5 h-5 rounded-[2px] flex items-center justify-center font-mono font-bold text-[10px] border ${
                      isActive
                        ? "bg-[#0B0B0D] dark:bg-[#E2E8F0] text-[#FFFFFF] dark:text-[#0B0B0D] border-[#0B0B0D] dark:border-[#E2E8F0]"
                        : "bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#64748B]"
                    }`}
                  >
                    {idx + 1}
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-0.5">
                <p
                  className={`font-bold line-clamp-2 ${
                    isActive ? "text-[#0B0B0D] dark:text-[#FFFFFF]" : "text-[#0B0B0D] dark:text-[#E2E8F0]"
                  }`}
                >
                  {item.title}
                </p>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                  <span>{Math.round(item.video_duration_seconds / 60)} min</span>
                  {item.is_free_preview && (
                    <span className="font-bold text-[#5A29E4] dark:text-[#E2E8F0]">Gratis</span>
                  )}
                </div>
              </div>
            </Link>
          )
        })}
      </nav>

      {/* Bottom Certification Exam CTA */}
      <div className="pt-3 border-t border-[#64748B]">
        {course.quiz_passed || allLessonsCompleted ? (
          <Button
            asChild
            variant={course.quiz_passed ? "outline" : "default"}
            className="w-full rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
          >
            <Link href={`/escuela/${course.slug}/quiz`} onClick={onNavigate}>
              <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
              {course.quiz_passed ? "Certificado Aprobado (100%)" : "Presentar Examen (100%)"}
            </Link>
          </Button>
        ) : (
          <div className="p-3.5 rounded-[2px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-center space-y-1">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
              <Award className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <span>Examen de Certificación (100%)</span>
            </div>
            <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry">
              Completa las lecciones para desbloquear +{course.rank_points_reward} pts
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

export default function AulaVirtualPage() {
  const params = useParams()
  const router = useRouter()
  const shouldReduceMotion = useReducedMotion()
  const slug = params?.slug as string
  const lessonSlug = params?.lessonSlug as string

  const [course, setCourse] = useState<CourseDetail | null>(null)
  const [lesson, setLesson] = useState<LessonDetailData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isCompleting, setIsCompleting] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [completionSuccess, setCompletionSuccess] = useState(false)
  const [completeError, setCompleteError] = useState<string | null>(null)
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    return () => {
      if (navTimerRef.current) {
        clearTimeout(navTimerRef.current)
      }
    }
  }, [])

  useEffect(() => {
    async function loadData() {
      if (!slug || !lessonSlug) return
      try {
        setIsLoading(true)
        setCompletionSuccess(false)
        setCompleteError(null)
        const [cRes, lRes] = await Promise.all([
          api.courses.getDetail(slug),
          api.courses.getLesson(slug, lessonSlug),
        ])
        setCourse(cRes.data)
        setLesson(lRes.data)
      } catch (err: unknown) {
        console.error("Error al cargar lección:", err)
      } finally {
        setIsLoading(false)
      }
    }
    loadData()
  }, [slug, lessonSlug])

  const handleCompleteLesson = async () => {
    if (!lesson || !course) return
    try {
      setIsCompleting(true)
      setCompleteError(null)
      await api.courses.completeLesson(course.slug, lesson.id)

      setLesson((prev) => (prev ? { ...prev, is_completed: true } : null))
      setCompletionSuccess(true)

      const cRes = await api.courses.getDetail(course.slug)
      setCourse(cRes.data)

      if (lesson.next_lesson_slug) {
        const nextSlug = lesson.next_lesson_slug
        navTimerRef.current = setTimeout(() => {
          router.push(`/escuela/${course.slug}/leccion/${nextSlug}`)
        }, 1200)
      }
    } catch (err: unknown) {
      console.error("Error completando lección:", err)
      setCompleteError("No se pudo registrar el avance de la lección. Intenta nuevamente.")
    } finally {
      setIsCompleting(false)
    }
  }

  const allLessonsCompleted = useMemo(() => {
    if (!course) return false
    return course.completed_lessons >= course.lessons.length && course.lessons.length > 0
  }, [course])

  if (isLoading) {
    return (
      <ProtectedRoute>
        <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 md:px-8">
          <h1 className="sr-only">Cargando lección KROVAL Academia</h1>
          <div role="status" aria-live="polite" className="sr-only">
            Cargando lección...
          </div>
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 space-y-6">
              <div className="aspect-video bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
              <div className="h-8 w-2/3 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
              <div className="h-40 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
            </div>
            <div className="hidden lg:block h-96 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
          </div>
        </main>
      </ProtectedRoute>
    )
  }

  if (!course || !lesson) {
    return (
      <ProtectedRoute>
        <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 text-center">
          <div className="max-w-md mx-auto py-16 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-8 space-y-4">
            <AlertTriangle className="w-10 h-10 text-[#0B0B0D] dark:text-[#E9A100] mx-auto" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">Lección no disponible</h1>
            <p className="text-[#334155] dark:text-[#CBD5E1] text-sm">
              La lección solicitada no existe o requiere inscripción previa en el curso.
            </p>
            <Button
              asChild
              variant="outline"
              className="rounded-[2px] whitespace-normal text-center h-auto min-h-10 py-2"
            >
              <Link href={`/escuela/${slug}`}>
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                Volver al Curso
              </Link>
            </Button>
          </div>
        </main>
      </ProtectedRoute>
    )
  }

  const embedUrl = getEmbedUrl(lesson.video_url)

  return (
    <ProtectedRoute>
      <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 md:px-8">
        <div className="max-w-7xl mx-auto space-y-6">
          {/* Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#64748B]">
            <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-2 text-xs md:text-sm text-[#334155] dark:text-[#CBD5E1] min-w-0">
              <Link
                href={`/escuela/${course.slug}`}
                className="hover:text-[#5A29E4] dark:hover:text-[#FFFFFF] transition-colors motion-reduce:transition-none flex items-center gap-1 font-bold text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{course.title}</span>
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-[#334155] dark:text-[#CBD5E1] font-medium truncate">{lesson.title}</span>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              {/* Mobile Sheet Drawer */}
              <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="lg:hidden rounded-[2px] gap-1.5 text-xs font-bold"
                  >
                    <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Temario</span>
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  className="w-[90vw] sm:!max-w-md p-0 gap-0 flex flex-col bg-[#FFFFFF] dark:bg-[#16181D] border-l border-[#64748B] overscroll-contain"
                >
                  <SheetHeader className="p-4 pr-14 border-b border-[#64748B] shrink-0">
                    <SheetTitle className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Temario del Curso
                    </SheetTitle>
                    <SheetDescription className="font-mono text-[11px] tabular-telemetry">
                      {course.lessons.length} lecciones en total
                    </SheetDescription>
                  </SheetHeader>
                  <div className="p-4 overflow-y-auto overscroll-contain flex-1">
                    <SyllabusPanel
                      course={course}
                      lessonSlug={lessonSlug}
                      allLessonsCompleted={allLessonsCompleted}
                      onNavigate={() => setSidebarOpen(false)}
                    />
                  </div>
                </SheetContent>
              </Sheet>

              <Badge variant="secondary" className="hidden sm:inline-flex tabular-telemetry">
                {Math.min(100, Math.max(0, Math.round(course.progress_pct)))}% completado
              </Badge>
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left / Main Stage (8 cols) */}
            <div className="lg:col-span-8 space-y-6 min-w-0">
              {/* Video Player & Lesson Header Card */}
              <div className="rounded-[2px] overflow-hidden border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D]">
                <div className="relative aspect-video w-full bg-[#0B0B0D] flex items-center justify-center border-b border-[#64748B]">
                  {embedUrl ? (
                    <iframe
                      src={embedUrl}
                      title={`Video de la lección: ${lesson.title}`}
                      sandbox="allow-scripts allow-same-origin allow-presentation"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center p-8 text-center space-y-3 text-[#E2E8F0]">
                      <div className="w-14 h-14 rounded-[2px] bg-[#16181D] border border-[#64748B] flex items-center justify-center text-[#E2E8F0]">
                        <Tv className="w-7 h-7" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-bold text-[#E2E8F0] text-base">Guía Práctica sin Video</p>
                        <p className="text-xs text-[#CBD5E1] mt-1 max-w-sm">
                          Esta lección es un procedimiento técnico documental. Lee la guía detallada a continuación.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Lesson Header & Complete Action Bar */}
                <div className="p-6 md:p-8 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">Lección #{lesson.sort_order}</Badge>
                        {lesson.is_completed && (
                          <Badge variant="default">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> Completada
                          </Badge>
                        )}
                      </div>
                      <h1 className="text-xl md:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] leading-tight">
                        {lesson.title}
                      </h1>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry pt-0.5">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {Math.round(lesson.video_duration_seconds / 60)} minutos
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>KROVAL Academia</span>
                      </div>
                    </div>

                    {/* Complete Button */}
                    <div className="shrink-0">
                      <Button
                        type="button"
                        onClick={handleCompleteLesson}
                        disabled={isCompleting || lesson.is_completed}
                        variant={lesson.is_completed ? "outline" : "default"}
                        className="w-full md:w-auto rounded-[2px] font-bold text-xs md:text-sm px-5 whitespace-normal text-center h-auto min-h-11 py-2.5"
                      >
                        {isCompleting ? (
                          "Guardando..."
                        ) : lesson.is_completed ? (
                          <>
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                            Lección Completada
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            Marcar como Completada
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  {completeError && (
                    <div
                      role="alert"
                      className="p-3 rounded-[2px] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] bg-[#E8ECF4] dark:bg-[#121317] text-xs text-[#0B0B0D] dark:text-[#E2E8F0]"
                    >
                      {completeError}
                    </div>
                  )}

                  <AnimatePresence>
                    {completionSuccess && (
                      <motion.div
                        role="status"
                        aria-live="polite"
                        initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                        transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
                        className="p-3 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-xs flex flex-wrap items-center justify-between gap-2 text-[#0B0B0D] dark:text-[#E2E8F0]"
                      >
                        <span className="flex items-center gap-2 font-semibold">
                          <CheckCircle2 className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                          Progreso guardado.{" "}
                          {lesson.next_lesson_slug
                            ? "Cargando siguiente lección..."
                            : "Completaste el temario del curso."}
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* Technical Guide Document Card */}
              <section className="rounded-[2px] border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-6 md:p-8 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#64748B] pb-4">
                  <h2 className="flex items-center gap-2 text-[#0B0B0D] dark:text-[#E2E8F0] font-bold text-base md:text-lg">
                    <FileText className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    <span>Procedimiento y Ficha Técnica de Instalación</span>
                  </h2>
                  <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] font-bold">
                    Norma Técnica KROVAL
                  </span>
                </div>

                <TechnicalGuideViewer content={lesson.content_markdown} />
              </section>

              {/* Bottom Lesson Navigation Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-[#64748B]">
                {lesson.prev_lesson_slug ? (
                  <Button
                    asChild
                    variant="outline"
                    size="sm"
                    className="rounded-[2px] whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    <Link href={`/escuela/${course.slug}/leccion/${lesson.prev_lesson_slug}`}>
                      <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Lección Anterior
                    </Link>
                  </Button>
                ) : (
                  <div className="hidden sm:block" />
                )}

                {lesson.next_lesson_slug ? (
                  <Button
                    asChild
                    size="sm"
                    className="rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    <Link href={`/escuela/${course.slug}/leccion/${lesson.next_lesson_slug}`}>
                      Siguiente Lección
                      <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </Button>
                ) : (
                  <Button
                    asChild
                    size="sm"
                    className="rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    <Link href={`/escuela/${course.slug}/quiz`}>
                      <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Presentar Examen de Certificación
                    </Link>
                  </Button>
                )}
              </div>
            </div>

            {/* Right / Desktop Sticky Syllabus Sidebar */}
            <aside aria-label="Temario del curso" className="hidden lg:block lg:col-span-4 lg:sticky lg:top-28">
              <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] p-5 space-y-5">
                <div className="flex items-center gap-2 pb-3 border-b border-[#64748B]">
                  <BookOpen className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  <div>
                    <h2 className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] text-sm">Temario del Curso</h2>
                    <p className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                      {course.lessons.length} lecciones en total
                    </p>
                  </div>
                </div>

                <SyllabusPanel
                  course={course}
                  lessonSlug={lessonSlug}
                  allLessonsCompleted={allLessonsCompleted}
                />
              </div>
            </aside>
          </div>
        </div>
      </main>
    </ProtectedRoute>
  )
}
