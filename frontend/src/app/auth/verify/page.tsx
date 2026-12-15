"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { otpSchema, maskPhoneNumber } from "@/lib/validations"
import type { OTPFormData } from "@/lib/validations"
import { useAuth, PublicOnlyRoute } from "@/lib/auth-context"
import { useToast } from "@/components/ui/use-toast"
import { setupRecaptcha, resetRecaptcha, isFirebaseConfigured } from "@/lib/firebase"
import { Button, StatusLed } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, ArrowLeft, Clock, ShieldCheck, RefreshCw, Zap } from "lucide-react"
import Link from "next/link"
import { OrvaLogo } from "@/components/brand/tec360-logo"

export default function VerifyOTPPage() {
  return (
    <PublicOnlyRoute>
      <VerifyOTPContent />
    </PublicOnlyRoute>
  )
}

function ColombiaFlag() {
  return (
    <span
      className="flex flex-col w-3.5 h-2.5 rounded-[2px] overflow-hidden border border-[#64748B] shrink-0"
      title="Colombia"
    >
      <span className="h-[50%] bg-[#FCD116]" />
      <span className="h-[25%] bg-[#003893]" />
      <span className="h-[25%] bg-[#CE1126]" />
    </span>
  )
}

function MexicoFlag() {
  return (
    <span
      className="flex flex-row w-3.5 h-2.5 rounded-[2px] overflow-hidden border border-[#64748B] shrink-0 relative"
      title="México"
    >
      <span className="w-1/3 h-full bg-[#006847]" />
      <span className="w-1/3 h-full bg-[#FFFFFF] flex items-center justify-center">
        <span className="w-0.5 h-0.5 bg-[#0B0B0D]" />
      </span>
      <span className="w-1/3 h-full bg-[#CE1126]" />
    </span>
  )
}

function VerifyOTPContent() {
  const router = useRouter()
  const { verifyOTP, requestOTP, loginWithFirebaseToken } = useAuth()
  const { toast } = useToast()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [phone, setPhone] = useState("")
  const [timeLeft, setTimeLeft] = useState(300)
  const [canResend, setCanResend] = useState(false)
  const [isLocalHost, setIsLocalHost] = useState(false)
  const [showSpamHint, setShowSpamHint] = useState(false)
  const [hintCycle, setHintCycle] = useState(0)

  useEffect(() => {
    if (typeof window !== "undefined") {
      const host = window.location.hostname
      const isLocal =
        host === "localhost" ||
        host === "127.0.0.1" ||
        host.startsWith("192.168.") ||
        host.startsWith("10.") ||
        process.env.NEXT_PUBLIC_USE_LOCAL_OTP === "true"
      setIsLocalHost(isLocal)
    }
  }, [])

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
  } = useForm<OTPFormData>({
    resolver: zodResolver(otpSchema),
  })

  useEffect(() => {
    const pendingPhone = sessionStorage.getItem("pending_phone")
    if (pendingPhone) {
      setPhone(pendingPhone)
    } else {
      router.push("/auth/phone")
    }
  }, [router])

  useEffect(() => {
    if (timeLeft <= 0) {
      setCanResend(true)
      return
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setCanResend(true)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(timer)
  }, [timeLeft])

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${mins}:${secs.toString().padStart(2, "0")}`
  }

  const codeValue = watch("code")
  useEffect(() => {
    setShowSpamHint(false)
    const timer = setTimeout(() => {
      setShowSpamHint(true)
    }, 15000)
    return () => clearTimeout(timer)
  }, [hintCycle])

  useEffect(() => {
    if (codeValue?.length === 6) {
      handleSubmit(onSubmit)()
    }
  }, [codeValue])

  const onSubmit = async (data: OTPFormData) => {
    if (!phone) {
      setError("No se encontró el número de teléfono")
      return
    }

    try {
      setIsLoading(true)
      setError("")

      let response
      const confirmationResult = typeof window !== "undefined" ? (window as any).confirmationResult : null
      const authProvider = typeof window !== "undefined" ? sessionStorage.getItem("auth_provider") : null

      const canUseLocalOtp = isLocalHost && authProvider === "local" && data.code === "123456"

      if (!canUseLocalOtp && (authProvider === "firebase" || !isLocalHost)) {
        if (!confirmationResult) {
          throw new Error(
            "La sesión de verificación SMS expiró o se recargó la página. Vuelve atrás y solicita un nuevo código."
          )
        }
        try {
          const { confirmFirebaseOTP } = await import("@/lib/firebase")
          const idToken = await confirmFirebaseOTP(confirmationResult, data.code)
          response = await loginWithFirebaseToken(idToken)
          delete (window as any).confirmationResult
        } catch (firebaseErr: any) {
          if (isLocalHost && data.code === "123456") {
            console.warn("Fallback suave a verifyOTP local tras error de Firebase:", firebaseErr)
            response = await verifyOTP(phone, data.code)
          } else {
            throw firebaseErr
          }
        }
      } else {
        response = await verifyOTP(phone, data.code)
      }

      sessionStorage.removeItem("pending_phone")

      toast({
        title: "Verificación exitosa",
        description: response?.isNewUser
          ? "Bienvenido a KROVAL. Completa tu perfil para continuar."
          : "Bienvenido de vuelta.",
      })
    } catch (err: any) {
      console.error("Error al verificar código:", err)
      let errorMessage = "Código incorrecto. Intenta de nuevo."
      if (err.code === "auth/invalid-verification-code") {
        errorMessage = "El código ingresado es incorrecto. Verifica los 6 dígitos."
      } else if (err.code === "auth/code-expired") {
        errorMessage = "El código de verificación ha expirado. Solicita un nuevo código."
      } else if (err.message) {
        errorMessage = err.message
      }
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendCode = async () => {
    if (!canResend || !phone) return

    try {
      setIsLoading(true)
      setError("")

      const authProvider = typeof window !== "undefined" ? sessionStorage.getItem("auth_provider") : null

      if (!isLocalHost && isFirebaseConfigured) {
        const { sendFirebaseOTP } = await import("@/lib/firebase")
        const verifier = await setupRecaptcha("recaptcha-verify-container", "invisible")
        const confirmation = await sendFirebaseOTP(phone, verifier)
        ;(window as any).confirmationResult = confirmation
        sessionStorage.setItem("auth_provider", "firebase")
      } else if (isLocalHost && authProvider === "local") {
        await requestOTP(phone)
      } else if (isFirebaseConfigured) {
        const { sendFirebaseOTP } = await import("@/lib/firebase")
        const verifier = await setupRecaptcha("recaptcha-verify-container", "invisible")
        const confirmation = await sendFirebaseOTP(phone, verifier)
        ;(window as any).confirmationResult = confirmation
        sessionStorage.setItem("auth_provider", "firebase")
      } else {
        await requestOTP(phone)
      }

      setTimeLeft(300)
      setCanResend(false)
      setShowSpamHint(false)
      setHintCycle((prev) => prev + 1)

      toast({
        title: "Código reenviado",
        description: isLocalHost ? "Código activo en local: 123456" : "Hemos emitido un nuevo código SMS a tu línea.",
      })
    } catch (err: any) {
      resetRecaptcha("recaptcha-verify-container")
      let errorMessage = err.message || "Error al reenviar código"
      if (err.code === "auth/billing-not-enabled") {
        errorMessage = "El servicio SMS de Firebase requiere activar el Plan Blaze. Para pruebas usa +573000000000 (código 123456)."
      } else if (err.code === "auth/too-many-requests") {
        errorMessage =
          "Firebase bloqueó temporalmente esta línea por demasiados intentos (puede tardar varias horas). Intenta más tarde o usa otra línea."
      }
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center px-4 pt-24 pb-12">
      <div className="w-full max-w-md">
        <Link
          href="/auth/phone"
          className="mb-5 inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>CAMBIAR LÍNEA MÓVIL</span>
        </Link>

        <div className="p-6 sm:p-8 rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D]">
          <div className="mb-6 text-center pb-5 border-b border-[#64748B]">
            <div className="flex items-center justify-center mb-4">
              <OrvaLogo size="md" tone="adaptive" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] font-display tracking-[-0.02em]">
              Verifica tu código SMS
            </h1>
            <p className="mt-1.5 text-xs text-[#334155] dark:text-[#CBD5E1]">
              Transmitido a la línea celular registrada
            </p>
            <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 flat-readout-light dark:flat-readout-dark">
              {phone.startsWith("+52") ? <MexicoFlag /> : <ColombiaFlag />}
              <span className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
                {phone ? maskPhoneNumber(phone) : "..."}
              </span>
            </div>
          </div>

          <div className="mb-6 flex items-center justify-center gap-2 text-xs font-mono" role="status">
            <Clock className="h-3.5 w-3.5 text-[#334155] dark:text-[#CBD5E1]" aria-hidden="true" />
            <span
              className={
                timeLeft <= 60
                  ? "text-[#D91E36] dark:text-[#E2E8F0] font-bold underline underline-offset-4 tabular-telemetry"
                  : "text-[#334155] dark:text-[#CBD5E1] tabular-telemetry"
              }
            >
              {canResend ? "CÓDIGO EXPIRADO" : `Válido durante: ${formatTime(timeLeft)}`}
            </span>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-6 p-3.5 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-[#0B0B0D] dark:text-[#E2E8F0] text-xs font-medium leading-relaxed"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="code"
                  className="text-xs font-mono font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Clave de Seguridad (6 Dígitos)
                </Label>
                <span className="text-[10px] font-mono font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] px-2 py-0.5">
                  SMS TOKEN
                </span>
              </div>
              <Input
                id="code"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                aria-invalid={Boolean(errors.code)}
                aria-describedby={errors.code ? "code-error code-help" : "code-help"}
                placeholder="••••••"
                maxLength={6}
                {...register("code")}
                className="text-center text-3xl font-mono tracking-[0.45em] h-16 tabular-telemetry"
                disabled={isLoading}
                autoFocus
                autoComplete="one-time-code"
              />
              {errors.code && (
                <p
                  id="code-error"
                  role="alert"
                  className="border-l-2 border-l-[#D91E36] pl-2 text-xs font-medium text-[#D91E36] dark:text-[#E2E8F0] mt-1"
                >
                  {errors.code.message}
                </p>
              )}
              <p id="code-help" className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] text-center">
                Validación automática al completar el sexto dígito
              </p>

              {showSpamHint && codeValue?.length !== 6 && (
                <div
                  role="note"
                  className="p-3 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-[#0B0B0D] dark:text-[#E2E8F0] text-xs font-medium leading-relaxed"
                >
                  ¿No ves el SMS? Revisa la carpeta Spam y bloqueados en tu app de Mensajes.
                </div>
              )}

              {isLocalHost && (
                <div className="p-2.5 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] flex items-center justify-between gap-2 text-xs font-mono">
                  <div className="flex items-center gap-1.5 text-[#0B0B0D] dark:text-[#E2E8F0]">
                    <Zap className="h-3.5 w-3.5 text-[#0B0B0D] dark:text-[#E9A100]" aria-hidden="true" />
                    <span>
                      Local:{" "}
                      <strong className="bg-[#E9A100] text-[#0B0B0D] px-1.5 py-0.5 border border-[#0B0B0D] tabular-telemetry">
                        123456
                      </strong>
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setValue("code", "123456", { shouldValidate: true })}
                  >
                    Autocompletar
                  </Button>
                </div>
              )}
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full justify-between"
              disabled={isLoading || !codeValue || codeValue.length < 6}
            >
              <span className="flex items-center gap-2.5">
                <StatusLed tone="violet" polarity="dark" />
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <span>VERIFICANDO CREDENCIAL...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>VERIFICAR CÓDIGO</span>
                  </>
                )}
              </span>
              <span aria-hidden="true">→</span>
            </Button>
          </form>

          <div className="mt-6 text-center">
            <div id="recaptcha-verify-container" className="flex justify-center mb-3" />
            {canResend ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleResendCode}
                disabled={isLoading}
                className="w-full"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reenviar nuevo código SMS</span>
              </Button>
            ) : (
              <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                ¿No recibiste el SMS? Espera {formatTime(timeLeft)} para reintentar.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
