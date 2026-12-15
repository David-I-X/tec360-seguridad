"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { motion, useReducedMotion } from "framer-motion"
import {
  ArrowLeft,
  MapPin,
  Briefcase,
  Star,
  Clock,
  CheckCircle,
  Loader2,
  ShieldCheck,
  Award,
  Check,
} from "lucide-react"

import { ProtectedRoute } from "@/lib/auth-context"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface TechnicianPublicProfile {
  id?: string
  full_name?: string
  city?: string
  experience_years?: number
  bio?: string
  total_services?: number
  average_rating?: number
  service_radius_km?: number
  specializations?: string[]
}

interface TechnicianReview {
  id?: string
  client_name?: string
  rating: number
  comment?: string
  service_type?: string
}

const SPEC_LABELS: Record<string, string> = {
  gps_installation: "GPS 4G y Telemetría",
  gps_maintenance: "Mtto. GPS",
  alarm_installation: "Alarmas Perimétricas",
  alarm_maintenance: "Mtto. Alarma",
  camera_installation: "Dashcam HD Dual",
  camera_maintenance: "Mtto. Dashcam",
  oil_change: "Cambio de Aceite Sintético",
  tire_change: "Llantas y Desvare",
  battery_service: "Baterías 12V",
  brake_service: "Frenos y Seguridad",
  mecanica_rapida: "Mecánica Express",
  vehicle_recovery: "Reacción Inmediata 24/7",
}

function RatingBar({
  stars,
  count,
  total,
  reduceMotion,
}: {
  stars: number
  count: number
  total: number
  reduceMotion: boolean | null
}) {
  const pct = total > 0 ? Math.min(100, Math.max(0, (count / total) * 100)) : 0
  return (
    <div className="flex items-center gap-2 text-xs font-mono">
      <span className="w-3 text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
        {stars}
        <span className="sr-only"> estrellas:</span>
      </span>
      <Star
        className="w-3 h-3 fill-[#E9A100] text-[#0B0B0D] dark:text-[#E9A100] shrink-0"
        aria-hidden="true"
      />
      <div className="flex-1 h-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] overflow-hidden border border-[#64748B]">
        <motion.div
          className={`h-full w-full ${
            pct > 0
              ? "bg-[#5A29E4] dark:border-y dark:border-r-2 dark:border-[#E2E8F0]"
              : "bg-transparent"
          }`}
          initial={reduceMotion ? false : { x: "-100%" }}
          animate={{ x: `${pct - 100}%` }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { delay: 0.2 + stars * 0.05, duration: 0.45 }
          }
        />
      </div>
      <span className="w-6 text-right text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
        {count}
      </span>
    </div>
  )
}

function ReviewCard({ review }: { review: TechnicianReview }) {
  return (
    <div className="py-4 font-mono text-xs">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-none bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center font-bold text-sm text-[#FFFFFF] shrink-0">
          {(review.client_name || "C").charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 space-y-1.5 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
              {review.client_name || "Cliente KROVAL"}
            </p>
            <Badge variant="amber" className="tabular-telemetry shrink-0">
              <Star className="w-3 h-3 fill-current" aria-hidden="true" />
              <span>{review.rating}.0</span>
            </Badge>
          </div>
          {review.comment && (
            <p className="text-[#334155] dark:text-[#CBD5E1] font-sans text-xs leading-relaxed">
              &ldquo;{review.comment}&rdquo;
            </p>
          )}
          {review.service_type && (
            <Badge variant="secondary">
              {SPEC_LABELS[review.service_type] || review.service_type}
            </Badge>
          )}
        </div>
      </div>
    </div>
  )
}

function TechnicianProfileContent() {
  const params = useParams()
  const router = useRouter()
  const shouldReduceMotion = useReducedMotion()
  const [profile, setProfile] = useState<TechnicianPublicProfile | null>(null)
  const [reviews, setReviews] = useState<TechnicianReview[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const techId = params?.id as string
  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

  useEffect(() => {
    async function fetchTech() {
      if (!techId) {
        setIsLoading(false)
        return
      }
      setIsLoading(true)
      try {
        const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null
        let res = await fetch(`${API_URL}/technicians/${techId}/public`)
        if (!res.ok && token) {
          res = await fetch(`${API_URL}/technicians/${techId}`, {
            headers: { Authorization: `Bearer ${token}` },
          })
        }
        if (res.ok) {
          const data: TechnicianPublicProfile = await res.json()
          setProfile(data)
        } else {
          setProfile(null)
        }

        const revRes = await fetch(`${API_URL}/ratings/technicians/${techId}`)
        if (revRes.ok) {
          const revData = await revRes.json()
          setReviews(revData?.ratings || revData?.items || [])
        } else {
          setReviews([])
        }
      } catch {
        setProfile(null)
        setReviews([])
      } finally {
        setIsLoading(false)
      }
    }
    fetchTech()
  }, [techId, API_URL])

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[320px]">
        <h1 className="sr-only">Perfil de Especialista</h1>
        <div
          className="flex flex-col items-center justify-center gap-3"
          role="status"
          aria-live="polite"
        >
          <Loader2
            className="w-8 h-8 motion-safe:animate-spin text-[#0B0B0D] dark:text-[#E2E8F0]"
            aria-hidden="true"
          />
          <span className="text-xs font-mono uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1]">
            Cargando perfil de especialista...
          </span>
        </div>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto p-10 text-center rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] space-y-4">
        <ShieldCheck className="w-10 h-10 text-[#0B0B0D] dark:text-[#E2E8F0] mx-auto" aria-hidden="true" />
        <h1 className="font-display text-lg font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
          Perfil de técnico no encontrado
        </h1>
        <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
          No fue posible obtener la información pública de este especialista.
        </p>
        <Button type="button" onClick={() => router.back()}>
          Volver
        </Button>
      </div>
    )
  }

  const totalServices = profile.total_services ?? 0
  const avgRating = Number(profile.average_rating ?? 0)
  const distribution: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
  for (const r of reviews) {
    const star = Math.round(Number(r?.rating || 0))
    if (star >= 1 && star <= 5) {
      distribution[star] = (distribution[star] || 0) + 1
    }
  }

  return (
    <div className="space-y-6 font-sans">
      {/* Header / Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => router.back()}
          className="rounded-none font-mono text-xs"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Volver</span>
        </Button>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
          <StatusLed tone="amber" polarity="light" className="h-3.5 w-[4px] dark:border-[#E2E8F0]" />
          <span>Técnico Certificado KROVAL</span>
        </div>
      </div>

      {/* Profile Hero Card */}
      <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-16 h-16 rounded-none bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0] flex items-center justify-center text-[#FFFFFF] text-2xl font-extrabold font-mono shrink-0">
            {profile.full_name?.charAt(0) || "T"}
          </div>
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight">
                {profile.full_name}
              </h1>
              <Badge variant="secondary">
                <CheckCircle className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Verificado Oficial</span>
              </Badge>
            </div>
            <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-telemetry">
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{profile.city || "Colombia"}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1">
                <Briefcase className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{profile.experience_years ?? 0} años de experiencia</span>
              </span>
            </p>
          </div>
        </div>

        {profile.bio && (
          <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] font-sans leading-relaxed pt-4 border-t border-[#64748B]">
            {profile.bio}
          </p>
        )}
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 font-mono text-center">
        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-4">
          <CheckCircle className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] mx-auto mb-1.5" aria-hidden="true" />
          <p className="text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {totalServices}
          </p>
          <p className="text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] mt-0.5">
            Completados
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] rounded-none p-4">
          <Star
            className="w-5 h-5 fill-[#E9A100] text-[#0B0B0D] dark:text-[#E9A100] mx-auto mb-1.5"
            aria-hidden="true"
          />
          <p className="text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {avgRating > 0 ? avgRating.toFixed(2) : "—"}
          </p>
          <p className="text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] mt-0.5">
            Calificación Promedio
          </p>
        </div>

        <div className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] rounded-none p-4">
          <Clock className="w-5 h-5 text-[#0B0B0D] dark:text-[#E2E8F0] mx-auto mb-1.5" aria-hidden="true" />
          <p className="text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
            {profile.service_radius_km || 25} km
          </p>
          <p className="text-[10px] font-bold text-[#334155] dark:text-[#CBD5E1] uppercase tracking-[0.12em] mt-0.5">
            Radio Cobertura
          </p>
        </div>
      </div>

      {/* Specializations */}
      <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 space-y-3 font-mono">
        <h2 className="text-xs font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
          <Award className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Especialidades y Competencias Acreditadas</span>
        </h2>
        <div className="flex flex-wrap gap-2">
          {profile.specializations && profile.specializations.length > 0 ? (
            profile.specializations.map((spec) => (
              <Badge key={spec} variant="secondary">
                <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{SPEC_LABELS[spec] || spec}</span>
              </Badge>
            ))
          ) : (
            <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">
              Sin especialidades registradas.
            </p>
          )}
        </div>
      </section>

      {/* Rating breakdown */}
      <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 sm:p-6 space-y-4">
        <h2 className="text-xs font-mono font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2 tabular-telemetry">
          <Star
            className="w-4 h-4 fill-[#E9A100] text-[#0B0B0D] dark:text-[#E9A100] shrink-0"
            aria-hidden="true"
          />
          <span>Desglose de Calificaciones ({totalServices} evaluaciones)</span>
        </h2>
        <div className="flex flex-col sm:flex-row gap-6 items-center">
          <div className="text-center shrink-0 font-mono">
            <p className="text-4xl sm:text-5xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tabular-telemetry">
              {avgRating > 0 ? avgRating.toFixed(2) : "—"}
            </p>
            <div className="flex justify-center gap-1 mt-1.5" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((i) => (
                <Star
                  key={i}
                  className="w-4 h-4 fill-[#E9A100] text-[#0B0B0D] dark:text-[#E9A100]"
                />
              ))}
            </div>
            <p className="text-[10px] text-[#334155] dark:text-[#CBD5E1] mt-1.5">
              100% Clientes Verificados
            </p>
          </div>
          <div className="flex-1 space-y-2 w-full">
            {[5, 4, 3, 2, 1].map((star) => (
              <RatingBar
                key={star}
                stars={star}
                count={distribution[star] || 0}
                total={totalServices}
                reduceMotion={shouldReduceMotion}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Reviews */}
      <section className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none p-5 sm:p-6 space-y-4">
        <h2 className="text-xs font-mono font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
          <Star
            className="w-4 h-4 fill-[#E9A100] text-[#0B0B0D] dark:text-[#E9A100] shrink-0"
            aria-hidden="true"
          />
          <span>Reseñas Recientes de Clientes</span>
        </h2>
        <div>
          {reviews.length === 0 ? (
            <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] py-4 text-center">
              Aún no tiene reseñas registradas.
            </p>
          ) : (
            reviews.map((r, i) => (
              <motion.div
                key={r.id || i}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={shouldReduceMotion ? { duration: 0 } : { delay: i * 0.05 }}
                className="border-b border-[#64748B] last:border-0"
              >
                <ReviewCard review={r} />
              </motion.div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}

export default function TechnicianPublicProfilePage() {
  return (
    <ProtectedRoute>
      <div className="pt-24 pb-12 px-4 md:px-6 lg:px-8 min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0]">
        <main className="max-w-3xl mx-auto">
          <TechnicianProfileContent />
        </main>
      </div>
    </ProtectedRoute>
  )
}
