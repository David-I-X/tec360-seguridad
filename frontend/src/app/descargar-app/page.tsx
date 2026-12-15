"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { motion, useReducedMotion } from "framer-motion"
import { Download, AlertTriangle, ShieldCheck, Smartphone, Settings, ArrowLeft, CheckCircle2, Info } from "lucide-react"
import { GlassCard } from "@/components/ui/glass-card"
import { Button, StatusLed } from "@/components/ui/button"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { Badge } from "@/components/ui/badge"

interface VersionInfo {
  tag: string
  commit: string
  buildDate: string
  easBuildId: string
  easAppVersion: string
  apkSizeMB: string
  apkMd5: string
  downloadUrl?: string
}

export default function DescargarAppPage() {
  const [isDownloading, setIsDownloading] = useState(false)
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null)
  const shouldReduceMotion = useReducedMotion()

  useEffect(() => {
    fetch(`/app/version.json?t=${Date.now()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data && setVersionInfo(data))
      .catch(() => {})
  }, [])

  const handleDownload = () => {
    setIsDownloading(true)
    setTimeout(() => setIsDownloading(false), 3000)
    const bust = new Date().getTime()
    window.location.href = `/app/tec360-seguridad-latest.apk?v=${bust}`
  }

  const steps = [
    {
      code: "01",
      icon: <Download className="w-5 h-5" aria-hidden="true" />,
      title: "1. Descarga el archivo",
      desc: "Pulsa el botón superior para bajar el instalador oficial de KROVAL para Android.",
      accent: "border-l-[3px] border-l-[#5A29E4]",
    },
    {
      code: "02",
      icon: <AlertTriangle className="w-5 h-5" aria-hidden="true" />,
      title: "2. Confirma la descarga",
      desc: "El sistema puede mostrar un aviso por instalación directa fuera de tienda. Selecciona 'Descargar de todos modos'.",
      accent: "border-l-[3px] border-l-[#E9A100]",
    },
    {
      code: "03",
      icon: <Settings className="w-5 h-5" aria-hidden="true" />,
      title: "3. Habilita Fuentes Desconocidas",
      desc: "Al abrir el paquete APK, toca 'Configuración' y permite la instalación desde este origen.",
      accent: "border-l-[3px] border-l-[#E9A100]",
    },
    {
      code: "04",
      icon: <CheckCircle2 className="w-5 h-5" aria-hidden="true" />,
      title: "4. Instalar y Listo",
      desc: "Toca 'Instalar'. Al terminar, abre la app e inicia sesión en tu cuenta KROVAL.",
      accent: "border-l-[3px] border-l-[#5A29E4]",
    },
  ]

  return (
    <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-16 px-4">
      <div className="max-w-4xl mx-auto space-y-10">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#64748B] pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Volver al inicio</span>
          </Link>
          <OrvaLogo size="sm" tone="adaptive" />
        </div>

        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25 }}
          className="rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-6 sm:p-10 text-center space-y-6"
        >
          <div className="flex items-center justify-center gap-3">
            <div className="inline-flex h-12 w-12 items-center justify-center border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]">
              <Smartphone className="w-6 h-6" aria-hidden="true" />
            </div>
            <Badge variant="amber">ANDROID APK OFICIAL</Badge>
          </div>

          <div>
            <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              Instala la App Oficial de KROVAL
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#334155] dark:text-[#CBD5E1] max-w-2xl mx-auto leading-relaxed">
              Distribución directa para telemetría GPS, gestión de servicios y alertas de seguridad en dispositivos Android.
            </p>
          </div>

          <div className="pt-2 flex flex-col items-center gap-4">
            <Button
              onClick={handleDownload}
              disabled={isDownloading}
              size="lg"
              className="h-14 px-8 text-sm"
            >
              <StatusLed tone={isDownloading ? "amber" : "violet"} polarity="dark" />
              {isDownloading ? (
                <>
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  <span>Iniciando Descarga Segura...</span>
                </>
              ) : (
                <>
                  <Download className="h-5 w-5" aria-hidden="true" />
                  <span>Descargar Instalador APK →</span>
                </>
              )}
            </Button>

            <p className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1] flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
              <span>Paquete firmado · Distribución oficial KROVAL</span>
            </p>

            {versionInfo && (
              <div className="flex flex-col items-center gap-2 mt-1">
                <div className="flat-readout-light dark:flat-readout-dark inline-flex flex-wrap items-center justify-center gap-2 px-4 py-2.5 text-xs font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                  <Info className="w-3.5 h-3.5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                  <span className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">{versionInfo.tag}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {new Date(versionInfo.buildDate).toLocaleDateString("es-CO", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{versionInfo.apkSizeMB}</span>
                </div>
                {versionInfo.downloadUrl && (
                  <a
                    href={versionInfo.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-mono font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                  >
                    Enlace directo alternativo (EAS CDN) →
                  </a>
                )}
              </div>
            )}
          </div>
        </motion.div>

        <section className="space-y-6">
          <div className="flex items-center justify-between border-b border-[#64748B] pb-3">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              Guía de Instalación
            </h2>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
              4 PASOS
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {steps.map((step) => (
              <GlassCard
                key={step.code}
                className={`p-6 ${step.accent}`}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 flex items-center justify-center border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]">
                    {step.icon}
                  </div>
                  <span className="font-mono text-xs font-bold tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
                    PASO {step.code}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0] mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                  {step.desc}
                </p>
              </GlassCard>
            ))}
          </div>
        </section>

        <div className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-4 sm:p-5 flex items-start gap-3 text-sm text-[#334155] dark:text-[#CBD5E1]">
          <AlertTriangle className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5" aria-hidden="true" />
          <p className="leading-relaxed">
            <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">¿Problemas al instalar?</strong> Al tratarse de un paquete APK corporativo distribuido de forma directa, Android solicita habilitar por única vez los permisos de origen para el navegador o gestor de archivos.
          </p>
        </div>
      </div>
    </div>
  )
}
