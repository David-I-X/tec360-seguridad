import { Hero } from "@/components/hero"
import { Features } from "@/components/features"
import { Metadata } from "next"

export const metadata: Metadata = {
  title: "ORVA — Control & Asistencia Vehicular | Telemetría, Reacción 24/7 & Campo",
  description:
    "Ecosistema ORVA en Colombia: ORVA Live (instalación OEM oculta y telemetría GPS 10s), ORVA Campo (mecánica preventiva < 30 min en sitio), ORVA 24/7 (corte 0 km/h) y ORVA Flotas B2B con técnicos certificados.",
  openGraph: {
    title: "ORVA — Control & Asistencia Vehicular",
    description:
      "Instalaciones OEM ocultas, corte seguro a 0 km/h, reacción policial 24/7 y mecánica preventiva en sitio en toda Colombia.",
  },
}

export default function Home() {
  return (
    <main className="min-h-screen bg-[#0B0B0D] text-[#E2E8F0] overflow-x-clip">
      <Hero />
      <Features />
    </main>
  )
}
