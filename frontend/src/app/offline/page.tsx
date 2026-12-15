"use client"

import { useEffect } from "react"
import { WifiOff, RefreshCw } from "lucide-react"
import { OrvaLogo } from "@/components/brand/tec360-logo"
import { Button, StatusLed } from "@/components/ui/button"

export default function OfflinePage() {
  useEffect(() => {
    const interval = setInterval(() => {
      if (navigator.onLine) {
        window.location.href = "/"
      }
    }, 3000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="min-h-screen pt-24 pb-12 px-4 flex items-center justify-center bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0]">
      <div className="w-full max-w-md border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] rounded-none p-7 sm:p-8 text-center">
        <div className="flex justify-center pb-5 mb-6 border-b border-[#64748B]">
          <OrvaLogo size="sm" tone="adaptive" />
        </div>

        <div className="mx-auto mb-5 w-14 h-14 flex items-center justify-center border border-[#64748B] border-l-[3px] border-l-[#E9A100] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]">
          <WifiOff className="w-6 h-6" aria-hidden="true" />
        </div>

        <h1 className="font-display text-2xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
          Sin conexión
        </h1>

        <p className="mt-2 mb-6 text-sm text-[#334155] dark:text-[#CBD5E1] leading-relaxed">
          No tienes conexión a internet. Verifica tu red Wi-Fi o datos móviles y vuelve a intentar.
        </p>

        <Button
          type="button"
          size="lg"
          onClick={() => window.location.reload()}
          className="w-full"
        >
          <StatusLed tone="amber" polarity="dark" />
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          <span>Reintentar conexión</span>
        </Button>

        <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.08em] text-[#334155] dark:text-[#CBD5E1]">
          KROVAL — Reconectando automáticamente...
        </p>
      </div>
    </div>
  )
}
