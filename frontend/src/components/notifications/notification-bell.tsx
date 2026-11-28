"use client"

import { useState, useEffect, useRef } from "react"
import { AlertTriangle, Bell, CheckCheck, ClipboardList, Info, Loader2, X } from "lucide-react"
import { motion, AnimatePresence, useReducedMotion } from "framer-motion"
import { formatDistanceToNow } from "date-fns"
import { es } from "date-fns/locale"
import { useRouter } from "next/navigation"

import { Button, buttonVariants } from "@/components/ui/button"
import {
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    type Notification
} from "@/lib/notifications"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"

function renderNotificationTypeBadge(type: string) {
    switch (type) {
        case "service":
            return {
                stripe: "border-l-[#5A29E4]",
                icon: <Bell className="h-3.5 w-3.5" aria-hidden="true" />,
            }
        case "status":
            return {
                stripe: "border-l-[#E9A100]",
                icon: <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />,
            }
        case "alert":
            return {
                stripe: "border-l-[#D91E36]",
                icon: <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />,
            }
        default:
            return {
                stripe: "border-l-[#64748B]",
                icon: <Info className="h-3.5 w-3.5" aria-hidden="true" />,
            }
    }
}

export function NotificationBell() {
    const router = useRouter()
    const { user } = useAuth()
    const prefersReducedMotion = useReducedMotion()
    const [isOpen, setIsOpen] = useState(false)
    const [notifications, setNotifications] = useState<Notification[]>([])
    const [unreadCount, setUnreadCount] = useState(0)
    const [isLoading, setIsLoading] = useState(false)
    const dropdownRef = useRef<HTMLDivElement>(null)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)

    // Fetch unread count on mount and periodically
    useEffect(() => {
        if (!user) return
        fetchUnreadCount()
        const interval = setInterval(() => {
            if (typeof document !== "undefined" && document.visibilityState === "visible") {
                fetchUnreadCount()
            }
        }, 15000)
        return () => clearInterval(interval)
    }, [user])

    // Listen for live Push notifications from Service Worker
    useEffect(() => {
        const handleServiceWorkerMessage = (event: MessageEvent) => {
            if (event.data && event.data.type === "PUSH_RECEIVED") {
                // Vibrate for haptic feedback
                if ("vibrate" in navigator) {
                    navigator.vibrate(200)
                }
                // Play notification sound
                try {
                    const audio = new Audio("/notification.mp3")
                    audio.volume = 0.3
                    audio.play().catch(() => {})
                } catch {}
                fetchUnreadCount()
                if (isOpen) {
                    fetchNotifications()
                }
            }
        }
        
        if ("serviceWorker" in navigator) {
            navigator.serviceWorker.addEventListener("message", handleServiceWorkerMessage)
            return () => {
                navigator.serviceWorker.removeEventListener("message", handleServiceWorkerMessage)
            }
        }
    }, [isOpen])

    // Focus panel on open and close dropdown when clicking outside or pressing Escape
    useEffect(() => {
        const panelEl = panelRef.current
        let raf = 0
        if (isOpen && panelEl) {
            raf = requestAnimationFrame(() => {
                panelEl.focus()
            })
        }
        function handleClickOutside(event: MouseEvent) {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false)
            }
        }
        function handleKeyDown(event: KeyboardEvent) {
            if (!isOpen) return
            if (event.key === "Escape") {
                setIsOpen(false)
                triggerRef.current?.focus()
                return
            }
            if (event.key === "Tab" && panelEl) {
                const focusable = panelEl.querySelectorAll<HTMLElement>(
                    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
                )
                if (focusable.length === 0) {
                    event.preventDefault()
                    panelEl.focus()
                    return
                }
                const first = focusable[0]
                const last = focusable[focusable.length - 1]
                if (event.shiftKey) {
                    if (document.activeElement === first || document.activeElement === panelEl) {
                        event.preventDefault()
                        last.focus()
                    }
                } else if (document.activeElement === last) {
                    event.preventDefault()
                    first.focus()
                }
            }
        }
        document.addEventListener("mousedown", handleClickOutside)
        document.addEventListener("keydown", handleKeyDown)
        return () => {
            if (raf) cancelAnimationFrame(raf)
            document.removeEventListener("mousedown", handleClickOutside)
            document.removeEventListener("keydown", handleKeyDown)
        }
    }, [isOpen])

    const fetchUnreadCount = async () => {
        const count = await getUnreadCount()
        setUnreadCount(count)
    }

    const fetchNotifications = async () => {
        setIsLoading(true)
        const notifs = await getNotifications(15)
        setNotifications(notifs)
        setIsLoading(false)
    }

    const handleToggle = () => {
        const next = !isOpen
        setIsOpen(next)
        if (next) {
            void fetchNotifications()
        }
    }

    const handleNotificationClick = async (notification: Notification) => {
        if (!notification.is_read) {
            await markAsRead(notification.id)
            setNotifications(prev =>
                prev.map(n => n.id === notification.id ? { ...n, is_read: true } : n)
            )
            setUnreadCount(prev => Math.max(0, prev - 1))
        }

        // Navigate to service — role-aware routing
        if (notification.service_id) {
            const path = user?.role === "technician"
                ? `/tecnicos/servicio/${notification.service_id}`
                : `/servicios/${notification.service_id}`
            router.push(path)
            setIsOpen(false)
        }
    }

    const handleMarkAllRead = async () => {
        await markAllAsRead()
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })))
        setUnreadCount(0)
    }

    return (
        <div className="relative" ref={dropdownRef}>
            {/* Bell Trigger */}
            <button
                ref={triggerRef}
                type="button"
                onClick={handleToggle}
                aria-label={unreadCount > 0 ? `Notificaciones (${unreadCount} sin leer)` : "Notificaciones"}
                aria-expanded={isOpen}
                aria-haspopup="dialog"
                aria-controls="orva-notifications-panel"
                className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "relative h-9 w-9 rounded-[6px] border border-[#64748B] bg-transparent text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#16181D] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                )}
            >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                    <motion.span
                        aria-hidden="true"
                        initial={prefersReducedMotion ? { scale: 1 } : { scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
                        className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-[2px] bg-[#D91E36] text-[#FFFFFF] border border-[#0B0B0D] dark:border-[#E2E8F0] font-mono text-[10px] font-bold leading-none flex items-center justify-center tabular-telemetry"
                    >
                        {unreadCount > 9 ? "9+" : unreadCount}
                    </motion.span>
                )}
            </button>

            {/* Dropdown */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        ref={panelRef}
                        id="orva-notifications-panel"
                        role="dialog"
                        aria-modal="true"
                        aria-label="Centro de notificaciones"
                        tabIndex={-1}
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.95 }}
                        transition={{ duration: prefersReducedMotion ? 0 : 0.15 }}
                        className="fixed sm:absolute inset-x-2 sm:inset-x-auto top-16 sm:top-auto sm:right-0 sm:mt-2 sm:w-96 max-w-[calc(100vw-1rem)] bg-[#FFFFFF] dark:bg-[#16181D] text-[#0B0B0D] dark:text-[#E2E8F0] border border-[#64748B] rounded-none z-50 overflow-hidden focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#64748B] bg-[#D8DEE9] dark:bg-[#121317]">
                            <p className="font-display text-xs font-extrabold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                NOTIFICACIONES
                            </p>
                            <div className="flex items-center gap-1.5">
                                {unreadCount > 0 && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        className="h-7 px-2 font-mono text-[10px] font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                                        onClick={handleMarkAllRead}
                                    >
                                        <CheckCheck className="h-3.5 w-3.5 mr-1" aria-hidden="true" />
                                        Marcar leído
                                    </Button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsOpen(false)
                                        triggerRef.current?.focus()
                                    }}
                                    aria-label="Cerrar notificaciones"
                                    className="h-7 w-7 inline-flex items-center justify-center border border-[#64748B] rounded-[4px] bg-transparent text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#C8D0DF] dark:hover:bg-[#232429] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
                                >
                                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                            </div>
                        </div>

                        {/* Notifications List */}
                        <div className="max-h-[min(400px,calc(100dvh-8rem))] overflow-y-auto overscroll-contain">
                            {isLoading ? (
                                <div
                                    role="status"
                                    aria-label="Cargando notificaciones"
                                    className="flex justify-center items-center p-8"
                                >
                                    <Loader2
                                        className="h-5 w-5 animate-spin motion-reduce:animate-none text-[#0B0B0D] dark:text-[#E2E8F0]"
                                        aria-hidden="true"
                                    />
                                    <span className="sr-only">Cargando notificaciones</span>
                                </div>
                            ) : notifications.length === 0 ? (
                                <div className="p-8 text-center text-[#334155] dark:text-[#CBD5E1]">
                                    <Bell className="h-7 w-7 mx-auto mb-2" aria-hidden="true" />
                                    <p className="font-mono text-xs uppercase tracking-[0.08em] font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                        No tienes notificaciones
                                    </p>
                                </div>
                            ) : (
                                notifications.map((notification) => {
                                    const badge = renderNotificationTypeBadge(notification.notification_type)
                                    return (
                                        <button
                                            key={notification.id}
                                            type="button"
                                            onClick={() => handleNotificationClick(notification)}
                                            className={cn(
                                                "w-full text-left p-4 border-b border-[#64748B] last:border-b-0 cursor-pointer transition-colors motion-reduce:transition-none hover:bg-[#E8ECF4] dark:hover:bg-[#232429] focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                                                !notification.is_read
                                                    ? "bg-[#E8ECF4] dark:bg-[#121317]"
                                                    : "bg-[#FFFFFF] dark:bg-[#16181D]"
                                            )}
                                        >
                                            <div className="flex items-start gap-3">
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(
                                                        "h-7 w-7 shrink-0 border border-[#64748B] border-l-[3px] bg-[#D8DEE9] dark:bg-[#232429] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-center",
                                                        badge.stripe
                                                    )}
                                                >
                                                    {badge.icon}
                                                </span>
                                                <div className="flex-1 min-w-0">
                                                    <p
                                                        className={cn(
                                                            "text-sm text-[#0B0B0D] dark:text-[#E2E8F0]",
                                                            !notification.is_read ? "font-bold" : "font-medium"
                                                        )}
                                                    >
                                                        {notification.title}
                                                    </p>
                                                    <p className="text-xs text-[#334155] dark:text-[#CBD5E1] line-clamp-2 mt-0.5">
                                                        {notification.message}
                                                    </p>
                                                    <p className="font-mono text-[10px] uppercase tracking-[0.06em] text-[#334155] dark:text-[#CBD5E1] mt-1.5">
                                                        {formatDistanceToNow(new Date(notification.created_at), {
                                                            addSuffix: true,
                                                            locale: es
                                                        })}
                                                    </p>
                                                </div>
                                                {!notification.is_read && (
                                                    <>
                                                        <span
                                                            aria-hidden="true"
                                                            className="h-2.5 w-2.5 shrink-0 mt-1.5 rounded-[2px] bg-[#5A29E4] border border-[#0B0B0D] dark:border-[#E2E8F0]"
                                                        />
                                                        <span className="sr-only">Sin leer</span>
                                                    </>
                                                )}
                                            </div>
                                        </button>
                                    )
                                })
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}
