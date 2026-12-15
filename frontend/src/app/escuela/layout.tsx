import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "KROVAL Academia y Certificaciones",
  description:
    "Cursos técnicos, procedimientos de instalación y certificaciones en telemetría GPS 4G, dashcams HD y seguridad vehicular.",
}

export default function EscuelaLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
