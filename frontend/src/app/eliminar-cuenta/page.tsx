"use client"

import { useState } from "react"
import Link from "next/link"
import { Trash2, AlertCircle, CheckCircle2, ShieldAlert, ArrowLeft } from "lucide-react"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { Button, StatusLed } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export default function EliminarCuentaPage() {
  const [phone, setPhone] = useState("")
  const [reason, setReason] = useState("")
  const [submitted, setSubmitted] = useState(false)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!phone.trim()) return

    setLoading(true)
    setTimeout(() => {
      setLoading(false)
      setSubmitted(true)
    }, 1000)
  }

  return (
    <main className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#64748B] pb-4">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver al portal</span>
          </Link>
          <OrvaLogo size="sm" tone="adaptive" />
        </div>

        <div className="text-center space-y-3">
          <div className="mx-auto inline-flex items-center justify-center p-3 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] text-[#0B0B0D] dark:text-[#E2E8F0]">
            <Trash2 className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
            Solicitud de Eliminación de Cuenta y Datos Personales
          </h1>
          <p className="text-[#334155] dark:text-[#CBD5E1] text-sm">
            Portal oficial de Habeas Data y Supresión de Datos · <strong>TrackTec S.A.S.</strong> (Plataforma{" "}
            <strong>KROVAL</strong>, antes Tec360)
          </p>
        </div>

        {submitted ? (
          <div
            role="status"
            className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[4px] border-l-[#5A29E4] rounded-none p-8 text-center space-y-4"
          >
            <CheckCircle2 className="w-10 h-10 text-[#5A29E4] dark:text-[#E2E8F0] mx-auto" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
              Solicitud Registrada
            </h2>
            <p className="text-[#334155] dark:text-[#CBD5E1] text-sm leading-relaxed">
              Hemos recibido tu solicitud de supresión para el número{" "}
              <strong className="text-[#0B0B0D] dark:text-[#E2E8F0] font-mono tabular-telemetry">{phone}</strong>. TrackTec
              S.A.S. procederá con la anonimización y eliminación de tus datos personales, fotografías y registros en un
              plazo máximo de 48 a 72 horas hábiles, conforme a la Ley 1581 de 2012 y las políticas de Google Play Store.
            </p>
          </div>
        ) : (
          <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-6 sm:p-8 space-y-6">
            <div className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-4 flex gap-3 text-xs sm:text-sm text-[#0B0B0D] dark:text-[#E2E8F0]">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <p className="leading-relaxed">
                Esta acción es irreversible. Al eliminar tu cuenta perderás tu historial de servicios, calificaciones,
                puntos acumulados y acceso a la plataforma.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <Label
                  htmlFor="delete-phone"
                  className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Número de Teléfono Registrado *
                </Label>
                <Input
                  id="delete-phone"
                  type="tel"
                  autoComplete="tel"
                  required
                  placeholder="Ej: +57 300 123 4567"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-11 font-mono tabular-telemetry"
                />
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="delete-reason"
                  className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Motivo de la solicitud (Opcional)
                </Label>
                <Textarea
                  id="delete-reason"
                  rows={3}
                  placeholder="Cuéntanos por qué deseas eliminar tu cuenta..."
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </div>

              <Button
                type="submit"
                variant="destructive"
                size="lg"
                disabled={loading}
                className="w-full"
              >
                <StatusLed tone="red" polarity="dark" />
                <span>{loading ? "PROCESANDO SOLICITUD..." : "SOLICITAR ELIMINACIÓN DEFINITIVA"}</span>
              </Button>
            </form>

            <div className="pt-5 border-t border-[#64748B] text-xs text-[#334155] dark:text-[#CBD5E1] flex items-center gap-2.5">
              <ShieldAlert className="w-4 h-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              <span>
                También puedes solicitarlo directamente escribiendo a{" "}
                <strong className="text-[#0B0B0D] dark:text-[#E2E8F0]">tracktec.soporte@gmail.com</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
