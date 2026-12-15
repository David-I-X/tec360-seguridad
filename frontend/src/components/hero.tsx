"use client"

import React from "react"
import Link from "next/link"
import { StatusLed } from "@/components/ui/button"

export function Hero() {
  return (
    <section
      id="hero"
      className="relative bg-[#0B0B0D] text-[#E2E8F0] pt-24 pb-8 sm:pb-10 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col gap-6 sm:gap-8">
        {/* Display Header + Cloned Tactile Monochromatic Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-end">
          <div className="lg:col-span-7 flex flex-col gap-2">
            <h1 className="font-display font-black uppercase text-[clamp(3.6rem,9.2vw,6.8rem)] leading-[0.86] tracking-[-0.045em] text-[#E2E8F0]">
              KROVAL
            </h1>
            <p className="font-display font-bold uppercase text-lg sm:text-2xl tracking-[-0.02em] text-[#CBD5E1]">
              CONTROL &amp; ASISTENCIA VEHICULAR
            </p>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-5">
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-[1.6] max-w-[46ch]">
              Instalamos GPS oculto y cámaras, hacemos mecánica rápida a domicilio (batería, frenos y desvare) y recuperamos tu vehículo 24/7 en carros, motos y flotas.
            </p>

            {/* Cloned Tactile Monochromatic Controls Web + App */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <Link
                href="/servicios/nuevo?tipo=instalacion"
                className="neu-raised-dark inline-flex items-center justify-between gap-3 h-12 px-4 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#E2E8F0]"
              >
                <span className="inline-flex items-center gap-2.5">
                  <StatusLed tone="violet" polarity="dark" />
                  <span>SOLICITAR SERVICIO →</span>
                </span>
              </Link>

              <Link
                href="/gps"
                className="neu-raised-dark inline-flex items-center justify-center gap-2 h-12 px-5 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#E2E8F0]"
              >
                <span>VER RASTREO GPS →</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Pure Studio Fleet Trio Plate: Armored SUV + Heavy Cargo Truck + Motorcycle (Zero HUD Overlays) */}
        <div className="relative bg-[#0B0B0D] border border-[#64748B] overflow-hidden select-none">
          <picture className="block w-full">
            <source
              media="(min-width: 1024px)"
              srcSet="/images/landing/hero-fleet-trio-desktop-v4.png"
              width={2270}
              height={530}
            />
            <img
              src="/images/landing/hero-fleet-trio-v4.png"
              alt="Flota KROVAL en estudio oscuro: SUV blindada, camión de carga pesada B2B y motocicleta"
              width={1376}
              height={768}
              fetchPriority="high"
              className="w-full aspect-[16/9] lg:aspect-auto lg:h-[360px] object-cover object-center opacity-95 block"
            />
          </picture>

          {/* Subtle Bottom Edge Vignette blending into #0B0B0D */}
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
            style={{
              background:
                "linear-gradient(180deg, rgba(11,11,13,0) 0%, #0B0B0D 100%)",
            }}
            aria-hidden="true"
          />
        </div>
      </div>
    </section>
  )
}
