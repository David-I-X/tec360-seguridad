"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { phoneSchema, formatPhoneNumber } from "@/lib/validations"
import type { PhoneFormData } from "@/lib/validations"
import { useAuth, PublicOnlyRoute } from "@/lib/auth-context"
import { setupRecaptcha, resetRecaptcha, sendFirebaseOTP, isFirebaseConfigured } from "@/lib/firebase"
import { Button, StatusLed } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Loader2, ArrowLeft, Radio, Check, Smartphone, Zap } from "lucide-react"
import Link from "next/link"
import { OrvaLogo } from "@/components/brand/tec360-logo"

type CountryKey = "CO" | "MX"

interface CountryConfig {
  key: CountryKey
  name: string
  dialCode: string
  placeholder: string
  sample: string
  helperText: string
}

const COUNTRIES: Record<CountryKey, CountryConfig> = {
  CO: {
    key: "CO",
    name: "Colombia",
    dialCode: "+57",
    placeholder: "+57 300 123 4567",
    sample: "+57 300 123 4567",
    helperText: "Formato: 10 dígitos (ej. 300 123 4567)",
  },
  MX: {
    key: "MX",
    name: "México",
    dialCode: "+52",
    placeholder: "+52 55 1234 5678",
    sample: "+52 55 1234 5678",
    helperText: "Formato: 10 dígitos (CDMX, Guadalajara, Monterrey y nacional)",
  },
}

function ColombiaFlag() {
  return (
    <span
      className="flex flex-col w-4 h-3 rounded-[2px] overflow-hidden border border-[#64748B] shrink-0"
      title="Colombia"
    >
      <span className="h-1.5 bg-[#FCD116]" />
      <span className="h-[3px] bg-[#003893]" />
      <span className="h-[3px] bg-[#CE1126]" />
    </span>
  )
}

function MexicoFlag() {
  return (
    <span
      className="flex flex-row w-4 h-3 rounded-[2px] overflow-hidden border border-[#64748B] shrink-0 relative"
      title="México"
    >
      <span className="w-1/3 h-full bg-[#006847]" />
      <span className="w-1/3 h-full bg-[#FFFFFF] flex items-center justify-center">
        <span className="w-1 h-1 bg-[#0B0B0D]" />
      </span>
      <span className="w-1/3 h-full bg-[#CE1126]" />
    </span>
  )
}

export default function PhoneAuthPage() {
  return (
    <PublicOnlyRoute>
      <PhoneAuthContent />
    </PublicOnlyRoute>
  )
}

function PhoneAuthContent() {
  const router = useRouter()
  const { requestOTP } = useAuth()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const [selectedCountry, setSelectedCountry] = useState<CountryKey>("CO")
  const [phoneInput, setPhoneInput] = useState("")
  const [recaptchaSize, setRecaptchaSize] = useState<"invisible" | "normal">("invisible")
  const [isLocalHost, setIsLocalHost] = useState(false)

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
    handleSubmit,
    formState: { errors },
    setValue,
  } = useForm<PhoneFormData>({
    resolver: zodResolver(phoneSchema),
  })

  const currentCountry = COUNTRIES[selectedCountry]

  const handleSelectCountry = (country: CountryKey) => {
    setSelectedCountry(country)
    setError("")
    if (!phoneInput) return
    const rawDigits = phoneInput.replace(/\D/g, "").replace(/^(57|52)/, "")
    const newPrefix = COUNTRIES[country].dialCode
    const formatted = rawDigits ? `${newPrefix}${rawDigits}`.slice(0, 13) : ""
    setPhoneInput(formatted)
    setValue("phone", formatted, { shouldValidate: rawDigits.length === 10 })
  }

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.trim()

    value = value.replace(/[^\d+]/g, "")

    if (value.startsWith("52") && !value.startsWith("+")) {
      value = `+${value}`
    }
    if (value.startsWith("57") && !value.startsWith("+")) {
      value = `+${value}`
    }

    if (value.startsWith("+52")) {
      setSelectedCountry("MX")
      if (value.startsWith("+521") && value.length > 4) {
        value = `+52${value.slice(4)}`
      }
      value = value.slice(0, 13)
    } else if (value.startsWith("+57")) {
      setSelectedCountry("CO")
      value = value.slice(0, 13)
    } else if (selectedCountry === "CO" && value.match(/^3\d*$/)) {
      setSelectedCountry("CO")
      value = `+57${value}`.slice(0, 13)
    } else if (selectedCountry === "MX") {
      value = `+52${value}`.slice(0, 13)
    } else if (selectedCountry === "CO") {
      value = `+57${value}`.slice(0, 13)
    }

    setPhoneInput(value)
    setValue("phone", value, { shouldValidate: value.length === 13 })
  }

  const handleDevBypass = async () => {
    try {
      setIsLoading(true)
      setError("")
      const rawDigits = phoneInput.replace(/\D/g, "").replace(/^(57|52)/, "")
      const basePhone =
        rawDigits.length === 10
          ? formatPhoneNumber(phoneInput, selectedCountry)
          : selectedCountry === "MX"
            ? "+525512345678"
            : "+573001234567"

      await requestOTP(basePhone)
      sessionStorage.setItem("auth_provider", "local")
      sessionStorage.setItem("pending_phone", basePhone)
      router.push("/auth/verify")
    } catch (err: any) {
      setError(err.message || "Error al solicitar OTP local")
    } finally {
      setIsLoading(false)
    }
  }

  const onSubmit = async () => {
    try {
      setIsLoading(true)
      setError("")

      const formattedPhone = formatPhoneNumber(phoneInput, selectedCountry)

      const digits = phoneInput.replace(/\D/g, "").replace(/^(57|52)/, "")
      if (digits.length !== 10) {
        setError(`El número debe tener exactamente 10 dígitos para ${currentCountry.name}.`)
        setIsLoading(false)
        return
      }

      const shouldBypassFirebase = isLocalHost && process.env.NEXT_PUBLIC_FORCE_FIREBASE !== "true"

      if (!shouldBypassFirebase && isFirebaseConfigured) {
        try {
          const verifier = await setupRecaptcha("recaptcha-container", recaptchaSize)
          const confirmation = await sendFirebaseOTP(formattedPhone, verifier)
          ;(window as any).confirmationResult = confirmation
          sessionStorage.setItem("auth_provider", "firebase")
        } catch (firebaseErr: any) {
          if (isLocalHost) {
            console.warn("Firebase falló en local (auth/invalid-app-credential u otro), aplicando fallback a backend OTP:", firebaseErr)
            await requestOTP(formattedPhone)
            sessionStorage.setItem("auth_provider", "local")
          } else {
            throw firebaseErr
          }
        }
      } else {
        await requestOTP(formattedPhone)
        sessionStorage.setItem("auth_provider", "local")
      }

      sessionStorage.setItem("pending_phone", formattedPhone)
      router.push("/auth/verify")
    } catch (err: any) {
      console.error("Error al enviar OTP:", err)
      resetRecaptcha("recaptcha-container")
      let errorMessage = "Error al enviar código. Intenta de nuevo."
      if (err.code === "auth/invalid-app-credential") {
        setRecaptchaSize("normal")
        errorMessage = "La verificación automática reCAPTCHA fue bloqueada por el navegador. Se ha activado el captcha visible: marca la casilla 'No soy un robot' y presiona de nuevo 'Enviar código de verificación'."
      } else if (err.code === "auth/unauthorized-domain") {
        errorMessage = "Este dominio no está autorizado para verificación SMS. Ingresa desde https://tec-360.tech e intenta de nuevo."
      } else if (err.code === "auth/operation-not-allowed" || err.message?.includes("SMS unable to be sent until this region enabled")) {
        errorMessage = `La región (${currentCountry.dialCode} ${currentCountry.name}) o el proveedor telefónico no está habilitado en Firebase. Activa la región en Firebase Console (Authentication > Sign-in method > Teléfono > SMS Region Policy) o registra el número en 'Números de teléfono para pruebas'.`
      } else if (err.code === "auth/billing-not-enabled") {
        errorMessage = "Para enviar SMS de producción, Firebase requiere activar el Plan Blaze (gratuito hasta 10.000 SMS/mes). Para pruebas de desarrollo, agrega tu número en Firebase Console en 'Números de teléfono para pruebas'."
      } else if (err.code === "auth/too-many-requests") {
        errorMessage =
          "Firebase bloqueó temporalmente esta línea por demasiados intentos (puede tardar varias horas). Intenta más tarde o usa otra línea."
      } else if (err.code === "auth/invalid-phone-number") {
        errorMessage = `El número telefónico no tiene un formato válido para SMS en ${currentCountry.name}.`
      } else if (err.code === "auth/quota-exceeded") {
        errorMessage = "Se ha superado la cuota de SMS de Firebase para este periodo."
      } else if (err.message) {
        errorMessage = err.message
      }
      setError(errorMessage)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 pt-24 pb-12 bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0]">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-5 inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>VOLVER AL INICIO</span>
        </Link>

        <div className="p-6 sm:p-8 rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D]">
          <div className="mb-7 text-center pb-5 border-b border-[#64748B]">
            <div className="flex items-center justify-center mb-4">
              <OrvaLogo size="md" tone="adaptive" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] font-display tracking-[-0.02em]">
              Ingresa tu número SMS
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1]">
              Recibirás un código de acceso de 6 dígitos por SMS.
            </p>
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
                <span
                  id="region-label"
                  className="text-xs font-mono font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  Región Operativa
                </span>
                <span className="text-[10px] font-mono font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] px-2 py-0.5 tabular-telemetry">
                  {currentCountry.dialCode} {currentCountry.name.toUpperCase()}
                </span>
              </div>

              <div
                role="group"
                aria-labelledby="region-label"
                className="neu-inset-light dark:neu-inset-dark grid grid-cols-2 gap-1.5 p-1 rounded-[6px] border border-[#64748B]"
              >
                <button
                  type="button"
                  aria-pressed={selectedCountry === "CO"}
                  onClick={() => handleSelectCountry("CO")}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-[4px] text-xs font-mono font-bold uppercase tracking-[0.06em] transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                    selectedCountry === "CO"
                      ? "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                      : "text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                  }`}
                >
                  <ColombiaFlag />
                  <span>COL (+57)</span>
                  {selectedCountry === "CO" && <Check className="w-3.5 h-3.5 ml-auto shrink-0" aria-hidden="true" />}
                </button>

                <button
                  type="button"
                  aria-pressed={selectedCountry === "MX"}
                  onClick={() => handleSelectCountry("MX")}
                  className={`flex items-center justify-center gap-2 py-2 px-3 rounded-[4px] text-xs font-mono font-bold uppercase tracking-[0.06em] transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                    selectedCountry === "MX"
                      ? "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                      : "text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                  }`}
                >
                  <MexicoFlag />
                  <span>MÉX (+52)</span>
                  {selectedCountry === "MX" && <Check className="w-3.5 h-3.5 ml-auto shrink-0" aria-hidden="true" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label
                htmlFor="phone"
                className="text-xs font-mono font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
              >
                Número Celular
              </Label>
              <div className="relative">
                <div className="absolute left-3.5 top-1/2 -translate-y-1/2 flex items-center gap-2 select-none border-r border-[#64748B] pr-2.5">
                  {selectedCountry === "CO" ? <ColombiaFlag /> : <MexicoFlag />}
                </div>
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "phone-error phone-help" : "phone-help"}
                  placeholder={currentCountry.placeholder}
                  value={phoneInput}
                  onChange={handlePhoneChange}
                  className="pl-14 font-mono tracking-wider text-sm h-12 tabular-telemetry"
                  disabled={isLoading}
                  maxLength={13}
                  autoFocus
                />
              </div>
              {errors.phone && (
                <p
                  id="phone-error"
                  role="alert"
                  className="border-l-2 border-l-[#D91E36] pl-2 text-xs font-medium text-[#D91E36] dark:text-[#E2E8F0] mt-1"
                >
                  {errors.phone.message}
                </p>
              )}
              <p id="phone-help" className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                {currentCountry.helperText}
              </p>
            </div>

            <Button
              type="submit"
              size="lg"
              className="w-full justify-between"
              disabled={isLoading || phoneInput.length < 13}
            >
              <span className="flex items-center gap-2.5">
                <StatusLed tone="violet" polarity="dark" />
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
                    <span>ENVIANDO CÓDIGO...</span>
                  </>
                ) : (
                  <>
                    <Smartphone className="h-4 w-4" aria-hidden="true" />
                    <span>ENVIAR CÓDIGO DE VERIFICACIÓN</span>
                  </>
                )}
              </span>
              <span aria-hidden="true">→</span>
            </Button>

            <div
              id="recaptcha-container"
              className={recaptchaSize === "normal" ? "my-3 flex justify-center min-h-[78px]" : ""}
            />
            {recaptchaSize === "normal" && (
              <p className="text-xs text-center font-medium text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-[3px] border-l-[#E9A100] p-2.5">
                Marca la casilla &quot;No soy un robot&quot; arriba y presiona de nuevo enviar.
              </p>
            )}

            {isLocalHost && (
              <div className="pt-3 border-t border-[#64748B] space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5 font-bold uppercase">
                    <Zap className="h-3.5 w-3.5 text-[#0B0B0D] dark:text-[#E9A100]" aria-hidden="true" />
                    ENTORNO LOCAL
                  </span>
                  <span className="font-bold bg-[#E9A100] text-[#0B0B0D] px-2 py-0.5 border border-[#0B0B0D] tabular-telemetry">
                    CÓDIGO: 123456
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDevBypass}
                  disabled={isLoading}
                  className="w-full h-10 text-xs font-mono font-bold"
                >
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Acceso Rápido Local (Bypass Firebase)</span>
                </Button>
              </div>
            )}
          </form>

          <div className="mt-6 space-y-4">
            <div className="p-3.5 flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] flex items-start gap-2.5">
              <Radio className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0 mt-0.5" aria-hidden="true" />
              <p className="text-xs text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
                Recibirás un SMS con una clave de un solo uso de 6 dígitos con vigencia de 5 minutos en tu operador móvil de {currentCountry.name}.
              </p>
            </div>

            <div className="text-center text-xs text-[#334155] dark:text-[#CBD5E1]">
              Al continuar confirmas nuestros{" "}
              <Link
                href="/terminos"
                className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                Términos de Servicio
              </Link>{" "}
              y{" "}
              <Link
                href="/privacidad"
                className="font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                Política de Privacidad
              </Link>
              .
            </div>
          </div>
        </div>

        <div className="mt-5 text-center">
          <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">
            ¿Ya recibiste un código activo?{" "}
            <Link
              href="/auth/verify"
              className="font-mono font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] underline underline-offset-4 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              Ingresar código ahora →
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
