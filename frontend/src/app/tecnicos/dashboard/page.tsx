"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { Shield } from "lucide-react"
import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import { TechnicianDashboard } from "@/components/technician/technician-dashboard"

function DashboardContent() {
  const { user, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && user?.role !== "technician" && user?.role !== "reaction_team") {
      router.push("/servicios")
    }
  }, [user, isLoading, router])

  if (isLoading) return null

  if (user?.role !== "technician" && user?.role !== "reaction_team") {
    return (
      <div
        role="alert"
        className="max-w-lg mx-auto p-6 rounded-none bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#D91E36] text-center font-mono text-xs text-[#0B0B0D] dark:text-[#E2E8F0] space-y-2"
      >
        <Shield className="h-6 w-6 mx-auto text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
        <h1 className="font-display text-base font-bold uppercase tracking-[0.08em]">
          Acceso Restringido
        </h1>
        <p className="text-[#334155] dark:text-[#CBD5E1]">
          Solo los técnicos certificados KROVAL pueden consultar esta consola.
        </p>
      </div>
    )
  }

  return <TechnicianDashboard />
}

export default function TechDashboardPage() {
  return (
    <ProtectedRoute requireOnboarding={true}>
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-12 px-4 sm:px-6 lg:px-8">
        <main>
          <DashboardContent />
        </main>
      </div>
    </ProtectedRoute>
  )
}
