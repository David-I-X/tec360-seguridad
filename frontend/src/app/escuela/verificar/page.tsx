"use client"

import { useState, useEffect, Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import Link from "next/link"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import {
  ShieldCheck,
  Search,
  Award,
  Calendar,
  User,
  CheckCircle2,
  XCircle,
  Download,
  Copy,
  Check,
  GraduationCap,
  ArrowLeft,
} from "lucide-react"
import api from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"

interface CertificateData {
  certificate_code: string
  student_name: string
  course_title: string
  category: string
  completion_date: string
  score: number
  instructor_name: string
  is_valid: boolean
}

function CertificateVerifierInner() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const shouldReduceMotion = useReducedMotion()
  const initialCode = searchParams?.get("code") || ""

  const [code, setCode] = useState(initialCode)
  const [isSearching, setIsSearching] = useState(false)
  const [certData, setCertData] = useState<CertificateData | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [copiedCode, setCopiedCode] = useState(false)

  const verifyCode = async (codeToVerify: string) => {
    const clean = codeToVerify.trim()
    if (!clean) return

    try {
      setIsSearching(true)
      setErrorMsg(null)
      setCertData(null)

      const res = await api.courses.verifyCertificate(clean)
      if (res && res.data) {
        setCertData(res.data)
      } else {
        setErrorMsg("Certificado no encontrado en el registro de KROVAL Academia.")
      }
    } catch (err: unknown) {
      console.error("Error verificando certificado:", err)
      setErrorMsg("El código ingresado no corresponde a ningún certificado emitido por KROVAL Academia.")
    } finally {
      setIsSearching(false)
    }
  }

  useEffect(() => {
    if (initialCode) {
      setCode(initialCode)
      verifyCode(initialCode)
    }
  }, [initialCode])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (code.trim()) {
      router.push(`/escuela/verificar?code=${encodeURIComponent(code.trim())}`)
      verifyCode(code.trim())
    }
  }

  const handleCopyCode = (text: string) => {
    navigator.clipboard.writeText(text)
    setCopiedCode(true)
    setTimeout(() => setCopiedCode(false), 2000)
  }

  return (
    <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-24 px-4 md:px-8">
      <div className="max-w-3xl mx-auto space-y-8">
        {/* Breadcrumb Navigation */}
        <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-2 text-xs text-[#334155] dark:text-[#CBD5E1]">
          <Link
            href="/escuela"
            className="hover:text-[#5A29E4] dark:hover:text-[#FFFFFF] transition-colors motion-reduce:transition-none flex items-center gap-1 font-bold text-[#0B0B0D] dark:text-[#E2E8F0] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Volver a KROVAL Academia
          </Link>
          <span aria-hidden="true">/</span>
          <span className="text-[#334155] dark:text-[#CBD5E1]">Verificación de Certificados</span>
        </nav>

        {/* Verification Hero Search Box */}
        <section className="rounded-[2px] p-6 md:p-10 border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] text-center space-y-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] text-[#5A29E4] dark:text-[#E2E8F0] mx-auto">
            <ShieldCheck className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-2 max-w-lg mx-auto">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#5A29E4] dark:text-[#E2E8F0]">
              KROVAL ACADEMIA · VALIDACIÓN PÚBLICA
            </p>
            <h1 className="text-2xl md:text-4xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight">
              Verificador de Certificados
            </h1>
            <p className="text-[#334155] dark:text-[#CBD5E1] text-xs md:text-sm leading-relaxed">
              Consulta pública de autenticidad para clientes, flotas y aseguradoras. Ingresa el código alfanumérico impreso en el certificado.
            </p>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearchSubmit} className="max-w-md mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <label htmlFor="certificate-code-input" className="sr-only">
                Código del certificado
              </label>
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#334155] dark:text-[#CBD5E1] pointer-events-none"
                aria-hidden="true"
              />
              <Input
                id="certificate-code-input"
                type="text"
                placeholder="Ej: TEC-GPS-A1B2-C3D4"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="pl-10 font-mono text-base md:text-sm uppercase rounded-[2px] bg-[#FFFFFF] dark:bg-[#121317] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
              />
            </div>
            <Button
              type="submit"
              disabled={isSearching || !code.trim()}
              className="rounded-[2px] font-bold px-5 whitespace-normal text-center h-auto min-h-11 py-2.5"
            >
              {isSearching ? "Consultando..." : "Verificar"}
            </Button>
          </form>
        </section>

        {/* Results */}
        <AnimatePresence mode="wait">
          {certData && (
            <motion.section
              key={certData.certificate_code}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0, y: -8 }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
              className="rounded-[2px] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] bg-[#FFFFFF] dark:bg-[#16181D] p-6 md:p-10 space-y-6"
            >
              {/* Status Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#64748B] pb-5">
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-[2px] bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center text-[#FFFFFF] shrink-0">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <Badge variant="default" className="mb-1">
                      Certificado Válido
                    </Badge>
                    <h2 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Acreditación KROVAL Academia
                    </h2>
                  </div>
                </div>

                {/* Score Box */}
                <div className="px-4 py-2.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] sm:text-right shrink-0">
                  <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] block font-bold">
                    Calificación Obtenida
                  </span>
                  <span className="text-base font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                    {certData.score}% · Aprobado
                  </span>
                </div>
              </div>

              {/* Certificate Details Body */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-1">
                  <span className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.1em] font-bold flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Técnico Titular
                  </span>
                  <p className="text-lg font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    {certData.student_name}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.1em] font-bold flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Programa Técnico
                  </span>
                  <p className="text-lg font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    {certData.course_title}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.1em] font-bold flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Fecha de Certificación
                  </span>
                  <p className="text-sm font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    {new Date(certData.completion_date).toLocaleDateString("es-CO", {
                      year: "numeric",
                      month: "long",
                      day: "numeric",
                    })}
                  </p>
                </div>

                <div className="space-y-1">
                  <span className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.1em] font-bold flex items-center gap-1.5">
                    <Award className="w-3.5 h-3.5 shrink-0" aria-hidden="true" /> Emisor e Instructor
                  </span>
                  <p className="text-sm font-semibold text-[#0B0B0D] dark:text-[#E2E8F0]">
                    {certData.instructor_name}
                  </p>
                </div>
              </div>

              {/* Code Verification Box */}
              <div className="p-4 md:p-5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] block font-bold">
                    Código de Registro
                  </span>
                  <code className="text-base md:text-lg font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] break-all">
                    {certData.certificate_code}
                  </code>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleCopyCode(certData.certificate_code)}
                  className="rounded-[2px] w-full sm:w-auto whitespace-normal text-center h-auto min-h-10 py-2"
                >
                  {copiedCode ? (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Copiar Código</span>
                    </>
                  )}
                </Button>
              </div>

              <span role="status" aria-live="polite" className="sr-only">
                {copiedCode ? "Código de certificado copiado al portapapeles." : ""}
              </span>

              {/* Download PDF Action */}
              <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-[#64748B]">
                <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">
                  Documento emitido y respaldado por KROVAL.
                </p>

                <Button
                  asChild
                  className="w-full sm:w-auto rounded-[2px] font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                >
                  <a
                    href={api.courses.getCertificateDownloadUrl(certData.certificate_code)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Descargar Certificado en PDF
                  </a>
                </Button>
              </div>
            </motion.section>
          )}

          {errorMsg && (
            <motion.section
              key="cert-error"
              role="alert"
              initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={shouldReduceMotion ? undefined : { opacity: 0 }}
              transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.2 }}
              className="rounded-[2px] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] bg-[#FFFFFF] dark:bg-[#16181D] p-8 text-center space-y-4"
            >
              <div className="w-14 h-14 rounded-[2px] bg-[#D91E36] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center text-[#FFFFFF] mx-auto">
                <XCircle className="w-7 h-7" aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                Certificado no encontrado
              </h2>
              <p className="text-sm text-[#334155] dark:text-[#CBD5E1] max-w-md mx-auto leading-relaxed">
                {errorMsg}
              </p>
              <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">
                Verifica que no haya espacios adicionales ni errores en el código ingresado.
              </p>
            </motion.section>
          )}
        </AnimatePresence>
      </div>
    </main>
  )
}

export default function CertificateVerifierPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 text-center">
          <h1 className="sr-only">Verificador de Certificados KROVAL</h1>
          <div role="status" aria-live="polite" className="max-w-md mx-auto py-20 space-y-4">
            <div className="w-12 h-12 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] mx-auto" />
            <p className="text-[#334155] dark:text-[#CBD5E1] text-sm">Cargando verificador oficial...</p>
          </div>
        </main>
      }
    >
      <CertificateVerifierInner />
    </Suspense>
  )
}
