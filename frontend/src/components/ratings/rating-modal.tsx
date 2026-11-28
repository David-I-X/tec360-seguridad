"use client"

import { useState } from "react"
import { Star, Send, Loader2 } from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"

interface RatingModalProps {
  serviceId: string
  technicianName?: string
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const ratingLabels = ["", "Muy malo", "Malo", "Regular", "Bueno", "Excelente"]

export function RatingModal({
  serviceId,
  technicianName = "el técnico",
  isOpen,
  onClose,
  onSuccess,
}: RatingModalProps) {
  const [rating, setRating] = useState(0)
  const [hoveredRating, setHoveredRating] = useState(0)
  const [comment, setComment] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const { toast } = useToast()

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

  const handleSubmit = async () => {
    if (rating === 0) {
      toast({
        title: "Selecciona una calificación",
        description: "Por favor da al menos una estrella",
        variant: "destructive",
      })
      return
    }

    const token = localStorage.getItem("access_token")
    if (!token) return

    setIsSubmitting(true)
    try {
      const response = await fetch(`${API_URL}/ratings/services/${serviceId}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          rating,
          comment: comment.trim() || null,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.detail || "Error al enviar calificación")
      }

      toast({
        title: "Gracias por tu calificación",
        description: "Tu opinión respalda la calidad de nuestros especialistas.",
      })

      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Error al enviar calificación"
      toast({
        title: "Error",
        description: message,
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  const displayedRating = hoveredRating || rating

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSubmitting) onClose()
      }}
    >
      <DialogContent className="sm:max-w-md space-y-2">
        <DialogHeader className="text-center sm:text-center pr-8">
          <DialogTitle className="font-display text-xl font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
            ¿Cómo fue tu experiencia?
          </DialogTitle>
          <DialogDescription className="text-sm text-[#334155] dark:text-[#CBD5E1]">
            Califica el servicio de {technicianName}
          </DialogDescription>
        </DialogHeader>

        {/* Stars */}
        <div
          role="group"
          aria-label="Calificación en estrellas"
          className="flex justify-center gap-2 pt-2"
        >
          {[1, 2, 3, 4, 5].map((star) => {
            const active = star <= displayedRating
            return (
              <button
                key={star}
                type="button"
                aria-label={`Calificar con ${star} ${star === 1 ? "estrella" : "estrellas"}`}
                aria-pressed={rating === star}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoveredRating(star)}
                onMouseLeave={() => setHoveredRating(0)}
                className={`w-11 h-11 rounded-none border flex items-center justify-center transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                  active
                    ? "bg-[#E9A100] text-[#0B0B0D] border-[1.5px] border-[#0B0B0D]"
                    : "bg-[#E8ECF4] dark:bg-[#121317] text-[#334155] dark:text-[#CBD5E1] border-[#64748B] hover:bg-[#C8D0DF] dark:hover:bg-[#232429]"
                }`}
              >
                <Star
                  className={`h-5 w-5 ${active ? "fill-current" : ""}`}
                  aria-hidden="true"
                />
              </button>
            )
          })}
        </div>

        <div className="flex justify-center min-h-6">
          {displayedRating > 0 && (
            <Badge variant="amber" className="tabular-telemetry">
              {displayedRating}/5 — {ratingLabels[displayedRating]}
            </Badge>
          )}
        </div>

        <div className="space-y-1.5">
          <Label
            htmlFor="rating-comment"
            className="text-xs font-mono uppercase tracking-[0.06em] text-[#0B0B0D] dark:text-[#E2E8F0]"
          >
            Comentario (opcional)
          </Label>
          <Textarea
            id="rating-comment"
            placeholder="Cuéntanos más sobre tu experiencia (opcional)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            rows={3}
            maxLength={500}
            className="rounded-none resize-none"
          />
        </div>

        <div className="space-y-2 pt-2">
          <Button
            onClick={handleSubmit}
            disabled={rating === 0 || isSubmitting}
            className="w-full"
            size="lg"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                <span>Enviando...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Enviar Calificación</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full"
          >
            Calificar más tarde
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
