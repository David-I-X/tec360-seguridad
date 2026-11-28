"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { GoogleMap, useLoadScript, Marker, InfoWindow } from "@react-google-maps/api"
import { Loader2, MapPin, ExternalLink } from "lucide-react"
import { useTheme } from "next-themes"
import Link from "next/link"
import { Button } from "@/components/ui/button"

export interface FleetServiceMarker {
  id: string
  title?: string
  status: string
  service_lat?: number
  service_lon?: number
  service_address?: string
}

interface FleetOverviewMapProps {
  services: FleetServiceMarker[]
  className?: string
}

const libraries: ("places")[] = ["places"]

const mapStyleLight: google.maps.MapTypeStyle[] = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", stylers: [{ color: "#D8DEE9" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#C8D0DF" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#334155" }] },
  { featureType: "landscape", stylers: [{ color: "#E8ECF4" }] },
]

const mapStyleDark: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#0B0B0D" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0B0B0D" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#CBD5E1" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#16181D" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#64748B" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#232429" }] },
  { featureType: "water", stylers: [{ color: "#121317" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "landscape", stylers: [{ color: "#121317" }] },
]

function getMarkerColor(status: string): string {
  if (["assigned", "en_route", "arrived", "in_progress"].includes(status)) return "#5A29E4"
  if (status === "quoted") return "#5A29E4"
  if (status === "pending") return "#E9A100"
  if (status === "completed" || status === "confirmed") return "#232429"
  if (status === "cancelled") return "#D91E36"
  return "#64748B"
}

function createMarkerSvg(color: string): string {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="36" height="46" viewBox="0 0 36 46">
  <path d="M18 0C8.06 0 0 8.06 0 18c0 13.5 18 28 18 28s18-14.5 18-28C36 8.06 27.94 0 18 0z" fill="${color}" stroke="#0B0B0D" stroke-width="1.5"/>
  <rect x="11" y="9" width="14" height="14" fill="#FFFFFF"/>
  <rect x="14" y="12" width="8" height="8" fill="${color}"/>
</svg>
`)}`
}

export function FleetOverviewMap({ services, className }: FleetOverviewMapProps) {
  const { isLoaded, loadError } = useLoadScript({
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY || "",
    libraries,
  })

  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  const isDark = mounted ? resolvedTheme === "dark" : true
  const mapRef = useRef<google.maps.Map | null>(null)
  const [activeService, setActiveService] = useState<FleetServiceMarker | null>(null)

  const validServices = services.filter(
    (s) => Boolean(s.service_lat && s.service_lon && (s.service_lat !== 0 || s.service_lon !== 0))
  )

  useEffect(() => {
    if (mapRef.current && isLoaded) {
      mapRef.current.setOptions({
        styles: isDark ? mapStyleDark : mapStyleLight,
      })
    }
  }, [isDark, isLoaded])

  const onMapLoad = useCallback(
    (map: google.maps.Map) => {
      mapRef.current = map
      map.setOptions({
        styles: resolvedTheme === "dark" ? mapStyleDark : mapStyleLight,
      })

      if (validServices.length > 0) {
        const bounds = new google.maps.LatLngBounds()
        validServices.forEach((s) => {
          if (s.service_lat !== undefined && s.service_lon !== undefined) {
            bounds.extend({ lat: s.service_lat, lng: s.service_lon })
          }
        })
        map.fitBounds(bounds, { top: 50, bottom: 50, left: 50, right: 50 })
        if (validServices.length === 1) {
          map.setZoom(14)
        }
      }
    },
    [validServices, resolvedTheme]
  )

  if (loadError) {
    return (
      <div className="h-[450px] w-full rounded-none flex flex-col items-center justify-center bg-[#FFFFFF] dark:bg-[#16181D] gap-2 border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-[#0B0B0D] dark:text-[#E2E8F0]">
        <MapPin className="h-8 w-8 text-[#D91E36]" aria-hidden="true" />
        <p className="text-sm font-semibold">Error al cargar el mapa de cobertura</p>
      </div>
    )
  }

  if (!isLoaded) {
    return (
      <div
        className="h-[450px] w-full rounded-none flex flex-col items-center justify-center bg-[#121317] gap-3 border border-[#64748B]"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="h-7 w-7 motion-safe:animate-spin text-[#E2E8F0]" aria-hidden="true" />
        <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#CBD5E1]">
          Cargando Mapa de Flota y Servicios...
        </span>
      </div>
    )
  }

  const defaultCenter =
    validServices.length > 0 && validServices[0].service_lat !== undefined && validServices[0].service_lon !== undefined
      ? { lat: validServices[0].service_lat, lng: validServices[0].service_lon }
      : { lat: 6.2442, lng: -75.5636 }

  return (
    <div
      className={`relative w-full rounded-none overflow-hidden border border-[#64748B] bg-[#121317] ${
        className || "h-[500px]"
      }`}
    >
      <GoogleMap
        mapContainerClassName="w-full h-full"
        center={defaultCenter}
        zoom={12}
        onLoad={onMapLoad}
        options={{
          disableDefaultUI: true,
          zoomControl: true,
          styles: isDark ? mapStyleDark : mapStyleLight,
          gestureHandling: "greedy",
        }}
      >
        {validServices.map((service) => {
          if (service.service_lat === undefined || service.service_lon === undefined) return null
          const color = getMarkerColor(service.status)
          return (
            <Marker
              key={service.id}
              position={{ lat: service.service_lat, lng: service.service_lon }}
              title={service.title}
              icon={{
                url: createMarkerSvg(color),
                scaledSize: new google.maps.Size(32, 40),
                anchor: new google.maps.Point(16, 40),
              }}
              onClick={() => setActiveService(service)}
            />
          )
        })}

        {activeService &&
          activeService.service_lat !== undefined &&
          activeService.service_lon !== undefined && (
            <InfoWindow
              position={{ lat: activeService.service_lat, lng: activeService.service_lon }}
              onCloseClick={() => setActiveService(null)}
            >
              <div className="p-1.5 max-w-xs text-[#0B0B0D]">
                <h4 className="font-display font-bold text-xs truncate mb-1">
                  {activeService.title}
                </h4>
                <p className="text-[11px] text-[#334155] mb-2 truncate">
                  {activeService.service_address || "Sin dirección"}
                </p>
                <Button asChild size="sm" className="w-full">
                  <Link href={`/servicios/${activeService.id}`}>
                    <span>Abrir Servicio</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </InfoWindow>
          )}
      </GoogleMap>

      {/* Forced-Dark Map Legend Overlay */}
      <div className="absolute bottom-3 left-3 bg-[#16181D] text-[#E2E8F0] rounded-none px-3 py-2 border border-[#64748B] text-[11px] font-mono flex flex-wrap items-center gap-3">
        <span className="flex items-center gap-1.5 font-medium">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-none bg-[#5A29E4] border border-[#E2E8F0] inline-block"
          />
          En Operación
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-none bg-[#E9A100] border border-[#0B0B0D] inline-block"
          />
          Pendiente
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-none bg-[#232429] border border-[#CBD5E1] inline-block"
          />
          Completado
        </span>
        <span className="flex items-center gap-1.5 font-medium">
          <span
            aria-hidden="true"
            className="w-2.5 h-2.5 rounded-none bg-[#D91E36] border border-[#E2E8F0] inline-block"
          />
          Cancelado
        </span>
      </div>
    </div>
  )
}
