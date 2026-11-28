"use client"

import { useState } from "react"
import { motion, useReducedMotion } from "framer-motion"
import { Flame, MapPin, ChevronDown, ChevronUp } from "lucide-react"
import { DemandHotspot } from "@/lib/api"
import { Button, StatusLed } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface DemandHotspotsWidgetProps {
  hotspots: DemandHotspot[]
}

export function DemandHotspotsWidget({ hotspots }: DemandHotspotsWidgetProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const shouldReduceMotion = useReducedMotion()

  if (!hotspots || hotspots.length === 0) {
    return null
  }

  const displayedHotspots = isExpanded ? hotspots : hotspots.slice(0, 3)

  return (
    <motion.section
      aria-label="Zonas de alta demanda en el Valle de Aburrá"
      initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={shouldReduceMotion ? { duration: 0 } : undefined}
      className="rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] p-4 sm:p-5 overflow-hidden space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0">
            <Flame className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex flex-wrap items-center gap-2">
              <StatusLed tone="amber" polarity="light" className="h-3.5 w-[4px] dark:border-[#E2E8F0]" />
              <span>Zonas de Alta Demanda · Valle de Aburrá</span>
              <Badge variant="amber">EN VIVO</Badge>
            </h2>
            <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5">
              Posiciónate cerca de estos sectores para recibir ofertas prioritarias inmediatas
            </p>
          </div>
        </div>

        {hotspots.length > 3 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded(!isExpanded)}
            className="self-start sm:self-auto rounded-none text-xs font-mono"
          >
            {isExpanded ? (
              <>
                <span>Menos</span>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            ) : (
              <>
                <span>Ver todas ({hotspots.length})</span>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              </>
            )}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {displayedHotspots.map((spot, idx) => {
          const isHigh = spot.urgency_level === "high"
          return (
            <div
              key={`${spot.zone_name}-${idx}`}
              className={`p-3 rounded-none bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] ${
                isHigh
                  ? "border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]"
                  : "border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-display font-bold text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-1.5 min-w-0">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                  <span className="truncate">{spot.zone_name}</span>
                </span>
                <Badge
                  variant={isHigh ? "destructive" : "amber"}
                  className="shrink-0 tabular-telemetry"
                >
                  {spot.active_requests_count} en cola
                </Badge>
              </div>
              <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-2 leading-snug">
                {spot.recommendation}
              </p>
            </div>
          )
        })}
      </div>
    </motion.section>
  )
}
