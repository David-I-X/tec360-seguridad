import type React from "react"
import type { Metadata, Viewport } from "next"
import { Archivo, Geist, Geist_Mono } from "next/font/google"
import { ThemeProvider } from "@/components/theme-provider"
import { AuthProvider } from "@/lib/auth-context"
import { ServiceWorkerRegistration } from "@/components/pwa/sw-register"
import { PushAutoRegister } from "@/components/pwa/push-auto-register"
import { GlobalServiceAcceptedBanner } from "@/components/notifications/global-service-accepted-banner"
import { Navbar } from "@/components/navbar"
import { AnalyticsProvider } from "@/components/analytics/analytics-provider"
import { Toaster } from "@/components/ui/toaster"
import { Toaster as HotToaster } from "react-hot-toast"
import "./globals.css"

const archivoFont = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
})

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
})

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
  display: "swap",
})

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#D8DEE9" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0B0D" },
  ],
}

export const metadata: Metadata = {
  metadataBase: new URL("https://tec-360.tech"),
  alternates: {
    canonical: "https://tec-360.tech",
  },
  title: {
    default: "KROVAL — Control & Asistencia Vehicular | KROVAL Live, Campo & 24/7",
    template: "%s | KROVAL",
  },
  description:
    "KROVAL (antes Tec360 Seguridad): telemetría Traccar 10s, instalación OEM oculta de GPS 4G, corte seguro a 0 km/h, reacción policial 24/7 y mecánica preventiva a domicilio con técnicos certificados.",
  keywords: [
    "KROVAL",
    "KROVAL Live",
    "KROVAL Campo",
    "KROVAL 24/7",
    "instalación de GPS",
    "GPS vehicular",
    "técnicos certificados",
    "mecánica básica a domicilio",
    "equipo de reacción vehicular",
    "rastreo satelital",
    "Medellín",
    "Colombia",
  ],
  authors: [{ name: "KROVAL · Control & Asistencia Vehicular" }],
  creator: "KROVAL",
  publisher: "KROVAL",
  formatDetection: {
    email: false,
    address: false,
    telephone: true,
  },
  openGraph: {
    title: "KROVAL — Control & Asistencia Vehicular",
    description:
      "Telemetría Traccar 10s, instalación OEM de GPS y cámaras, corte seguro 24/7 y mecánica preventiva en sitio con técnicos certificados en Colombia.",
    url: "https://tec-360.tech",
    siteName: "KROVAL",
    locale: "es_CO",
    type: "website",
    images: [
      {
        url: "/icons/og-image.png",
        width: 1200,
        height: 630,
        alt: "KROVAL — Control & Asistencia Vehicular con Técnicos Certificados",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "KROVAL — Control & Asistencia Vehicular",
    description:
      "KROVAL Live GPS 4G, corte seguro 24/7 y asistencia mecánica en sitio con técnicos certificados.",
    creator: "@tec360",
    images: ["/icons/og-image.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  manifest: "/manifest.json",
  appleWebApp: {
    title: "KROVAL",
    statusBarStyle: "black-translucent",
    capable: true,
  },
  icons: {
    icon: [
      { url: "/favicon.ico" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/icons/icon-192x192.png" }],
  },
}

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SecurityService",
  name: "KROVAL",
  alternateName: "Tec360 Seguridad",
  image: "https://tec-360.tech/icons/og-image.png",
  logo: "https://tec-360.tech/icons/icon-512x512.png",
  url: "https://tec-360.tech",
  telephone: "+573052156601",
  email: "tracktec.soporte@gmail.com",
  priceRange: "$$",
  address: {
    "@type": "PostalAddress",
    addressLocality: "Medellín",
    addressRegion: "Antioquia",
    addressCountry: "CO",
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 6.2088,
    longitude: -75.5671,
  },
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
      ],
      opens: "07:00",
      closes: "19:00",
    },
  ],
  description:
    "Servicio profesional de instalación de GPS vehicular, cámaras de seguridad, equipo de reacción 24/7 y mecánica básica a domicilio en Colombia con técnicos certificados.",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${archivoFont.variable} ${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="font-sans antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <AuthProvider>
            <Navbar />
            {children}
            <GlobalServiceAcceptedBanner />
            <PushAutoRegister />
          </AuthProvider>
          <Toaster />
          <HotToaster position="top-right" toastOptions={{ duration: 4000 }} />
          <ServiceWorkerRegistration />
          <AnalyticsProvider />
        </ThemeProvider>
      </body>
    </html>
  )
}
