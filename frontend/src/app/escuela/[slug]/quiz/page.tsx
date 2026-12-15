"use client"

import { useState, useEffect } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import {
  Award,
  ArrowLeft,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Download,
  ShieldCheck,
  ExternalLink,
  BookOpen,
  Copy,
  Check,
} from "lucide-react"
import api from "@/lib/api"
import { ProtectedRoute } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface Question {
  id: string
  question_text: string
  options: string[]
  sort_order: number
}

interface CourseDetail {
  id: string
  title: string
  slug: string
  category: string
  rank_points_reward: number
  badge_name?: string
  quiz_passed: boolean
  certificate_code?: string
  lessons_count: number
}

interface EvaluationResult {
  score: number
  passed: boolean
  total_questions: number
  correct_answers: number
  required_score: number
  certificate_code?: string | null
  rank_points_awarded: number
  badge_awarded?: string | null
  message: string
}

export default function CourseQuizPage() {
  const params = useParams()
  const shouldReduceMotion = useReducedMotion()
  const slug = params?.slug as string

  const [course, setCourse] = useState<CourseDetail | null>(null)
  const [questions, setQuestions] = useState<Question[]>([])
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [result, setResult] = useState<EvaluationResult | null>(null)
  const [copiedCode, setCopiedCode] = useState(false)

  useEffect(() => {
    async function loadQuiz() {
      if (!slug) return
      try {
        setIsLoading(true)
        const [cRes, qRes] = await Promise.all([
          api.courses.getDetail(slug),
          api.courses.getQuiz(slug),
        ])
        setCourse(cRes.data)
        setQuestions(qRes.data || [])

        if (cRes.data.quiz_passed && cRes.data.certificate_code) {
          setResult({
            score: 100.0,
            passed: true,
            total_questions: qRes.data?.length || 0,
            correct_answers: qRes.data?.length || 0,
            required_score: 100.0,
            certificate_code: cRes.data.certificate_code,
            rank_points_awarded: cRes.data.rank_points_reward,
            badge_awarded: cRes.data.badge_name,
            message: "Ya aprobaste esta evaluación con el 100% de respuestas correctas.",
          })
        }
      } catch (err: unknown) {
        console.error("Error al cargar evaluación:", err)
      } finally {
        setIsLoading(false)
      }
    }
    loadQuiz()
  }, [slug])

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }))
  }

  const answeredCount = Object.keys(answers).length
  const allAnswered = questions.length > 0 && answeredCount === questions.length
  const progressPct = questions.length > 0 ? Math.min(100, Math.round((answeredCount / questions.length) * 100)) : 0

  const handleSubmit = async () => {
    if (!allAnswered || !course) return
    try {
      setIsSubmitting(true)
      setSubmitError(null)
      const payloadAnswers = Object.entries(answers).map(([qId, optIdx]) => ({
        question_id: qId,
        selected_option_index: optIdx,
      }))

      const res = await api.courses.submitQuiz(course.slug, payloadAnswers)
      setResult(res.data)
      window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" })
    } catch (err: unknown) {
      console.error("Error al enviar evaluación:", err)
      setSubmitError("Hubo un problema al evaluar las respuestas. Intenta nuevamente.")
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleRetry = () => {
    setAnswers({})
    setResult(null)
    setSubmitError(null)
    window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" })
  }

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  if (isLoading) {
    return (
      <ProtectedRoute>
        <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 md:px-8">
          <h1 className="sr-only">Cargando evaluación KROVAL Academia</h1>
          <div role="status" aria-live="polite" className="sr-only">
            Cargando evaluación...
          </div>
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="h-6 w-48 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
            <div className="h-44 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
            <div className="h-64 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B]" />
          </div>
        </main>
      </ProtectedRoute>
    )
  }

  if (!course) {
    return (
      <ProtectedRoute>
        <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 text-center">
          <div className="max-w-md mx-auto py-16 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-8 space-y-4">
            <AlertTriangle className="w-10 h-10 text-[#0B0B0D] dark:text-[#E9A100] mx-auto" aria-hidden="true" />
            <h1 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
              Evaluación no disponible
            </h1>
            <p className="text-[#334155] dark:text-[#CBD5E1] text-sm">El curso solicitado no existe.</p>
            <Button
              asChild
              variant="outline"
              className="rounded-[2px] whitespace-normal text-center h-auto min-h-10 py-2"
            >
              <Link href="/escuela">
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                Volver a KROVAL Academia
              </Link>
            </Button>
          </div>
        </main>
      </ProtectedRoute>
    )
  }

  return (
    <ProtectedRoute>
      <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-24 px-4 md:px-8">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* Breadcrumb Navigation */}
          <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-2 text-xs text-[#334155] dark:text-[#CBD5E1]">
            <Link
              href={`/escuela/${course.slug}`}
              className="hover:text-[#5A29E4] dark:hover:text-[#FFFFFF] transition-colors motion-reduce:transition-none flex items-center gap-1 font-bold text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              Volver al Curso
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#334155] dark:text-[#CBD5E1] truncate">Evaluación de Certificación</span>
          </nav>

          {/* Results State */}
          {result && (
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
              className="space-y-6"
            >
              {result.passed ? (
                <section className="rounded-[2px] p-6 md:p-10 border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] text-center space-y-6">
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-[2px] bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] text-[#FFFFFF]">
                    <Award className="w-8 h-8" aria-hidden="true" />
                  </div>

                  <div className="space-y-2">
                    <Badge variant="default">Calificación: 100%</Badge>
                    <h1 className="text-2xl md:text-4xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Certificación Aprobada
                    </h1>
                    <p className="text-[#334155] dark:text-[#CBD5E1] text-sm md:text-base max-w-lg mx-auto leading-relaxed">
                      {result.message}
                    </p>
                  </div>

                  {/* Rewards Breakdown */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md mx-auto pt-2">
                    <div className="p-4 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center gap-3 text-left">
                      <div className="w-10 h-10 rounded-[2px] bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center text-[#FFFFFF] shrink-0">
                        <Award className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.1em] block font-bold">
                          Puntos de Rango
                        </span>
                        <span className="text-lg font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                          +{result.rank_points_awarded || course.rank_points_reward} pts
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex items-center gap-3 text-left">
                      <div className="w-10 h-10 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] flex items-center justify-center text-[#5A29E4] dark:text-[#E2E8F0] shrink-0">
                        <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.1em] block font-bold">
                          Insignia Oficial
                        </span>
                        <span className="text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate block">
                          {result.badge_awarded || course.badge_name || "Técnico Especialista"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Unique Certificate Code Box */}
                  {result.certificate_code && (
                    <div className="p-5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] max-w-md mx-auto space-y-2">
                      <span className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] font-bold uppercase tracking-[0.1em] block">
                        Código de Validación KROVAL:
                      </span>
                      <div className="flex flex-wrap items-center justify-center gap-3">
                        <code className="text-base md:text-lg font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-wider break-all">
                          {result.certificate_code}
                        </code>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopyCode(result.certificate_code!)}
                          aria-label={copiedCode ? "Código copiado" : "Copiar código de certificado"}
                          className="rounded-[2px]"
                        >
                          {copiedCode ? (
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                          ) : (
                            <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                          )}
                        </Button>
                      </div>
                      <span role="status" aria-live="polite" className="sr-only">
                        {copiedCode ? "Código de certificado copiado." : ""}
                      </span>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
                    {result.certificate_code && (
                      <Button
                        asChild
                        size="lg"
                        className="w-full sm:w-auto rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                      >
                        <a
                          href={api.courses.getCertificateDownloadUrl(result.certificate_code)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                          Descargar Certificado PDF
                        </a>
                      </Button>
                    )}

                    {result.certificate_code && (
                      <Button
                        asChild
                        variant="outline"
                        size="lg"
                        className="w-full sm:w-auto rounded-[2px] whitespace-normal text-center h-auto min-h-11 py-2.5"
                      >
                        <Link href={`/escuela/verificar?code=${result.certificate_code}`}>
                          <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                          Verificar Autenticidad
                        </Link>
                      </Button>
                    )}
                  </div>
                </section>
              ) : (
                <section className="rounded-[2px] p-6 md:p-10 border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] bg-[#FFFFFF] dark:bg-[#16181D] text-center space-y-6">
                  <div className="w-16 h-16 rounded-[2px] bg-[#D91E36] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center mx-auto text-[#FFFFFF]">
                    <XCircle className="w-8 h-8" aria-hidden="true" />
                  </div>

                  <div className="space-y-2">
                    <Badge variant="destructive" className="tabular-telemetry">
                      Resultado: {result.score}% ({result.correct_answers}/{result.total_questions} correctas)
                    </Badge>
                    <h1 className="text-2xl md:text-3xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Rigor Técnico 100% no alcanzado
                    </h1>
                    <p className="text-[#334155] dark:text-[#CBD5E1] text-sm md:text-base max-w-md mx-auto leading-relaxed">
                      {result.message}
                    </p>
                  </div>

                  <div className="p-4 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] max-w-md mx-auto text-xs text-[#334155] dark:text-[#CBD5E1] space-y-1.5 text-left">
                    <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">¿Por qué KROVAL exige el 100%?</p>
                    <p className="leading-relaxed">
                      Un error en un relé de corte de motor o una polaridad invertida en una cámara puede comprometer la operación del vehículo. La seguridad automotriz no admite margen de error.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
                    <Button
                      type="button"
                      onClick={handleRetry}
                      size="lg"
                      className="w-full sm:w-auto rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Reintentar Evaluación
                    </Button>

                    <Button
                      asChild
                      variant="outline"
                      size="lg"
                      className="w-full sm:w-auto rounded-[2px] whitespace-normal text-center h-auto min-h-11 py-2.5"
                    >
                      <Link href={`/escuela/${course.slug}`}>
                        <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                        Repasar Lecciones
                      </Link>
                    </Button>
                  </div>
                </section>
              )}
            </motion.div>
          )}

          {/* Quiz Form State */}
          {!result && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleSubmit()
              }}
              className="space-y-8"
            >
              {/* Header Banner */}
              <section className="rounded-[2px] p-6 md:p-8 border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Badge variant="amber">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    Aprobación Estricta: 100% Requerido
                  </Badge>
                  <span className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1] font-bold tabular-telemetry">
                    {answeredCount} de {questions.length} preguntas respondidas
                  </span>
                </div>

                <div>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Evaluación de Certificación: {course.title}
                  </h1>
                  <p className="text-[#334155] dark:text-[#CBD5E1] text-sm mt-1.5 leading-relaxed">
                    Responde todas las preguntas de opción múltiple. Para emitir tu certificado y acreditar{" "}
                    <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] font-mono">
                      +{course.rank_points_reward} puntos de rango
                    </strong>
                    , debes responder correctamente todas las preguntas.
                  </p>
                </div>

                {/* Progress bar */}
                <div
                  role="progressbar"
                  aria-valuenow={progressPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Progreso de respuestas: ${answeredCount} de ${questions.length}`}
                  className="w-full bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] h-2.5 overflow-hidden"
                >
                  <div
                    className="h-full w-full bg-[#5A29E4] dark:border-y dark:border-r-2 dark:border-[#E2E8F0] forced-colors:border-r-2 forced-colors:border-[Highlight] dark:forced-colors:border-[Highlight] transition-transform duration-300 motion-reduce:transition-none"
                    style={{ transform: `translateX(-${100 - progressPct}%)` }}
                  />
                </div>
              </section>

              {/* Questions List */}
              <div className="space-y-6">
                {questions.map((question, qIdx) => {
                  const selectedOpt = answers[question.id]

                  return (
                    <div
                      key={question.id}
                      className="rounded-[2px] border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-5 md:p-7"
                    >
                      <fieldset className="min-w-0 border-0 p-0 m-0 space-y-4">
                        <legend className="w-full flex items-start gap-3 mb-4">
                          <span className="flex items-center justify-center w-7 h-7 rounded-[2px] bg-[#5A29E4] text-[#FFFFFF] font-mono font-bold text-xs shrink-0 border border-[#0B0B0D] dark:border-[#E2E8F0] mt-0.5">
                            {qIdx + 1}
                          </span>
                          <span className="text-base md:text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] leading-snug">
                            {question.question_text}
                          </span>
                        </legend>

                        <div className="space-y-3">
                          {question.options.map((optionText, optIdx) => {
                            const isSelected = selectedOpt === optIdx
                            const inputId = `q-${question.id}-opt-${optIdx}`

                            return (
                              <label
                                key={optIdx}
                                htmlFor={inputId}
                                className={`w-full text-left p-4 rounded-[2px] border border-[#64748B] transition-colors motion-reduce:transition-none flex items-start gap-3.5 cursor-pointer ${
                                  isSelected
                                    ? "bg-[#E8ECF4] dark:bg-[#121317] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-[#0B0B0D] dark:text-[#E2E8F0]"
                                    : "bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317] text-[#334155] dark:text-[#CBD5E1]"
                                }`}
                              >
                                <input
                                  type="radio"
                                  id={inputId}
                                  name={`question-${question.id}`}
                                  checked={isSelected}
                                  onChange={() => handleSelectOption(question.id, optIdx)}
                                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#5A29E4] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                                />
                                <span className="text-sm leading-relaxed text-[#0B0B0D] dark:text-[#E2E8F0]">
                                  {optionText}
                                </span>
                              </label>
                            )
                          })}
                        </div>
                      </fieldset>
                    </div>
                  )
                })}
              </div>

              {/* Submit Action Bar */}
              <div className="sticky bottom-4 z-20 rounded-[2px] p-4 md:p-5 border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] space-y-3">
                {submitError && (
                  <div
                    role="alert"
                    className="p-3 rounded-[2px] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] bg-[#E8ECF4] dark:bg-[#121317] text-xs text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    {submitError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs text-[#334155] dark:text-[#CBD5E1] block">
                      {questions.length === 0
                        ? "Esta evaluación aún no tiene preguntas disponibles."
                        : allAnswered
                        ? "Todas las preguntas respondidas. Listo para calificar."
                        : `Faltan ${questions.length - answeredCount} preguntas por responder.`}
                    </span>
                    <span className="font-mono text-xs font-bold text-[#5A29E4] dark:text-[#E2E8F0] tabular-telemetry">
                      Recompensa al aprobar: +{course.rank_points_reward} Puntos de Rango
                    </span>
                  </div>

                  <Button
                    type="submit"
                    disabled={!allAnswered || isSubmitting}
                    size="lg"
                    className="w-full sm:w-auto rounded-[2px] font-bold px-8 whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    {isSubmitting ? (
                      "Evaluando respuestas..."
                    ) : (
                      <>
                        <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
                        Enviar y Calificar 100%
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </div>
      </main>
    </ProtectedRoute>
  )
}
