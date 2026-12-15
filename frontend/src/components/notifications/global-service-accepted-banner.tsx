"use client"

import { useCallback, useEffect, useId, useRef, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { ArrowRight, CheckCircle2, X } from "lucide-react"
import { useReducedMotion } from "framer-motion"
import { useAuth } from "@/lib/auth-context"
import { getNotifications } from "@/lib/notifications"
import { getWsUrl } from "@/lib/websocket"
import { StatusLed } from "@/components/ui/button"

interface AcceptedAlertPayload {
  serviceId: string
  message: string
  createdAt: string
}

const SEEN_STORAGE_KEY = "orva_seen_accepted_services"
const DISMISSED_STORAGE_KEY = "orva_dismissed_accepted_pill"
const RECENT_WINDOW_MS = 5 * 60 * 1000

function readSeenSet(): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.sessionStorage.getItem(SEEN_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return new Set(Array.isArray(parsed) ? parsed.map(String) : [])
  } catch {
    return new Set()
  }
}

function markSeen(serviceId: string): void {
  if (typeof window === "undefined") return
  try {
    const seen = readSeenSet()
    seen.add(serviceId)
    window.sessionStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify([...seen].slice(-25)))
  } catch {
    // Ignore storage limits in private mode
  }
}

function isServiceAcceptedEvent(data: Record<string, unknown> | null | undefined): boolean {
  if (!data) return false
  if (data.status === "assigned") return true
  const msg = typeof data.message === "string" ? data.message.toLowerCase() : ""
  return data.notification_type === "status" && msg.includes("aceptó tu servicio")
}

function sanitizeAcceptanceMessage(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) {
    return "Un técnico certificado aceptó tu solicitud y ya está en preparación."
  }
  return raw.replace(/^[^\p{L}\p{N}¡¿]+/u, "").trim()
}

export function GlobalServiceAcceptedBanner() {
  const { isAuthenticated, user } = useAuth()
  const pathname = usePathname()
  const router = useRouter()
  const prefersReducedMotion = useReducedMotion()
  const titleId = useId()
  const popoverRef = useRef<HTMLDivElement>(null)
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const autoCollapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [activeAlert, setActiveAlert] = useState<AcceptedAlertPayload | null>(null)
  const [showBanner, setShowBanner] = useState(false)
  const [showPill, setShowPill] = useState(false)
  const [liveFallbackText, setLiveFallbackText] = useState("")

  const isClientUser =
    isAuthenticated &&
    !!user &&
    user.role !== "technician" &&
    user.role !== "reaction_team" &&
    user.role !== "company_admin"

  const announceAccessible = useCallback((message: string) => {
    if (typeof document === "undefined") return
    const text = `Técnico asignado a tu servicio. ${message}. Acciones disponibles.`
    const docAny = document as unknown as {
      ariaNotify?: (msg: string, opts?: { priority?: string }) => void
    }
    if (typeof docAny.ariaNotify === "function") {
      docAny.ariaNotify(text, { priority: "high" })
      setLiveFallbackText("")
    } else {
      setLiveFallbackText(text)
    }
  }, [])

  const triggerAcceptedAlert = useCallback(
    (payload: AcceptedAlertPayload) => {
      if (!payload.serviceId) return
      const alreadyViewingService = pathname === `/servicios/${payload.serviceId}`
      if (alreadyViewingService) {
        markSeen(payload.serviceId)
        setShowBanner(false)
        setShowPill(false)
        return
      }

      if (readSeenSet().has(payload.serviceId)) return
      markSeen(payload.serviceId)

      setActiveAlert(payload)
      setShowPill(true)
      try {
        window.sessionStorage.setItem(DISMISSED_STORAGE_KEY, JSON.stringify(payload))
      } catch {
        // Ignore storage errors
      }

      const hasOpenModalDialog =
        typeof document !== "undefined" && Boolean(document.querySelector("dialog[open]"))
      if (!hasOpenModalDialog) {
        setShowBanner(true)
        announceAccessible(payload.message)
      }
    },
    [announceAccessible, pathname]
  )

  // Clear banner and persistent pill when the user opens the active service
  useEffect(() => {
    if (!activeAlert) return
    if (pathname === `/servicios/${activeAlert.serviceId}`) {
      setShowBanner(false)
      setShowPill(false)
      try {
        window.sessionStorage.removeItem(DISMISSED_STORAGE_KEY)
      } catch {
        // Ignore
      }
    }
  }, [activeAlert, pathname])

  // Manage native Top-Layer Popover open/close safely
  useEffect(() => {
    const el = popoverRef.current as (HTMLDivElement & {
      showPopover?: () => void
      hidePopover?: () => void
    }) | null
    if (!el) return

    try {
      if (showBanner && activeAlert) {
        if (typeof el.showPopover === "function" && !el.matches(":popover-open")) {
          el.showPopover()
        }
      } else if (typeof el.hidePopover === "function" && el.matches(":popover-open")) {
        el.hidePopover()
      }
    } catch {
      // Fallback CSS positioning stays functional when Top-Layer API is unavailable
    }
  }, [showBanner, activeAlert])

  // Auto-collapse banner to compact persistent pill after 10s unless focused
  useEffect(() => {
    if (autoCollapseTimerRef.current) {
      clearTimeout(autoCollapseTimerRef.current)
      autoCollapseTimerRef.current = null
    }
    if (!showBanner) return

    autoCollapseTimerRef.current = setTimeout(() => {
      const activeEl = typeof document !== "undefined" ? document.activeElement : null
      if (popoverRef.current && activeEl && popoverRef.current.contains(activeEl)) {
        return
      }
      setShowBanner(false)
    }, 10000)

    return () => {
      if (autoCollapseTimerRef.current) {
        clearTimeout(autoCollapseTimerRef.current)
        autoCollapseTimerRef.current = null
      }
    }
  }, [showBanner])

  // Restore compact pill across client-side routes if user hasn't opened the service yet
  useEffect(() => {
    if (!isClientUser || typeof window === "undefined") return
    try {
      const raw = window.sessionStorage.getItem(DISMISSED_STORAGE_KEY)
      if (!raw) return
      const saved = JSON.parse(raw) as AcceptedAlertPayload
      if (saved?.serviceId && pathname !== `/servicios/${saved.serviceId}`) {
        setActiveAlert(saved)
        setShowPill(true)
      }
    } catch {
      // Ignore malformed storage
    }
  }, [isClientUser, pathname])

  const checkRecentUnreadAccepted = useCallback(async () => {
    if (!isClientUser) return
    const items = await getNotifications(5, true)
    const now = Date.now()
    for (const item of items) {
      if (!item.service_id) continue
      const ageMs = now - new Date(item.created_at).getTime()
      if (Number.isFinite(ageMs) && ageMs > RECENT_WINDOW_MS) continue
      if (isServiceAcceptedEvent({ notification_type: item.notification_type, message: item.message })) {
        triggerAcceptedAlert({
          serviceId: item.service_id,
          message: sanitizeAcceptanceMessage(item.message),
          createdAt: item.created_at,
        })
        break
      }
    }
  }, [isClientUser, triggerAcceptedAlert])

  // WebSocket /ws/user realtime connection for global client notifications
  useEffect(() => {
    if (!isClientUser || typeof window === "undefined") return

    let disposed = false
    let ws: WebSocket | null = null
    let attempts = 0

    const connect = () => {
      if (disposed) return
      const token = window.localStorage.getItem("access_token")
      if (!token) return

      const wsUrl = `${getWsUrl()}/ws/user?token=${encodeURIComponent(token)}`
      try {
        ws = new WebSocket(wsUrl)
        ws.onopen = () => {
          attempts = 0
          if (pingTimerRef.current) clearInterval(pingTimerRef.current)
          pingTimerRef.current = setInterval(() => {
            if (ws?.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({ type: "ping" }))
            }
          }, 30000)
        }

        ws.onmessage = (event) => {
          try {
            const parsed = JSON.parse(event.data) as {
              type?: string
              data?: Record<string, unknown>
            }
            if (parsed.type === "notification" && isServiceAcceptedEvent(parsed.data)) {
              const serviceId = String(parsed.data?.service_id || "")
              if (!serviceId) return
              triggerAcceptedAlert({
                serviceId,
                message: sanitizeAcceptanceMessage(parsed.data?.message),
                createdAt: String(parsed.data?.created_at || new Date().toISOString()),
              })
            }
          } catch {
            // Ignore malformed WS payloads
          }
        }

        ws.onclose = (ev) => {
          if (pingTimerRef.current) {
            clearInterval(pingTimerRef.current)
            pingTimerRef.current = null
          }
          if (!disposed && ev.code !== 1000 && ev.code !== 4001 && attempts < 5) {
            attempts += 1
            const delay = Math.min(1000 * 2 ** attempts, 30000)
            reconnectTimerRef.current = setTimeout(connect, delay)
          }
        }
      } catch {
        // Retry via visibilitychange / polling fallback
      }
    }

    connect()
    void checkRecentUnreadAccepted()

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkRecentUnreadAccepted()
      }
    }

    const handleSwPush = (event: MessageEvent) => {
      if (event.data?.type === "PUSH_RECEIVED") {
        void checkRecentUnreadAccepted()
      }
    }

    document.addEventListener("visibilitychange", handleVisibility)
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwPush)
    }

    return () => {
      disposed = true
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current)
      if (pingTimerRef.current) clearInterval(pingTimerRef.current)
      if (ws) ws.close(1000)
      document.removeEventListener("visibilitychange", handleVisibility)
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwPush)
      }
    }
  }, [checkRecentUnreadAccepted, isClientUser, triggerAcceptedAlert])

  if (!isClientUser) return null

  const targetHref = activeAlert ? `/servicios/${activeAlert.serviceId}` : "/servicios"

  const openAssignedService = () => {
    setShowBanner(false)
    setShowPill(false)
    try {
      window.sessionStorage.removeItem(DISMISSED_STORAGE_KEY)
    } catch {
      // Ignore
    }
    router.push(targetHref)
  }

  return (
    <>
      {/* Screen-reader live region fallback when ariaNotify is absent */}
      <div role="region" aria-label="Notificaciones de servicio" aria-live="polite" className="sr-only">
        {showBanner && liveFallbackText ? liveFallbackText : ""}
      </div>

      {/* Phase A: Top-Layer Native Popover Banner */}
      <div
        ref={popoverRef}
        {...({ popover: "manual" } as Record<string, string>)}
        role="region"
        aria-labelledby={titleId}
        hidden={!showBanner || !activeAlert}
        className="orva-accepted-popover fixed inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 top-[4.75rem] w-auto sm:w-[min(42rem,calc(100vw-2rem))] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] border-l-[4px] border-l-[#5A29E4] rounded-[6px] shadow-[0_12px_28px_rgba(7,8,10,0.45)] p-4 z-50"
      >
        {activeAlert && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="relative mt-1 shrink-0">
                {!prefersReducedMotion && (
                  <span
                    aria-hidden="true"
                    className="orva-led-pulse absolute inset-0 rounded-[2px] bg-[#5A29E4]"
                  />
                )}
                <StatusLed tone="violet" className="relative border-[#0B0B0D] dark:border-[#E2E8F0]" />
              </div>
              <div className="min-w-0">
                <p
                  id={titleId}
                  className="font-display font-bold text-base sm:text-lg leading-tight text-[#0B0B0D] dark:text-[#E2E8F0]"
                >
                  ¡Técnico asignado a tu servicio!
                </p>
                <p className="mt-1 text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] leading-snug">
                  {activeAlert.message}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={openAssignedService}
                className="neu-raised-light dark:neu-raised-dark inline-flex items-center gap-2 min-h-[44px] px-3.5 rounded-[6px] font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>VER TÉCNICO EN VIVO →</span>
              </button>

              <button
                type="button"
                aria-label="Cerrar aviso de servicio aceptado"
                onClick={() => setShowBanner(false)}
                className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] rounded-[6px] border border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#E8ECF4] dark:hover:bg-[#232429] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Phase B: Compact Persistent Capsule until user opens the service */}
      {showPill && activeAlert && !showBanner && pathname !== targetHref && (
        <div className="fixed right-3 sm:right-6 bottom-4 sm:bottom-6 z-40">
          <button
            type="button"
            onClick={openAssignedService}
            className="neu-raised-dark inline-flex items-center gap-2.5 min-h-[44px] px-4 rounded-[21px] text-[#E2E8F0] font-mono text-[11px] font-bold uppercase tracking-[0.1em] shadow-[0_8px_18px_rgba(7,8,10,0.55)] cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#E2E8F0]"
          >
            <StatusLed tone="violet" polarity="dark" />
            <span>Servicio aceptado · Ver técnico</span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  )
}
