"use client"

import { useState } from "react"
import { Play, Loader2, Bug } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

interface TrackingSimulatorProps {
  serviceId: string
  /** Service destination coordinates — simulation will end here */
  destLat: number
  destLng: number
}

/**
 * Development-only component that triggers simulated technician movement
 * via the backend /simulate/movement endpoint.
 */
export function TrackingSimulator({ serviceId, destLat, destLng }: TrackingSimulatorProps) {
  const [isSimulating, setIsSimulating] = useState(false)
  const { toast } = useToast()

  if (process.env.NODE_ENV === "production") return null

  const startSimulation = async () => {
    const token = localStorage.getItem("access_token")
    if (!token) {
      toast({ title: "Error", description: "No autenticado", variant: "destructive" })
      return
    }

    setIsSimulating(true)

    try {
      const response = await fetch(`${API_URL}/simulate/movement`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          service_id: serviceId,
          start_lat: destLat + 0.015,
          start_lng: destLng - 0.012,
          end_lat: destLat,
          end_lng: destLng,
          steps: 25,
          interval_seconds: 2.0,
        }),
      })

      if (response.ok) {
        const data = await response.json()
        toast({
          title: "Simulación iniciada",
          description: `${data.route.steps} pasos en ${data.route.duration_seconds}s`,
        })

        setTimeout(() => {
          setIsSimulating(false)
        }, (data.route.duration_seconds + 2) * 1000)
      } else {
        const err = await response.json()
        toast({
          title: "Error al simular",
          description: err.detail || "Fallo en servidor",
          variant: "destructive",
        })
        setIsSimulating(false)
      }
    } catch {
      toast({
        title: "Error de conexión",
        description: "No se pudo conectar al backend",
        variant: "destructive",
      })
      setIsSimulating(false)
    }
  }

  return (
    <div className="flex items-center gap-2 bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] rounded-none px-3 py-2 text-[#E2E8F0]">
      <Bug className="h-4 w-4 text-[#E9A100] shrink-0" aria-hidden="true" />
      <span className="text-xs font-mono flex-1">Dev: Simular movimiento</span>
      <Button
        size="sm"
        variant="secondary"
        className="h-7 text-xs bg-[#232429] text-[#E2E8F0] hover:bg-[#2B2E38] dark:bg-[#232429] dark:hover:bg-[#2B2E38] focus-visible:outline-[#E2E8F0]"
        onClick={startSimulation}
        disabled={isSimulating}
      >
        {isSimulating ? (
          <>
            <Loader2 className="h-3 w-3 motion-safe:animate-spin" aria-hidden="true" />
            <span>Simulando...</span>
          </>
        ) : (
          <>
            <Play className="h-3 w-3" aria-hidden="true" />
            <span>Iniciar</span>
          </>
        )}
      </Button>
    </div>
  )
}
