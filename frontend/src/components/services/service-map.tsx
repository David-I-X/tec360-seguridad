"use client"

import { useEffect, useRef, useState, useCallback, useMemo } from "react"
import {
  GoogleMap,
  useLoadScript,
  Marker,
  Polyline,
} from "@react-google-maps/api"
import { Loader2, MapPin, Navigation2 } from "lucide-react"
import { useTheme } from "next-themes"
import { cn } from "@/lib/utils"

interface ServiceMapProps {
  lat: number
  lng: number
  address?: string
  technicianLat?: number
  technicianLng?: number
  className?: string
  legendClassName?: string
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

const SERVICE_MARKER_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="40" height="52" viewBox="0 0 40 52">
  <path d="M20 0C8.95 0 0 8.95 0 20c0 15 20 32 20 32s20-17 20-32C40 8.95 31.05 0 20 0z" fill="#D91E36" stroke="#0B0B0D" stroke-width="1.5"/>
  <rect x="13" y="11" width="14" height="14" fill="#FFFFFF"/>
  <rect x="16" y="14" width="8" height="8" fill="#D91E36"/>
</svg>
`)}`

const TECHNICIAN_MARKER_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
  <rect x="4" y="4" width="32" height="32" fill="#5A29E4" stroke="#E2E8F0" stroke-width="2"/>
  <rect x="12" y="12" width="16" height="16" fill="#FFFFFF"/>
  <rect x="16" y="16" width="8" height="8" fill="#0B0B0D"/>
</svg>
`)}`

function useSmoothMarkerPosition(
  targetLat: number | undefined,
  targetLng: number | undefined,
  durationMs: number = 1500
): { lat: number; lng: number } | null {
  const [displayPos, setDisplayPos] = useState<{ lat: number; lng: number } | null>(null)
  const animRef = useRef<number | null>(null)
  const prevPosRef = useRef<{ lat: number; lng: number } | null>(null)

  useEffect(() => {
    if (targetLat === undefined || targetLng === undefined) return

    const target = { lat: targetLat, lng: targetLng }
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches

    if (!prevPosRef.current || prefersReducedMotion) {
      prevPosRef.current = target
      setDisplayPos(target)
      return
    }

    const start = { ...prevPosRef.current }
    const startTime = performance.now()

    if (animRef.current) cancelAnimationFrame(animRef.current)

    function animate(now: number) {
      const elapsed = now - startTime
      const progress = Math.min(elapsed / durationMs, 1)
      const eased = 1 - Math.pow(1 - progress, 3)

      const currentLat = start.lat + (target.lat - start.lat) * eased
      const currentLng = start.lng + (target.lng - start.lng) * eased

      setDisplayPos({ lat: currentLat, lng: currentLng })

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate)
      } else {
        prevPosRef.current = target
      }
    }

    animRef.current = requestAnimationFrame(animate)

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
  }, [targetLat, targetLng, durationMs])

  return displayPos
}

export default function ServiceMap({
  lat,
  lng,
  address,
  technicianLat,
  technicianLng,
  className,
  legendClassName,
}: ServiceMapProps) {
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
  const [osrmPath, setOsrmPath] = useState<{ lat: number; lng: number }[]>([])
  const [eta, setEta] = useState<string | null>(null)
  const [distance, setDistance] = useState<string | null>(null)
  const routeRequested = useRef(false)
  const lastRoutePos = useRef<{ lat: number; lng: number } | null>(null)

  const smoothTechPos = useSmoothMarkerPosition(technicianLat, technicianLng, 2000)

  useEffect(() => {
    if (mapRef.current && isLoaded) {
      mapRef.current.setOptions({
        styles: isDark ? mapStyleDark : mapStyleLight,
      })
    }
  }, [isDark, isLoaded])

  useEffect(() => {
    if (!isLoaded || !technicianLat || !technicianLng || !lat || !lng) return

    if (lastRoutePos.current) {
      const dlat = Math.abs(technicianLat - lastRoutePos.current.lat)
      const dlng = Math.abs(technicianLng - lastRoutePos.current.lng)
      if (dlat < 0.002 && dlng < 0.002 && routeRequested.current) return
    }

    async function fetchRoute() {
      try {
        const directionsService = new google.maps.DirectionsService()
        const result = await directionsService.route({
          origin: new google.maps.LatLng(technicianLat!, technicianLng!),
          destination: new google.maps.LatLng(lat!, lng!),
          travelMode: google.maps.TravelMode.DRIVING,
        })

        if (result.routes && result.routes.length > 0) {
          const route = result.routes[0]
          const path = route.overview_path.map((p) => ({ lat: p.lat(), lng: p.lng() }))

          setOsrmPath(path)
          routeRequested.current = true
          lastRoutePos.current = { lat: technicianLat!, lng: technicianLng! }

          if (route.legs && route.legs.length > 0) {
            const leg = route.legs[0]
            if (leg.duration) setEta(leg.duration.text)
            if (leg.distance) setDistance(leg.distance.text)
          }
          return
        }
      } catch (googleErr) {
        console.warn("[Map] Google Directions failed, falling back to OSRM:", googleErr)
      }

      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${technicianLng},${technicianLat};${lng},${lat}?overview=full&geometries=geojson`
        const res = await fetch(url)
        const data = await res.json()

        if (data.routes && data.routes.length > 0) {
          const route = data.routes[0]
          const coords = route.geometry.coordinates
          const path = coords.map((c: number[]) => ({ lat: c[1], lng: c[0] }))

          setOsrmPath(path)
          routeRequested.current = true
          lastRoutePos.current = { lat: technicianLat!, lng: technicianLng! }

          if (route.duration) {
            const mins = Math.round(route.duration / 60)
            setEta(mins > 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`)
          }
          if (route.distance) {
            setDistance((route.distance / 1000).toFixed(1) + " km")
          }
        }
      } catch (err) {
        console.warn("[Map] OSRM route fetch failed:", err)
        setOsrmPath([
          { lat: technicianLat!, lng: technicianLng! },
          { lat, lng },
        ])
      }
    }

    fetchRoute()
  }, [isLoaded, technicianLat, technicianLng, lat, lng])

  useEffect(() => {
    if (!mapRef.current || !smoothTechPos) return

    const bounds = new google.maps.LatLngBounds()
    bounds.extend({ lat, lng })
    bounds.extend(smoothTechPos)
    mapRef.current.fitBounds(bounds, {
      top: 80,
      bottom: 80,
      left: 50,
      right: 50,
    })
  }, [smoothTechPos, lat, lng])

  const onMapLoad = useCallback(
    (map: google.maps.Map) => {
      mapRef.current = map
      map.setOptions({
        styles: resolvedTheme === "dark" ? mapStyleDark : mapStyleLight,
      })
    },
    [resolvedTheme]
  )

  const polylineOptions = useMemo(
    () => ({
      strokeColor: "#5A29E4",
      strokeOpacity: 0.9,
      strokeWeight: 5,
    }),
    []
  )

  if (loadError) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] rounded-none gap-2 text-[#0B0B0D] dark:text-[#E2E8F0]",
          className || "h-[350px] w-full"
        )}
      >
        <MapPin className="h-8 w-8 text-[#D91E36]" aria-hidden="true" />
        <p className="text-sm font-semibold">Error cargando Google Maps</p>
        <p className="text-xs text-[#334155] dark:text-[#CBD5E1]">Verifica tu conexión a internet</p>
      </div>
    )
  }

  if (!isLoaded) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-[#121317] border border-[#64748B] rounded-none gap-3",
          className || "h-[350px] w-full"
        )}
        role="status"
        aria-live="polite"
      >
        <div className="w-12 h-12 rounded-none bg-[#16181D] border border-[#64748B] flex items-center justify-center">
          <Loader2 className="h-6 w-6 motion-safe:animate-spin text-[#E2E8F0]" aria-hidden="true" />
        </div>
        <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#CBD5E1]">
          Cargando mapa...
        </span>
      </div>
    )
  }

  if (lat === 0 && lng === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center bg-[#121317] border border-[#64748B] rounded-none gap-2 text-[#CBD5E1]",
          className || "h-[350px] w-full"
        )}
      >
        <MapPin className="h-8 w-8 text-[#CBD5E1]" aria-hidden="true" />
        <span className="text-xs font-mono uppercase tracking-[0.12em]">
          Ubicación no disponible
        </span>
      </div>
    )
  }

  return (
    <div className={cn("relative", className?.includes("h-full") && "w-full h-full")}>
      <GoogleMap
        mapContainerClassName={cn(
          "w-full rounded-none border border-[#64748B]",
          className || "h-[350px]"
        )}
        center={{ lat: lat || 6.2442, lng: lng || -75.5636 }}
        zoom={15}
        onLoad={onMapLoad}
        options={{
          disableDefaultUI: true,
          zoomControl: true,
          zoomControlOptions: {
            position:
              typeof google !== "undefined"
                ? google.maps.ControlPosition.RIGHT_CENTER
                : undefined,
          },
          styles: isDark ? mapStyleDark : mapStyleLight,
          gestureHandling: "greedy",
        }}
      >
        {osrmPath.length > 0 && <Polyline path={osrmPath} options={polylineOptions} />}

        <Marker
          position={{ lat, lng }}
          title={address || "Ubicación del Servicio"}
          icon={{
            url: SERVICE_MARKER_SVG,
            scaledSize: new google.maps.Size(36, 47),
            anchor: new google.maps.Point(18, 47),
          }}
          zIndex={1}
        />

        {smoothTechPos && (
          <Marker
            position={smoothTechPos}
            title="Técnico en camino"
            icon={{
              url: TECHNICIAN_MARKER_SVG,
              scaledSize: new google.maps.Size(40, 40),
              anchor: new google.maps.Point(20, 20),
            }}
            zIndex={2}
          />
        )}
      </GoogleMap>

      {/* Forced-Dark ETA + Distance Overlay */}
      {(eta || distance) && (
        <div className="absolute top-16 left-3 sm:left-4 z-10 bg-[#16181D] text-[#E2E8F0] rounded-none px-3 py-2 border border-[#64748B]">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold tabular-telemetry">
            <Navigation2 className="h-3.5 w-3.5 text-[#E2E8F0]" aria-hidden="true" />
            {eta && <span>{eta}</span>}
            {eta && distance && <span className="text-[#CBD5E1]">·</span>}
            {distance && <span className="text-[#CBD5E1] text-[11px]">{distance}</span>}
          </div>
        </div>
      )}

      {/* Forced-Dark Legend Overlay */}
      {smoothTechPos && (
        <div
          className={cn(
            "absolute bottom-4 left-3 sm:left-4 z-10 bg-[#16181D] text-[#E2E8F0] rounded-none px-3 py-1.5 border border-[#64748B] text-[11px] font-mono font-medium flex items-center gap-3",
            legendClassName
          )}
        >
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-none bg-[#D91E36] border border-[#E2E8F0] inline-block"
            />
            Destino
          </span>
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-none bg-[#5A29E4] border border-[#E2E8F0] inline-block"
            />
            Técnico
          </span>
        </div>
      )}
    </div>
  )
}
