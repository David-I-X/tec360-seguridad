"use client"

import { useId } from "react"
import { motion } from "framer-motion"
import {
    Check,
    Shield,
    MapPin,
    Video,
    AlertTriangle,
    Droplets,
    Disc,
    BatteryCharging,
    OctagonAlert,
    Link2,
    Zap,
    Wrench,
    Package,
    Truck,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { StatusLed } from "@/components/ui/button"

interface ServiceType {
    id: string
    label: string
    subtitle?: string
    icon: React.ElementType
}

const installationServices: ServiceType[] = [
    { id: "camera_installation", label: "Dashcam Vehicular", subtitle: "Instalación nueva", icon: Video },
    { id: "alarm_installation", label: "Alarmas", subtitle: "Instalación nueva", icon: AlertTriangle },
    { id: "gps_installation", label: "GPS Satelital", subtitle: "Instalación nueva", icon: MapPin },
    { id: "camera_maintenance", label: "Mant. Dashcam", subtitle: "Revisión técnica", icon: Shield },
    { id: "alarm_maintenance", label: "Mant. Alarmas", subtitle: "Revisión técnica", icon: Shield },
    { id: "gps_maintenance", label: "Mant. GPS", subtitle: "Revisión técnica", icon: Shield },
]

const quickMechanicsServices: ServiceType[] = [
    { id: "oil_change", label: "Cambio de Aceite", subtitle: "Aceite + filtro (< 45 min)", icon: Droplets },
    { id: "tire_change", label: "Cambio de Llantas", subtitle: "Desvare / repuesto (< 30 min)", icon: Disc },
    { id: "battery_service", label: "Batería / Corriente", subtitle: "Inicio o reemplazo (< 30 min)", icon: BatteryCharging },
    { id: "brake_service", label: "Pastillas de Freno", subtitle: "Cambio y ajuste (< 1 hora)", icon: OctagonAlert },
    { id: "chain_kit_service", label: "Kit de Arrastre", subtitle: "Cadena moto (< 45 min)", icon: Link2 },
    { id: "spark_bulbs_wipers", label: "Vehículo no enciende", subtitle: "Falla de arranque (< 30 min)", icon: Zap },
]

interface ServiceTypeSelectorProps {
    selected: string
    onChange: (value: string) => void
    category?: "installations" | "mechanics"
    suppliesProvider?: "client" | "technician"
    onSuppliesProviderChange?: (value: "client" | "technician") => void
    suppliesNotes?: string
    onSuppliesNotesChange?: (value: string) => void
}

export function ServiceTypeSelector({
    selected,
    onChange,
    category = "installations",
    suppliesProvider = "client",
    onSuppliesProviderChange,
    suppliesNotes = "",
    onSuppliesNotesChange,
}: ServiceTypeSelectorProps) {
    const suppliesInputId = useId()
    const isMechanics = category === "mechanics"
    const items = isMechanics ? quickMechanicsServices : installationServices
    const ledTone = isMechanics ? "amber" : "violet"
    const activeBorderClass = isMechanics ? "border-l-[#E9A100]" : "border-l-[#5A29E4]"

    return (
        <div className="space-y-6">
            <div
                role="radiogroup"
                aria-label="Tipos de servicio"
                className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3"
            >
                {items.map((item) => {
                    const isSelected = selected === item.id
                    const Icon = item.icon

                    return (
                        <motion.button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={isSelected}
                            onClick={() => onChange(item.id)}
                            whileTap={{ scale: 0.985 }}
                            className={cn(
                                "relative flex flex-col items-start justify-between gap-3 rounded-[6px] p-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                                isSelected
                                    ? cn(
                                        "neu-inset-light dark:neu-inset-dark border-l-[3px] text-[#0B0B0D] dark:text-[#E2E8F0]",
                                        activeBorderClass
                                    )
                                    : "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0] hover:bg-[#FFFFFF] dark:hover:bg-[#2B2E38]"
                            )}
                        >
                            <div className="w-full flex items-center justify-between gap-2">
                                <div className="inline-flex items-center gap-2">
                                    <StatusLed
                                        tone={isSelected ? ledTone : "neutral"}
                                        className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                    />
                                    <span className="p-2 rounded-[6px] border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                        <Icon className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                </div>
                                {isSelected && (
                                    <Check
                                        className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0] shrink-0"
                                        aria-hidden="true"
                                    />
                                )}
                            </div>

                            <div className="space-y-1 w-full">
                                <span className="block text-xs sm:text-sm font-bold font-display text-[#0B0B0D] dark:text-[#E2E8F0] leading-tight">
                                    {item.label}
                                </span>
                                {item.subtitle && (
                                    <span className="block text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] leading-tight">
                                        {item.subtitle}
                                    </span>
                                )}
                            </div>
                        </motion.button>
                    )
                })}
            </div>

            {Boolean(selected) && (
                <div className="p-4 sm:p-5 rounded-none border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] space-y-4">
                    <div>
                        <p className="inline-flex items-center gap-2 text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wider mb-3">
                            <StatusLed
                                tone={ledTone}
                                className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                            />
                            <span>
                                {isMechanics
                                    ? "Telemetría de Repuestos · ¿Quién suministra el insumo?"
                                    : "Dispositivo de Seguridad · ¿Quién suministra el equipo?"}
                            </span>
                        </p>
                        <div
                            role="radiogroup"
                            aria-label="Suministro de equipos o repuestos"
                            className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                        >
                            <button
                                type="button"
                                role="radio"
                                aria-checked={suppliesProvider === "client"}
                                onClick={() => onSuppliesProviderChange?.("client")}
                                className={cn(
                                    "flex items-start gap-3 p-3.5 rounded-[6px] text-left transition-all cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                                    suppliesProvider === "client"
                                        ? cn("neu-inset-light dark:neu-inset-dark border-l-[3px]", activeBorderClass)
                                        : "neu-raised-light dark:neu-raised-dark"
                                )}
                            >
                                <StatusLed
                                    tone={suppliesProvider === "client" ? ledTone : "neutral"}
                                    className="border-[#0B0B0D] dark:border-[#E2E8F0] mt-0.5"
                                />
                                <Wrench
                                    className="h-4 w-4 shrink-0 text-[#0B0B0D] dark:text-[#E2E8F0] mt-0.5"
                                    aria-hidden="true"
                                />
                                <div>
                                    <p className="text-xs sm:text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] font-display">
                                        {isMechanics
                                            ? "Ya tengo el repuesto / insumo"
                                            : "Ya tengo el dispositivo / equipo"}
                                    </p>
                                    <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                                        {isMechanics
                                            ? "Solo requiero la mano de obra del técnico certificado"
                                            : "Solo requiero la instalación profesional del técnico certificado"}
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                role="radio"
                                aria-checked={suppliesProvider === "technician"}
                                onClick={() => onSuppliesProviderChange?.("technician")}
                                className={cn(
                                    "flex items-start gap-3 p-3.5 rounded-[6px] text-left transition-all cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                                    suppliesProvider === "technician"
                                        ? cn("neu-inset-light dark:neu-inset-dark border-l-[3px]", activeBorderClass)
                                        : "neu-raised-light dark:neu-raised-dark"
                                )}
                            >
                                <StatusLed
                                    tone={suppliesProvider === "technician" ? ledTone : "neutral"}
                                    className="border-[#0B0B0D] dark:border-[#E2E8F0] mt-0.5"
                                />
                                {isMechanics ? (
                                    <Truck
                                        className="h-4 w-4 shrink-0 text-[#0B0B0D] dark:text-[#E2E8F0] mt-0.5"
                                        aria-hidden="true"
                                    />
                                ) : (
                                    <Package
                                        className="h-4 w-4 shrink-0 text-[#0B0B0D] dark:text-[#E2E8F0] mt-0.5"
                                        aria-hidden="true"
                                    />
                                )}
                                <div>
                                    <p className="text-xs sm:text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0] font-display">
                                        {isMechanics
                                            ? "El técnico debe suministrarlo"
                                            : "El técnico debe suministrar el equipo"}
                                    </p>
                                    <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mt-0.5">
                                        {isMechanics
                                            ? "El técnico cotizará e incluirá el repuesto homologado"
                                            : "El técnico cotizará e incluirá el dispositivo homologado (GPS, Alarma o Dashcam)"}
                                    </p>
                                </div>
                            </button>
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor={suppliesInputId}
                            className="text-xs font-mono font-semibold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide block mb-1.5"
                        >
                            {isMechanics
                                ? "Referencia del repuesto / lubricante / medida"
                                : "Marca / Modelo / Referencia del dispositivo"}{" "}
                            <span className="text-[#334155] dark:text-[#CBD5E1] normal-case font-normal">
                                (opcional)
                            </span>
                        </label>
                        <Input
                            id={suppliesInputId}
                            placeholder={
                                isMechanics
                                    ? "Ej: Aceite 10W-40 sintético Motul, Llanta 205/55 R16, Batería 60Ah..."
                                    : "Ej: GPS Coban 303G, Dashcam 70mai A500S, Alarma Nemesis..."
                            }
                            value={suppliesNotes}
                            onChange={(e) => onSuppliesNotesChange?.(e.target.value)}
                            className="bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] font-mono text-xs rounded-[6px]"
                        />
                    </div>
                </div>
            )}
        </div>
    )
}
