"use client"

import { useState, useEffect, useMemo, useId, useRef } from "react"
import NextImage from "next/image"
import { useRouter, useSearchParams } from "next/navigation"
import { useForm, useWatch, type Resolver } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import * as z from "zod"
import { format, addDays, startOfDay, isSameDay } from "date-fns"
import { es } from "date-fns/locale"
import { motion, AnimatePresence } from "framer-motion"
import {
    Loader2,
    ArrowRight,
    ArrowLeft,
    MapPin,
    Check,
    Car,
    Bike,
    Truck,
    Hash,
    Clock,
    ShieldAlert,
    Radio,
    Wrench,
    Zap,
    Calendar,
    Camera,
    ChevronDown,
} from "lucide-react"
import dynamic from "next/dynamic"

import { cn } from "@/lib/utils"
import { createServiceRequest, fetchWithAuth } from "@/lib/api"
import { StatusLed } from "@/components/ui/button"
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { ServiceTypeSelector } from "@/components/services/service-type-selector"

const LocationPicker = dynamic(
    () => import("@/components/services/location-picker"),
    {
        ssr: false,
        loading: () => (
            <div className="h-[300px] w-full bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] animate-pulse" />
        ),
    }
)

interface SavedGpsVehicle {
    id: string
    plate: string
    alias?: string | null
    vehicle_type?: string | null
    model_name?: string | null
}

const vehicleTypes = [
    { value: "car", label: "Carro", icon: Car },
    { value: "motorcycle", label: "Moto", icon: Bike },
    { value: "heavy_cargo", label: "Carga Pesada", icon: Truck },
] as const

const QUICK_PRICE_PRESETS = [40000, 60000, 90000, 120000]

const TODAY = startOfDay(new Date())
const MAX_DATE = addDays(TODAY, 5)

function getDefaultTime(): string {
    const d = new Date()
    d.setHours(d.getHours() + 1)
    const mins = d.getMinutes()
    const roundedMins = mins < 30 ? 30 : 0
    if (mins >= 30) d.setHours(d.getHours() + 1)
    let h = d.getHours()
    if (h < 7) h = 8
    if (h > 20) h = 20
    const pad = (n: number) => n.toString().padStart(2, "0")
    return `${pad(h)}:${pad(h === 20 ? 0 : roundedMins)}`
}

const serviceSchema = z.object({
    service_type: z.string().trim().min(1, "Selecciona un tipo de servicio"),
    description: z.string().optional(),
    address: z.string().trim().min(5, "Ingresa una referencia de dirección (mín. 5 caracteres)"),
    estimated_price: z
        .number({
            required_error: "Ingresa el precio ofrecido",
            invalid_type_error: "Ingresa un número válido",
        })
        .min(30000, "El precio mínimo es $30.000 COP"),
    scheduled_date: z
        .date({
            required_error: "Selecciona una fecha preferida",
        })
        .refine((d) => startOfDay(d) >= TODAY, "No puedes seleccionar fechas pasadas")
        .refine((d) => startOfDay(d) <= MAX_DATE, "Máximo 5 días desde hoy"),
    scheduled_time: z.string().trim().min(1, "Selecciona una hora"),
    vehicle_type: z.string().trim().min(1, "Selecciona un tipo de vehículo"),
    vehicle_model: z.string().trim().min(2, "Ingresa el modelo del vehículo (mín. 2 caracteres)"),
    vehicle_plate: z.string().trim().min(5, "Ingresa una placa válida (mín. 5 caracteres)"),
    lat: z.number().optional(),
    lng: z.number().optional(),
})

export type ServiceValues = z.infer<typeof serviceSchema> & {
    vehiclePhotoFile?: File
}

const steps = [
    { id: 0, title: "Servicio" },
    { id: 1, title: "Vehículo" },
    { id: 2, title: "Ubicación" },
    { id: 3, title: "Detalles" },
]

const PILLAR_MODES = ["normal", "mechanics", "recovery"] as const

export function ServiceRequestForm() {
    const router = useRouter()
    const searchParams = useSearchParams()
    const baseId = useId()
    const tabRefs = useRef<Record<"normal" | "mechanics" | "recovery", HTMLButtonElement | null>>({
        normal: null,
        mechanics: null,
        recovery: null,
    })
    const [step, setStep] = useState(0)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [success, setSuccess] = useState(false)
    const [error, setError] = useState("")
    const [vehiclePhotoPreview, setVehiclePhotoPreview] = useState<string | null>(null)
    const [showDayPicker, setShowDayPicker] = useState(false)
    const [formMode, setFormMode] = useState<"normal" | "mechanics" | "recovery">("normal")
    const [suppliesProvider, setSuppliesProvider] = useState<"client" | "technician">("client")
    const [suppliesNotes, setSuppliesNotes] = useState("")
    const [savedVehicles, setSavedVehicles] = useState<SavedGpsVehicle[]>([])

    // Recovery-specific state
    const [recHasGps, setRecHasGps] = useState<"yes" | "no" | "unknown">("unknown")
    const [recVehicleColor, setRecVehicleColor] = useState("")
    const [recDistinctiveMarks, setRecDistinctiveMarks] = useState("")
    const [recPoliceReport, setRecPoliceReport] = useState("")
    const [recDescription, setRecDescription] = useState("")
    const [recAdditionalPhone, setRecAdditionalPhone] = useState("")
    const [recVehicleType, setRecVehicleType] = useState("motorcycle")
    const [recVehicleModel, setRecVehicleModel] = useState("")
    const [recVehiclePlate, setRecVehiclePlate] = useState("")
    const [recAddress, setRecAddress] = useState("")
    const [recLat, setRecLat] = useState<number | undefined>(undefined)
    const [recLng, setRecLng] = useState<number | undefined>(undefined)
    const [recSubmitting, setRecSubmitting] = useState(false)
    const [recError, setRecError] = useState("")
    const [recInvalidField, setRecInvalidField] = useState<"plate" | "model" | "address" | null>(null)
    const recPlateRef = useRef<HTMLInputElement | null>(null)
    const recModelRef = useRef<HTMLInputElement | null>(null)
    const recAddressRef = useRef<HTMLInputElement | null>(null)

    const defaultTime = useMemo(() => getDefaultTime(), [])

    const form = useForm<ServiceValues>({
        resolver: zodResolver(serviceSchema) as unknown as Resolver<ServiceValues>,
        defaultValues: {
            service_type: "",
            description: "",
            address: "",
            estimated_price: 60000,
            scheduled_date: new Date(),
            scheduled_time: defaultTime,
            vehicle_type: "car",
            vehicle_model: "",
            vehicle_plate: "",
            lat: undefined,
            lng: undefined,
            vehiclePhotoFile: undefined,
        },
    })

    const watchedPlate = useWatch({
        control: form.control,
        name: "vehicle_plate",
    })

    useEffect(() => {
        const tipo = (searchParams.get("tipo") || searchParams.get("type") || "").toLowerCase()
        const plateParam = searchParams.get("plate")

        if (tipo === "mecanica" || tipo === "mechanics") {
            setFormMode("mechanics")
        } else if (
            tipo === "recuperacion" ||
            tipo === "recovery" ||
            tipo === "vehicle_recovery"
        ) {
            setFormMode("recovery")
            if (plateParam) setRecHasGps("yes")
        } else if (tipo === "instalacion" || tipo === "installations") {
            setFormMode("normal")
        }

        if (plateParam) {
            const cleanPlate = plateParam.trim().toUpperCase()
            setRecVehiclePlate(cleanPlate)
            form.setValue("vehicle_plate", cleanPlate)
        }
    }, [form, searchParams])

    useEffect(() => {
        let active = true
        const loadSavedDevices = async () => {
            try {
                const res = await fetchWithAuth("/gps/my-devices")
                if (!res.ok || !active) return
                const data = (await res.json()) as { devices?: SavedGpsVehicle[] }
                if (active && Array.isArray(data.devices)) {
                    setSavedVehicles(data.devices)
                }
            } catch {
                // Opcional: si no hay sesión o flota previa, continuar manualmente
            }
        }
        void loadSavedDevices()
        return () => {
            active = false
        }
    }, [])

    const applySavedVehicle = (v: SavedGpsVehicle, target: "wizard" | "recovery") => {
        const normalizedType =
            v.vehicle_type === "motorcycle"
                ? "motorcycle"
                : v.vehicle_type === "heavy_cargo" || v.vehicle_type === "truck"
                    ? "heavy_cargo"
                    : "car"
        const plate = (v.plate || "").toUpperCase()
        const model = v.alias || v.model_name || ""

        if (target === "recovery") {
            setRecVehicleType(normalizedType === "heavy_cargo" ? "car" : normalizedType)
            setRecVehiclePlate(plate)
            if (model) setRecVehicleModel(model)
            setRecHasGps("yes")
            return
        }

        form.setValue("vehicle_type", normalizedType, { shouldValidate: true })
        form.setValue("vehicle_plate", plate, { shouldValidate: true })
        if (model) form.setValue("vehicle_model", model, { shouldValidate: true })
    }

    const handleVehiclePhoto = (file: File) => {
        form.setValue("vehiclePhotoFile", file)
        setVehiclePhotoPreview(URL.createObjectURL(file))
    }

    const handleGetLocation = () => {
        setRecError("")
        if (!navigator.geolocation) {
            setRecError("Tu navegador no soporta geolocalización. Ingresa la ubicación manualmente.")
            return
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setRecLat(position.coords.latitude)
                setRecLng(position.coords.longitude)
                setRecAddress("Ubicación por GPS actual")
            },
            () => {
                setRecError(
                    "No pudimos obtener tu ubicación. Verifica los permisos o escribe la dirección manualmente."
                )
            }
        )
    }

    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (form.formState.isDirty && !isSubmitting && !success) {
                e.preventDefault()
                e.returnValue = ""
            }
        }
        window.addEventListener("beforeunload", handleBeforeUnload)
        return () => window.removeEventListener("beforeunload", handleBeforeUnload)
    }, [form.formState.isDirty, isSubmitting, success])

    const nextStep = async () => {
        let isValid = false
        if (step === 0) {
            isValid = await form.trigger("service_type")
        } else if (step === 1) {
            isValid = await form.trigger(["vehicle_type", "vehicle_model", "vehicle_plate"])
            if (!isValid) {
                if (form.getFieldState("vehicle_model").invalid) form.setFocus("vehicle_model")
                else if (form.getFieldState("vehicle_plate").invalid) form.setFocus("vehicle_plate")
            }
        } else if (step === 2) {
            isValid = await form.trigger("address")
            if (!isValid) {
                form.setFocus("address")
            }
        } else {
            isValid = await form.trigger()
        }

        if (isValid) setStep((s) => s + 1)
    }

    const prevStep = () => setStep((s) => s - 1)

    const compressImage = (file: File, maxSizePx = 1200, quality = 0.82): Promise<Blob> => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.readAsDataURL(file)
            reader.onload = (event) => {
                const img = new Image()
                img.src = event.target?.result as string
                img.onload = () => {
                    const canvas = document.createElement("canvas")
                    let { width, height } = img

                    if (width > height) {
                        if (width > maxSizePx) {
                            height = Math.round((height * maxSizePx) / width)
                            width = maxSizePx
                        }
                    } else if (height > maxSizePx) {
                        width = Math.round((width * maxSizePx) / height)
                        height = maxSizePx
                    }

                    canvas.width = width
                    canvas.height = height
                    const ctx = canvas.getContext("2d")
                    ctx?.drawImage(img, 0, 0, width, height)

                    canvas.toBlob(
                        (blob) => {
                            if (blob) resolve(blob)
                            else reject(new Error("Canvas toBlob failed"))
                        },
                        "image/jpeg",
                        quality
                    )
                }
                img.onerror = (err) => reject(err)
            }
            reader.onerror = (err) => reject(err)
        })
    }

    async function onSubmit(data: ServiceValues) {
        setIsSubmitting(true)
        setError("")

        try {
            const typeLabel =
                {
                    camera_installation: "Instalación Dashcam",
                    alarm_installation: "Instalación de Alarma",
                    gps_installation: "Instalación de GPS",
                    camera_maintenance: "Mantenimiento Dashcam",
                    alarm_maintenance: "Mantenimiento Alarma",
                    gps_maintenance: "Mantenimiento GPS",
                    oil_change: "Cambio de Aceite y Filtro",
                    tire_change: "Cambio / Desvare de Llantas",
                    battery_service: "Batería (Inicio / Cambio)",
                    brake_service: "Pastillas y Ajuste de Frenos",
                    chain_kit_service: "Kit de Arrastre / Cadena",
                    spark_bulbs_wipers: "Vehículo no enciende",
                    other: "Servicio Técnico",
                }[data.service_type] || "Servicio"

            const vehicleLabel = vehicleTypes.find((v) => v.value === data.vehicle_type)?.label || ""

            const [hours, minutes] = data.scheduled_time.split(":").map(Number)
            const d = new Date(data.scheduled_date)
            d.setHours(hours, minutes, 0, 0)
            const pad = (n: number) => n.toString().padStart(2, "0")
            const localISO = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(hours)}:${pad(minutes)}:00`

            const title = `${typeLabel} - ${vehicleLabel} ${data.vehicle_model} - ${format(data.scheduled_date, "dd/MM/yyyy")}`

            const result = await createServiceRequest({
                service_type: data.service_type,
                title,
                description: data.description ?? "",
                service_address: data.address,
                service_city: "Medellín",
                service_lat: data.lat || 6.2442,
                service_lon: data.lng || -75.5636,
                scheduled_date: localISO,
                client_notes: data.description ?? "",
                vehicle_type: data.vehicle_type,
                vehicle_model: data.vehicle_model,
                vehicle_plate: data.vehicle_plate,
                estimated_price: data.estimated_price,
                service_metadata: {
                    service_category: formMode === "mechanics" ? "quick_mechanics" : "installations",
                    supplies_provider: suppliesProvider,
                    supplies_notes: suppliesNotes.trim() || null,
                },
            })

            if (data.vehiclePhotoFile && result.id) {
                try {
                    const compressedBlob = await compressImage(data.vehiclePhotoFile)
                    const compressedFile = new File([compressedBlob], data.vehiclePhotoFile.name, {
                        type: "image/jpeg",
                        lastModified: Date.now(),
                    })

                    const formData = new FormData()
                    formData.append("file", compressedFile)
                    formData.append("service_id", result.id)

                    const res = await fetchWithAuth("/uploads/vehicle-photo", {
                        method: "POST",
                        body: formData,
                    })
                    if (!res.ok) {
                        throw new Error(`Upload failed (${res.status})`)
                    }
                } catch (photoErr) {
                    console.error("Error al subir foto del vehículo:", photoErr)
                }
            }

            setSuccess(true)
            router.push(`/servicios/${result.id}/esperando`)
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Error al crear solicitud")
        } finally {
            setIsSubmitting(false)
        }
    }

    async function onRecoverySubmit() {
        setRecSubmitting(true)
        setRecError("")
        setRecInvalidField(null)
        try {
            if (!recVehicleType) {
                setRecError("Selecciona el tipo de vehículo")
                setRecSubmitting(false)
                return
            }
            if (recVehiclePlate.trim().length < 5) {
                setRecInvalidField("plate")
                setRecError("Ingresa una placa válida (mín. 5 caracteres)")
                recPlateRef.current?.focus()
                setRecSubmitting(false)
                return
            }
            if (recVehicleModel.trim().length < 2) {
                setRecInvalidField("model")
                setRecError("Ingresa el modelo del vehículo (mín. 2 caracteres)")
                recModelRef.current?.focus()
                setRecSubmitting(false)
                return
            }
            if (recHasGps !== "yes" && recAddress.trim().length < 5) {
                setRecInvalidField("address")
                setRecError("Ingresa la última ubicación vista (mín. 5 caracteres) o usa tu ubicación actual")
                recAddressRef.current?.focus()
                setRecSubmitting(false)
                return
            }

            const title = `Recuperación - ${recVehicleType === "motorcycle" ? "Moto" : "Carro"} ${recVehicleModel.trim()} (${recVehiclePlate.trim()})`

            const result = await createServiceRequest({
                service_type: "vehicle_recovery",
                title,
                description: recDescription || "Solicitud de recuperación de vehículo robado",
                service_address:
                    recHasGps === "yes" && !recAddress.trim()
                        ? "Seguimiento por GPS activo"
                        : recAddress.trim(),
                service_city: "Medellín",
                service_lat: recLat || 6.2442,
                service_lon: recLng || -75.5636,
                vehicle_type: recVehicleType,
                vehicle_model: recVehicleModel.trim(),
                vehicle_plate: recVehiclePlate.trim(),
                service_metadata: {
                    has_gps: recHasGps,
                    vehicle_color: recVehicleColor || null,
                    distinctive_marks: recDistinctiveMarks || null,
                    police_report_number: recPoliceReport || null,
                    additional_phone: recAdditionalPhone || null,
                },
            })

            setSuccess(true)
            router.push(`/servicios/${result.id}/esperando`)
        } catch (err: unknown) {
            setRecError(
                err instanceof Error ? err.message : "Error al crear solicitud de recuperación"
            )
        } finally {
            setRecSubmitting(false)
        }
    }

    const selectFormMode = (nextMode: "normal" | "mechanics" | "recovery") => {
        if (nextMode !== "recovery" && formMode !== nextMode) {
            form.setValue("service_type", "")
            setStep(0)
        }
        setFormMode(nextMode)
    }

    const handlePillarTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
        let nextIdx: number | null = null
        if (e.key === "ArrowRight") nextIdx = (idx + 1) % PILLAR_MODES.length
        else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + PILLAR_MODES.length) % PILLAR_MODES.length
        else if (e.key === "Home") nextIdx = 0
        else if (e.key === "End") nextIdx = PILLAR_MODES.length - 1
        if (nextIdx !== null) {
            e.preventDefault()
            const nextMode = PILLAR_MODES[nextIdx]
            selectFormMode(nextMode)
            tabRefs.current[nextMode]?.focus()
        }
    }

    const inputClass =
        "bg-[#E8ECF4] dark:bg-[#121317] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] rounded-[6px] font-mono text-sm"

    const isMechanics = formMode === "mechanics"
    const wizardLedTone = isMechanics ? "amber" : "violet"
    const wizardBorderClass = isMechanics ? "border-l-[#E9A100]" : "border-l-[#5A29E4]"

    return (
        <div className="max-w-2xl mx-auto">
            {/* ========== 3-PILLAR MODE SELECTOR ========== */}
            <div
                role="tablist"
                aria-label="Categoría de servicio"
                className="mb-8 grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
                <button
                    ref={(el) => {
                        tabRefs.current.normal = el
                    }}
                    type="button"
                    role="tab"
                    id={`${baseId}-tab-normal`}
                    aria-selected={formMode === "normal"}
                    aria-controls={`${baseId}-panel-service`}
                    tabIndex={formMode === "normal" ? 0 : -1}
                    onKeyDown={(e) => handlePillarTabKeyDown(e, 0)}
                    onClick={() => selectFormMode("normal")}
                    className={cn(
                        "flex flex-col items-start justify-center gap-1.5 p-4 rounded-[6px] transition-all duration-150 cursor-pointer text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                        formMode === "normal"
                            ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#5A29E4] text-[#0B0B0D] dark:text-[#E2E8F0]"
                            : "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0]"
                    )}
                >
                    <div className="flex items-center gap-2">
                        <StatusLed
                            tone={formMode === "normal" ? "violet" : "neutral"}
                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                        />
                        <Radio className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                        <span className="font-bold text-sm font-display">Instalaciones</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                        GPS, Dashcam y Alarmas
                    </span>
                </button>

                <button
                    ref={(el) => {
                        tabRefs.current.mechanics = el
                    }}
                    type="button"
                    role="tab"
                    id={`${baseId}-tab-mechanics`}
                    aria-selected={formMode === "mechanics"}
                    aria-controls={`${baseId}-panel-service`}
                    tabIndex={formMode === "mechanics" ? 0 : -1}
                    onKeyDown={(e) => handlePillarTabKeyDown(e, 1)}
                    onClick={() => selectFormMode("mechanics")}
                    className={cn(
                        "flex flex-col items-start justify-center gap-1.5 p-4 rounded-[6px] transition-all duration-150 cursor-pointer text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                        formMode === "mechanics"
                            ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#E9A100] text-[#0B0B0D] dark:text-[#E2E8F0]"
                            : "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0]"
                    )}
                >
                    <div className="flex items-center gap-2">
                        <StatusLed
                            tone={formMode === "mechanics" ? "amber" : "neutral"}
                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                        />
                        <Wrench className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                        <span className="font-bold text-sm font-display">Mecánica Básica</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                        Express (&lt; 45 min)
                    </span>
                </button>

                <button
                    ref={(el) => {
                        tabRefs.current.recovery = el
                    }}
                    type="button"
                    role="tab"
                    id={`${baseId}-tab-recovery`}
                    aria-selected={formMode === "recovery"}
                    aria-controls={`${baseId}-panel-recovery`}
                    tabIndex={formMode === "recovery" ? 0 : -1}
                    onKeyDown={(e) => handlePillarTabKeyDown(e, 2)}
                    onClick={() => selectFormMode("recovery")}
                    className={cn(
                        "flex flex-col items-start justify-center gap-1.5 p-4 rounded-[6px] transition-all duration-150 cursor-pointer text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]",
                        formMode === "recovery"
                            ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#D91E36] text-[#0B0B0D] dark:text-[#E2E8F0]"
                            : "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0]"
                    )}
                >
                    <div className="flex items-center gap-2">
                        <StatusLed
                            tone={formMode === "recovery" ? "red" : "neutral"}
                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                        />
                        <ShieldAlert
                            className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]"
                            aria-hidden="true"
                        />
                        <span className="font-bold text-sm font-display">Reacción 24/7</span>
                    </div>
                    <span className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1]">
                        Recuperación Inmediata
                    </span>
                </button>
            </div>

            {/* ========== RECOVERY FORM (TESLER SIMPLIFICADO) ========== */}
            {formMode === "recovery" ? (
                <form
                    role="tabpanel"
                    id={`${baseId}-panel-recovery`}
                    aria-labelledby={`${baseId}-tab-recovery`}
                    aria-label="Activar Recuperación Vehicular"
                    tabIndex={0}
                    noValidate
                    onSubmit={(e) => {
                        e.preventDefault()
                        void onRecoverySubmit()
                    }}
                    className="rounded-none border border-[#64748B] border-l-[3px] border-l-[#D91E36] bg-[#FFFFFF] dark:bg-[#16181D] p-5 sm:p-7 space-y-5"
                >
                    <div className="border-b border-[#64748B] pb-4 space-y-1.5">
                        <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                            <StatusLed tone="red" className="border-[#0B0B0D] dark:border-[#E2E8F0]" />
                            <span>PROTOCOLO DE REACCIÓN 24/7</span>
                        </div>
                        <h2 className="font-display text-2xl font-black uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                            Activar Recuperación Vehicular
                        </h2>
                        <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1]">
                            Completa los 3 datos esenciales para despachar al equipo de reacción de inmediato.
                        </p>
                    </div>

                    {savedVehicles.length > 0 && (
                        <div className="space-y-2">
                            <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#334155] dark:text-[#CBD5E1]">
                                Vehículos registrados en tu cuenta
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {savedVehicles.map((v) => {
                                    const active = recVehiclePlate === v.plate.toUpperCase()
                                    return (
                                        <button
                                            key={v.id}
                                            type="button"
                                            onClick={() => applySavedVehicle(v, "recovery")}
                                            className={cn(
                                                "inline-flex items-center gap-2 px-3 py-1.5 rounded-[6px] font-mono text-xs font-bold uppercase transition-all cursor-pointer",
                                                active
                                                    ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#D91E36]"
                                                    : "neu-raised-light dark:neu-raised-dark"
                                            )}
                                        >
                                            <StatusLed
                                                tone={active ? "red" : "neutral"}
                                                className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                            />
                                            <span>{v.plate}</span>
                                            {v.alias ? (
                                                <span className="text-[#334155] dark:text-[#CBD5E1] font-normal">
                                                    · {v.alias}
                                                </span>
                                            ) : null}
                                        </button>
                                    )
                                })}
                            </div>
                        </div>
                    )}

                    {/* 1. Vehicle type */}
                    <div>
                        <label className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide block mb-2">
                            1. Tipo de Vehículo *
                        </label>
                        <div
                            role="radiogroup"
                            aria-label="Tipo de vehículo"
                            aria-required="true"
                            className="grid grid-cols-2 gap-3"
                        >
                            {[
                                { value: "motorcycle", label: "Moto", icon: Bike },
                                { value: "car", label: "Carro", icon: Car },
                            ].map((vt) => {
                                const Icon = vt.icon
                                const active = recVehicleType === vt.value
                                return (
                                    <button
                                        key={vt.value}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        onClick={() => setRecVehicleType(vt.value)}
                                        className={cn(
                                            "flex items-center justify-center gap-2.5 p-3.5 rounded-[6px] transition-all cursor-pointer",
                                            active
                                                ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#D91E36]"
                                                : "neu-raised-light dark:neu-raised-dark"
                                        )}
                                    >
                                        <StatusLed
                                            tone={active ? "red" : "neutral"}
                                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                        />
                                        <Icon className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                                        <span className="text-sm font-bold font-display text-[#0B0B0D] dark:text-[#E2E8F0]">
                                            {vt.label}
                                        </span>
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    {/* 2. Placa + Modelo */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label
                                htmlFor={`${baseId}-rec-plate`}
                                className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide block mb-1.5"
                            >
                                2. Placa *
                            </label>
                            <Input
                                ref={recPlateRef}
                                id={`${baseId}-rec-plate`}
                                name="rec_vehicle_plate"
                                required
                                aria-required="true"
                                aria-invalid={recInvalidField === "plate"}
                                placeholder="ABC123"
                                className={cn(inputClass, "uppercase tracking-wider font-bold")}
                                maxLength={10}
                                value={recVehiclePlate}
                                onChange={(e) => {
                                    setRecInvalidField(null)
                                    setRecError("")
                                    setRecVehiclePlate(e.target.value.toUpperCase())
                                }}
                            />
                        </div>
                        <div>
                            <label
                                htmlFor={`${baseId}-rec-model`}
                                className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide block mb-1.5"
                            >
                                Modelo *
                            </label>
                            <Input
                                ref={recModelRef}
                                id={`${baseId}-rec-model`}
                                name="rec_vehicle_model"
                                required
                                aria-required="true"
                                aria-invalid={recInvalidField === "model"}
                                placeholder="Ej: Honda CB 190R"
                                className={inputClass}
                                value={recVehicleModel}
                                onChange={(e) => {
                                    setRecInvalidField(null)
                                    setRecError("")
                                    setRecVehicleModel(e.target.value)
                                }}
                            />
                        </div>
                    </div>

                    {/* 3. Has GPS? */}
                    <div className="space-y-3">
                        <span className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide block">
                            3. ¿Tiene GPS KROVAL / Traccar activo?
                        </span>
                        <div role="radiogroup" aria-label="Estado de GPS" className="grid grid-cols-3 gap-2">
                            {(["yes", "no", "unknown"] as const).map((opt) => {
                                const active = recHasGps === opt
                                return (
                                    <button
                                        key={opt}
                                        type="button"
                                        role="radio"
                                        aria-checked={active}
                                        onClick={() => setRecHasGps(opt)}
                                        className={cn(
                                            "py-2.5 px-3 rounded-[6px] text-xs font-mono font-bold uppercase transition-all cursor-pointer inline-flex items-center justify-center gap-2",
                                            active
                                                ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#D91E36]"
                                                : "neu-raised-light dark:neu-raised-dark"
                                        )}
                                    >
                                        <StatusLed
                                            tone={active ? "red" : "neutral"}
                                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                        />
                                        <span>{opt === "yes" ? "Sí" : opt === "no" ? "No" : "No sé"}</span>
                                    </button>
                                )
                            })}
                        </div>

                        {recHasGps !== "yes" && (
                            <div className="bg-[#E8ECF4] dark:bg-[#121317] p-4 border border-[#64748B] space-y-3">
                                <label
                                    htmlFor={`${baseId}-rec-address`}
                                    className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide block"
                                >
                                    Última ubicación vista *
                                </label>
                                <div className="relative">
                                    <MapPin
                                        className="absolute left-3 top-2.5 h-4 w-4 text-[#334155] dark:text-[#CBD5E1]"
                                        aria-hidden="true"
                                    />
                                    <Input
                                        ref={recAddressRef}
                                        id={`${baseId}-rec-address`}
                                        name="rec_address"
                                        required
                                        aria-required="true"
                                        aria-invalid={recInvalidField === "address"}
                                        className={cn(inputClass, "pl-9 bg-[#FFFFFF] dark:bg-[#16181D]")}
                                        placeholder="Ej: Barrio Castilla, frente al centro comercial..."
                                        value={recAddress}
                                        onChange={(e) => {
                                            setRecInvalidField(null)
                                            setRecError("")
                                            setRecAddress(e.target.value)
                                        }}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={handleGetLocation}
                                    className="w-full h-10 neu-raised-light dark:neu-raised-dark rounded-[6px] px-4 font-mono text-xs font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <StatusLed
                                        tone="red"
                                        className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                    />
                                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>Obtener mi ubicación actual</span>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Divulgación progresiva: detalles policiales y señas opcionales */}
                    <details className="border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] p-4 group">
                        <summary className="flex items-center justify-between gap-2 cursor-pointer font-mono text-xs font-bold uppercase tracking-[0.08em] text-[#0B0B0D] dark:text-[#E2E8F0] list-none">
                            <span>Datos policiales y señas particulares (opcional)</span>
                            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                        </summary>
                        <div className="mt-4 pt-4 border-t border-[#64748B] space-y-4">
                            <div>
                                <label
                                    htmlFor={`${baseId}-rec-police`}
                                    className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide block mb-1"
                                >
                                    N° Denuncia Policial (123)
                                </label>
                                <p className="text-[11px] text-[#334155] dark:text-[#CBD5E1] mb-2">
                                    Puedes activarnos primero y adjuntar el radicado policial al comunicarte con la línea 123.
                                </p>
                                <Input
                                    id={`${baseId}-rec-police`}
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    placeholder="Ej: 202500123"
                                    value={recPoliceReport}
                                    onChange={(e) => setRecPoliceReport(e.target.value.replace(/[^0-9]/g, ""))}
                                    className={cn(inputClass, "bg-[#FFFFFF] dark:bg-[#16181D]")}
                                />
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label
                                        htmlFor={`${baseId}-rec-color`}
                                        className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] uppercase block mb-1"
                                    >
                                        Color del vehículo
                                    </label>
                                    <Input
                                        id={`${baseId}-rec-color`}
                                        placeholder="Ej: Rojo, Negro mate"
                                        className={cn(inputClass, "bg-[#FFFFFF] dark:bg-[#16181D]")}
                                        value={recVehicleColor}
                                        onChange={(e) => setRecVehicleColor(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor={`${baseId}-rec-marks`}
                                        className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] uppercase block mb-1"
                                    >
                                        Marcas distintivas
                                    </label>
                                    <Input
                                        id={`${baseId}-rec-marks`}
                                        placeholder="Calcomanías, rayones, accesorios..."
                                        className={cn(inputClass, "bg-[#FFFFFF] dark:bg-[#16181D]")}
                                        value={recDistinctiveMarks}
                                        onChange={(e) => setRecDistinctiveMarks(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor={`${baseId}-rec-phone`}
                                    className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] uppercase block mb-1"
                                >
                                    Teléfono Alterno
                                </label>
                                <Input
                                    id={`${baseId}-rec-phone`}
                                    type="tel"
                                    placeholder="Ej: 300 123 4567"
                                    className={cn(inputClass, "bg-[#FFFFFF] dark:bg-[#16181D]")}
                                    value={recAdditionalPhone}
                                    onChange={(e) => setRecAdditionalPhone(e.target.value)}
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor={`${baseId}-rec-desc`}
                                    className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1] uppercase block mb-1"
                                >
                                    Información adicional
                                </label>
                                <Textarea
                                    id={`${baseId}-rec-desc`}
                                    placeholder="Dirección de fuga o detalle clave para el equipo..."
                                    className="resize-none min-h-[76px] text-xs font-mono bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1] rounded-[6px]"
                                    value={recDescription}
                                    onChange={(e) => setRecDescription(e.target.value)}
                                />
                            </div>
                        </div>
                    </details>

                    {recError && (
                        <div
                            role="alert"
                            className="p-3 border border-[#D91E36] bg-[#E8ECF4] dark:bg-[#121317] text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2"
                        >
                            <StatusLed tone="red" className="border-[#0B0B0D] dark:border-[#E2E8F0]" />
                            <span>{recError}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={recSubmitting}
                        className="w-full h-12 neu-raised-light dark:neu-raised-dark rounded-[6px] px-5 font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
                    >
                        <StatusLed tone="red" className="border-[#0B0B0D] dark:border-[#E2E8F0]" />
                        {recSubmitting ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                <span>ACTIVANDO EQUIPO DE REACCIÓN...</span>
                            </>
                        ) : (
                            <span>ACTIVAR EQUIPO DE REACCIÓN 24/7 →</span>
                        )}
                    </button>
                </form>
            ) : (
                /* ========== NORMAL / MECHANICS WIZARD ========== */
                <div
                    role="tabpanel"
                    id={`${baseId}-panel-service`}
                    aria-labelledby={`${baseId}-tab-${formMode}`}
                    tabIndex={0}
                    className="space-y-6"
                >
                    {/* Uniform Connectedness Stepper */}
                    <nav aria-label="Progreso de solicitud" className="relative pb-2">
                        <div className="relative flex items-center justify-between">
                            <div className="absolute left-4 right-4 top-4 h-[2px] bg-[#64748B] -z-0" />
                            <div
                                className={cn(
                                    "absolute left-4 top-4 h-[2px] transition-all duration-300 -z-0",
                                    isMechanics
                                        ? "bg-[#0B0B0D] dark:bg-[#E9A100]"
                                        : "bg-[#5A29E4] dark:bg-[#E2E8F0]"
                                )}
                                style={{
                                    width: `calc((100% - 2rem) * ${step / (steps.length - 1)})`,
                                }}
                            />
                            {steps.map((s, i) => {
                                const isDoneOrActive = i <= step
                                return (
                                    <div
                                        key={s.id}
                                        className="relative z-10 flex flex-col items-center gap-1.5"
                                    >
                                        <div
                                            className={cn(
                                                "w-8 h-8 rounded-[6px] flex items-center justify-center font-mono text-xs font-bold border transition-colors",
                                                isDoneOrActive
                                                    ? cn(
                                                          "bg-[#FFFFFF] dark:bg-[#232429] text-[#0B0B0D] dark:text-[#E2E8F0] border-[#0B0B0D] dark:border-[#E2E8F0] border-l-[3px]",
                                                          wizardBorderClass
                                                      )
                                                    : "bg-[#E8ECF4] dark:bg-[#121317] border-[#64748B] text-[#334155] dark:text-[#CBD5E1]"
                                            )}
                                        >
                                            {i + 1}
                                        </div>
                                        <span
                                            className={cn(
                                                "font-mono text-[10px] font-bold uppercase tracking-[0.08em]",
                                                i === step
                                                    ? "text-[#0B0B0D] dark:text-[#E2E8F0]"
                                                    : "text-[#334155] dark:text-[#CBD5E1]"
                                            )}
                                        >
                                            {s.title}
                                        </span>
                                    </div>
                                )
                            })}
                        </div>
                    </nav>

                    <div className="rounded-none border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] p-5 sm:p-7">
                        <Form {...form}>
                            <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
                                <AnimatePresence mode="wait">
                                    {/* Step 0: Service Type */}
                                    {step === 0 && (
                                        <motion.div
                                            key="step0"
                                            initial={{ opacity: 0, x: 12 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: -12 }}
                                            className="space-y-6"
                                        >
                                            <div className="border-b border-[#64748B] pb-4 space-y-1.5">
                                                {formMode === "mechanics" && (
                                                    <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                        <StatusLed
                                                            tone="amber"
                                                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                                        />
                                                        <span>SERVICIO EXPRESS A DOMICILIO (&lt; 45 MIN)</span>
                                                    </div>
                                                )}
                                                <h2 className="font-display text-xl sm:text-2xl font-black uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                    {formMode === "mechanics"
                                                        ? "¿Qué servicio de mecánica necesitas? *"
                                                        : "¿Qué instalación o mantenimiento necesitas? *"}
                                                </h2>
                                                <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1]">
                                                    Selecciona una especialidad para continuar.
                                                </p>
                                            </div>

                                            <FormField
                                                control={form.control}
                                                name="service_type"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormControl>
                                                            <ServiceTypeSelector
                                                                selected={field.value}
                                                                onChange={field.onChange}
                                                                category={
                                                                    formMode === "mechanics"
                                                                        ? "mechanics"
                                                                        : "installations"
                                                                }
                                                                suppliesProvider={suppliesProvider}
                                                                onSuppliesProviderChange={
                                                                    setSuppliesProvider
                                                                }
                                                                suppliesNotes={suppliesNotes}
                                                                onSuppliesNotesChange={setSuppliesNotes}
                                                            />
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                        </motion.div>
                                    )}

                                    {/* Step 1: Vehicle Type + Model + Plate */}
                                    {step === 1 && (
                                        <motion.div
                                            key="step1"
                                            initial={{ opacity: 0, x: 12 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: -12 }}
                                            className="space-y-6"
                                        >
                                            <div className="border-b border-[#64748B] pb-4">
                                                <h2 className="font-display text-xl sm:text-2xl font-black uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                    Datos del Vehículo
                                                </h2>
                                                <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
                                                    ¿En qué vehículo se realizará el trabajo?
                                                </p>
                                            </div>

                                            {savedVehicles.length > 0 && (
                                                <div className="p-3.5 border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] space-y-2">
                                                    <span className="block font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                        Usar vehículo vinculado
                                                    </span>
                                                    <div className="flex flex-wrap gap-2">
                                                        {savedVehicles.map((v) => {
                                                            const active =
                                                                (watchedPlate || "").toUpperCase() ===
                                                                v.plate.toUpperCase()
                                                            return (
                                                                <button
                                                                    key={v.id}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        applySavedVehicle(v, "wizard")
                                                                    }
                                                                    className={cn(
                                                                        "inline-flex items-center gap-2 px-3 py-1.5 rounded-[6px] font-mono text-xs font-bold uppercase cursor-pointer",
                                                                        active
                                                                            ? cn(
                                                                                  "neu-inset-light dark:neu-inset-dark border-l-[3px]",
                                                                                  wizardBorderClass
                                                                              )
                                                                            : "neu-raised-light dark:neu-raised-dark"
                                                                    )}
                                                                >
                                                                    <StatusLed
                                                                        tone={active ? wizardLedTone : "neutral"}
                                                                        className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                                                    />
                                                                    <span>{v.plate}</span>
                                                                    {v.alias ? (
                                                                        <span className="font-normal text-[#334155] dark:text-[#CBD5E1]">
                                                                            · {v.alias}
                                                                        </span>
                                                                    ) : null}
                                                                </button>
                                                            )
                                                        })}
                                                    </div>
                                                </div>
                                            )}

                                            <FormField
                                                control={form.control}
                                                name="vehicle_type"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel className="font-mono text-xs uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                            Tipo de Vehículo *
                                                        </FormLabel>
                                                        <FormControl>
                                                            <div
                                                                role="radiogroup"
                                                                aria-label="Tipo de vehículo"
                                                                aria-required="true"
                                                                className="grid grid-cols-3 gap-3"
                                                            >
                                                                {vehicleTypes.map((vt) => {
                                                                    const Icon = vt.icon
                                                                    const active = field.value === vt.value
                                                                    return (
                                                                        <button
                                                                            key={vt.value}
                                                                            type="button"
                                                                            role="radio"
                                                                            aria-checked={active}
                                                                            onClick={() =>
                                                                                field.onChange(vt.value)
                                                                            }
                                                                            className={cn(
                                                                                "flex flex-col items-center justify-center gap-2 p-4 rounded-[6px] transition-all cursor-pointer",
                                                                                active
                                                                                    ? cn(
                                                                                          "neu-inset-light dark:neu-inset-dark border-l-[3px]",
                                                                                          wizardBorderClass
                                                                                      )
                                                                                    : "neu-raised-light dark:neu-raised-dark"
                                                                            )}
                                                                        >
                                                                            <StatusLed
                                                                                tone={
                                                                                    active
                                                                                        ? wizardLedTone
                                                                                        : "neutral"
                                                                                }
                                                                                className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                                                            />
                                                                            <Icon
                                                                                className="h-5 w-5 text-[#0B0B0D] dark:text-[#E2E8F0]"
                                                                                aria-hidden="true"
                                                                            />
                                                                            <span className="text-xs sm:text-sm font-bold font-display text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                                                {vt.label}
                                                                            </span>
                                                                        </button>
                                                                    )
                                                                })}
                                                            </div>
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />

                                            <FormField
                                                control={form.control}
                                                name="vehicle_model"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel className="font-mono text-xs uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                            Modelo del Vehículo *
                                                        </FormLabel>
                                                        <FormControl>
                                                            <div className="relative">
                                                                <Car
                                                                    className="absolute left-3 top-2.5 h-4 w-4 text-[#334155] dark:text-[#CBD5E1]"
                                                                    aria-hidden="true"
                                                                />
                                                                <Input
                                                                    required
                                                                    aria-required="true"
                                                                    className={cn(inputClass, "pl-9")}
                                                                    placeholder="Ej: Mazda 3 2020, Honda CB190R, Kenworth T800..."
                                                                    {...field}
                                                                />
                                                            </div>
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />

                                            <FormField
                                                control={form.control}
                                                name="vehicle_plate"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel className="font-mono text-xs uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                            Placa del Vehículo *
                                                        </FormLabel>
                                                        <FormControl>
                                                            <div className="relative">
                                                                <Hash
                                                                    className="absolute left-3 top-2.5 h-4 w-4 text-[#334155] dark:text-[#CBD5E1]"
                                                                    aria-hidden="true"
                                                                />
                                                                <Input
                                                                    required
                                                                    aria-required="true"
                                                                    className={cn(
                                                                        inputClass,
                                                                        "pl-9 uppercase tracking-wider font-bold"
                                                                    )}
                                                                    placeholder="Ej: ABC123"
                                                                    maxLength={10}
                                                                    {...field}
                                                                    onChange={(e) =>
                                                                        field.onChange(
                                                                            e.target.value.toUpperCase()
                                                                        )
                                                                    }
                                                                />
                                                            </div>
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                        </motion.div>
                                    )}

                                    {/* Step 2: Location */}
                                    {step === 2 && (
                                        <motion.div
                                            key="step2"
                                            initial={{ opacity: 0, x: 12 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: -12 }}
                                            className="space-y-6"
                                        >
                                            <div className="border-b border-[#64748B] pb-4">
                                                <h2 className="font-display text-xl sm:text-2xl font-black uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                    Confirma la Ubicación
                                                </h2>
                                                <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
                                                    Arrastra el marcador para fijar el punto exacto de atención.
                                                </p>
                                            </div>

                                            <LocationPicker
                                                initialLat={form.getValues("lat")}
                                                initialLng={form.getValues("lng")}
                                                onLocationSelect={(lat, lng, address) => {
                                                    form.setValue("lat", lat)
                                                    form.setValue("lng", lng)
                                                    if (address) {
                                                        form.setValue("address", address, {
                                                            shouldValidate: true,
                                                        })
                                                    }
                                                }}
                                            />

                                            <FormField
                                                control={form.control}
                                                name="address"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel className="font-mono text-xs uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                            Referencia / Dirección Exacta *
                                                        </FormLabel>
                                                        <FormControl>
                                                            <div className="relative">
                                                                <MapPin
                                                                    className="absolute left-3 top-2.5 h-4 w-4 text-[#334155] dark:text-[#CBD5E1]"
                                                                    aria-hidden="true"
                                                                />
                                                                <Input
                                                                    required
                                                                    aria-required="true"
                                                                    className={cn(inputClass, "pl-9")}
                                                                    placeholder="Ej: Frente al parque, edificio Torre Norte..."
                                                                    {...field}
                                                                />
                                                            </div>
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                        </motion.div>
                                    )}

                                    {/* Step 3: Schedule, Price, Photo & Notes */}
                                    {step === 3 && (
                                        <motion.div
                                            key="step3"
                                            initial={{ opacity: 0, x: 12 }}
                                            animate={{ opacity: 1, x: 0 }}
                                            exit={{ opacity: 0, x: -12 }}
                                            className="space-y-5"
                                        >
                                            <div className="border-b border-[#64748B] pb-4">
                                                <h2 className="font-display text-xl sm:text-2xl font-black uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                    Horario y Tarifa Ofrecida
                                                </h2>
                                                <p className="text-xs sm:text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
                                                    Confirma fecha, hora, presupuesto y foto opcional.
                                                </p>
                                            </div>

                                            <FormField
                                                control={form.control}
                                                name="scheduled_date"
                                                render={({ field }) => {
                                                    const isToday =
                                                        field.value && isSameDay(field.value, TODAY)
                                                    const isScheduled =
                                                        field.value && !isSameDay(field.value, TODAY)
                                                    return (
                                                        <FormItem className="space-y-3">
                                                            <FormLabel className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide">
                                                                ¿Cuándo lo necesitas?
                                                            </FormLabel>

                                                            <div
                                                                role="radiogroup"
                                                                aria-label="Cuándo necesitas el servicio"
                                                                className="grid grid-cols-2 gap-3"
                                                            >
                                                                <button
                                                                    type="button"
                                                                    role="radio"
                                                                    aria-checked={Boolean(isToday)}
                                                                    onClick={() => {
                                                                        field.onChange(TODAY)
                                                                        setShowDayPicker(false)
                                                                    }}
                                                                    className={cn(
                                                                        "flex flex-col items-start gap-1.5 p-3.5 rounded-[6px] text-left transition-all cursor-pointer",
                                                                        isToday
                                                                            ? "neu-inset-light dark:neu-inset-dark border-l-[3px] border-l-[#E9A100]"
                                                                            : "neu-raised-light dark:neu-raised-dark"
                                                                    )}
                                                                >
                                                                    <div className="flex items-center gap-2">
                                                                        <StatusLed
                                                                            tone={
                                                                                isToday
                                                                                    ? "amber"
                                                                                    : "neutral"
                                                                            }
                                                                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                                                        />
                                                                        <Zap
                                                                            className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]"
                                                                            aria-hidden="true"
                                                                        />
                                                                        <span className="text-sm font-bold font-display">
                                                                            Hoy mismo
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                                                                        Servicio Express
                                                                    </span>
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    role="radio"
                                                                    aria-checked={Boolean(
                                                                        isScheduled || showDayPicker
                                                                    )}
                                                                    onClick={() => setShowDayPicker(true)}
                                                                    className={cn(
                                                                        "flex flex-col items-start gap-1.5 p-3.5 rounded-[6px] text-left transition-all cursor-pointer",
                                                                        isScheduled || showDayPicker
                                                                            ? cn(
                                                                                  "neu-inset-light dark:neu-inset-dark border-l-[3px]",
                                                                                  wizardBorderClass
                                                                              )
                                                                            : "neu-raised-light dark:neu-raised-dark"
                                                                    )}
                                                                >
                                                                    <div className="flex items-center gap-2">
                                                                        <StatusLed
                                                                            tone={
                                                                                isScheduled || showDayPicker
                                                                                    ? wizardLedTone
                                                                                    : "neutral"
                                                                            }
                                                                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                                                        />
                                                                        <Calendar
                                                                            className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]"
                                                                            aria-hidden="true"
                                                                        />
                                                                        <span className="text-sm font-bold font-display">
                                                                            {isScheduled
                                                                                ? format(
                                                                                      field.value!,
                                                                                      "dd MMM",
                                                                                      { locale: es }
                                                                                  )
                                                                                : "Programar"}
                                                                        </span>
                                                                    </div>
                                                                    <span className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                                                                        Hasta 5 días
                                                                    </span>
                                                                </button>
                                                            </div>

                                                            {showDayPicker && (
                                                                <div
                                                                    role="radiogroup"
                                                                    aria-label="Seleccionar día programado"
                                                                    className="flex gap-2 flex-wrap pt-1"
                                                                >
                                                                    {Array.from({ length: 5 }, (_, i) => {
                                                                        const day = addDays(TODAY, i + 1)
                                                                        const isSelected = Boolean(
                                                                            field.value &&
                                                                                isSameDay(field.value, day)
                                                                        )
                                                                        return (
                                                                            <button
                                                                                key={i}
                                                                                type="button"
                                                                                role="radio"
                                                                                aria-checked={isSelected}
                                                                                onClick={() =>
                                                                                    field.onChange(day)
                                                                                }
                                                                                className={cn(
                                                                                    "flex-1 min-w-[72px] flex flex-col items-center py-2 px-1 rounded-[6px] transition-all text-center cursor-pointer",
                                                                                    isSelected
                                                                                        ? cn(
                                                                                              "neu-inset-light dark:neu-inset-dark border-l-[3px]",
                                                                                              wizardBorderClass
                                                                                          )
                                                                                        : "neu-raised-light dark:neu-raised-dark"
                                                                                )}
                                                                            >
                                                                                <span className="font-mono text-[10px] font-bold uppercase text-[#334155] dark:text-[#CBD5E1]">
                                                                                    {format(day, "EEE", {
                                                                                        locale: es,
                                                                                    })}
                                                                                </span>
                                                                                <span className="font-mono text-base font-bold tabular-nums text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                                                    {format(day, "d", {
                                                                                        locale: es,
                                                                                    })}
                                                                                </span>
                                                                                <span className="font-mono text-[10px] text-[#334155] dark:text-[#CBD5E1]">
                                                                                    {format(day, "MMM", {
                                                                                        locale: es,
                                                                                    })}
                                                                                </span>
                                                                            </button>
                                                                        )
                                                                    })}
                                                                </div>
                                                            )}

                                                            <FormMessage className="text-xs" />
                                                        </FormItem>
                                                    )
                                                }}
                                            />

                                            <FormField
                                                control={form.control}
                                                name="scheduled_time"
                                                render={({ field }) => (
                                                    <FormItem className="flex flex-col">
                                                        <FormLabel className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide flex items-center gap-1.5">
                                                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                                                            <span>Hora preferida *</span>
                                                        </FormLabel>
                                                        <FormControl>
                                                            <Input
                                                                type="time"
                                                                required
                                                                aria-required="true"
                                                                className={cn(inputClass, "h-10")}
                                                                {...field}
                                                            />
                                                        </FormControl>
                                                        <FormMessage className="text-xs" />
                                                    </FormItem>
                                                )}
                                            />

                                            <FormField
                                                control={form.control}
                                                name="estimated_price"
                                                render={({ field }) => (
                                                    <FormItem className="space-y-2.5">
                                                        <FormLabel className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide">
                                                            Precio ofrecido (COP) *
                                                        </FormLabel>
                                                        <div
                                                            role="radiogroup"
                                                            aria-label="Tarifas rápidas sugeridas"
                                                            className="flex flex-wrap gap-2"
                                                        >
                                                            {QUICK_PRICE_PRESETS.map((preset) => {
                                                                const active = field.value === preset
                                                                return (
                                                                    <button
                                                                        key={preset}
                                                                        type="button"
                                                                        role="radio"
                                                                        aria-checked={active}
                                                                        onClick={() =>
                                                                            field.onChange(preset)
                                                                        }
                                                                        className={cn(
                                                                            "px-3 py-1.5 rounded-[6px] font-mono text-xs font-bold tabular-nums cursor-pointer",
                                                                            active
                                                                                ? cn(
                                                                                      "neu-inset-light dark:neu-inset-dark border-l-[3px]",
                                                                                      wizardBorderClass
                                                                                  )
                                                                                : "neu-raised-light dark:neu-raised-dark"
                                                                        )}
                                                                    >
                                                                        ${preset.toLocaleString("es-CO")}
                                                                    </button>
                                                                )
                                                            })}
                                                        </div>
                                                        <FormControl>
                                                            <div className="relative">
                                                                <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-lg font-bold text-[#334155] dark:text-[#CBD5E1]">
                                                                    $
                                                                </span>
                                                                <Input
                                                                    type="number"
                                                                    required
                                                                    aria-required="true"
                                                                    min={30000}
                                                                    step={5000}
                                                                    className={cn(
                                                                        inputClass,
                                                                        "pl-8 pr-14 h-12 text-lg font-bold tabular-nums"
                                                                    )}
                                                                    placeholder="60000"
                                                                    {...field}
                                                                    value={field.value || ""}
                                                                    onChange={(e) =>
                                                                        field.onChange(
                                                                            e.target.value === ""
                                                                                ? 0
                                                                                : parseFloat(
                                                                                      e.target.value
                                                                                  )
                                                                        )
                                                                    }
                                                                />
                                                                <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
                                                                    COP
                                                                </span>
                                                            </div>
                                                        </FormControl>
                                                        <p className="font-mono text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                                                            Mín. $30.000 COP • El técnico verá tu oferta antes de aceptar
                                                        </p>
                                                        <FormMessage className="text-xs" />
                                                    </FormItem>
                                                )}
                                            />

                                            {/* Vehicle photo */}
                                            <div className="space-y-2">
                                                <p className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide">
                                                    Foto del vehículo o falla (opcional)
                                                </p>
                                                <label
                                                    htmlFor="vehicle-photo"
                                                    className="flex items-center gap-4 p-4 border border-dashed border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] cursor-pointer transition-colors hover:bg-[#FFFFFF] dark:hover:bg-[#232429]"
                                                >
                                                    {vehiclePhotoPreview ? (
                                                        <>
                                                            <NextImage
                                                                src={vehiclePhotoPreview}
                                                                alt="Foto del vehículo"
                                                                width={64}
                                                                height={64}
                                                                unoptimized
                                                                className="h-16 w-16 object-cover border border-[#64748B] shrink-0"
                                                            />
                                                            <div>
                                                                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                                    <Check className="h-4 w-4 text-[#0B0B0D] dark:text-[#E2E8F0]" aria-hidden="true" />
                                                                    <span>Foto cargada</span>
                                                                </p>
                                                                <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                                                                    Toca para reemplazar la imagen
                                                                </p>
                                                            </div>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <div className="h-14 w-14 border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] flex items-center justify-center shrink-0">
                                                                <Camera
                                                                    className="h-5 w-5 text-[#0B0B0D] dark:text-[#E2E8F0]"
                                                                    aria-hidden="true"
                                                                />
                                                            </div>
                                                            <div>
                                                                <p className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                                                                    Adjuntar foto de referencia
                                                                </p>
                                                                <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
                                                                    Ayuda al técnico a preparar herramientas antes de salir
                                                                </p>
                                                            </div>
                                                        </>
                                                    )}
                                                </label>
                                                <input
                                                    id="vehicle-photo"
                                                    type="file"
                                                    accept="image/*"
                                                    capture="environment"
                                                    className="hidden"
                                                    onChange={(e) => {
                                                        const file = e.target.files?.[0]
                                                        if (file) handleVehiclePhoto(file)
                                                    }}
                                                />
                                            </div>

                                            <FormField
                                                control={form.control}
                                                name="description"
                                                render={({ field }) => (
                                                    <FormItem>
                                                        <FormLabel className="text-xs font-mono font-bold text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wide">
                                                            Observaciones para el técnico{" "}
                                                            <span className="normal-case font-normal text-[#334155] dark:text-[#CBD5E1]">
                                                                (opcional)
                                                            </span>
                                                        </FormLabel>
                                                        <FormControl>
                                                            <Textarea
                                                                placeholder="Describe síntomas, si no enciende o indicaciones de acceso..."
                                                                className="resize-none min-h-[80px] text-xs font-mono bg-[#E8ECF4] dark:bg-[#121317] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] rounded-[6px]"
                                                                {...field}
                                                            />
                                                        </FormControl>
                                                        <FormMessage />
                                                    </FormItem>
                                                )}
                                            />
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {error && (
                                    <div
                                        role="alert"
                                        className="mt-4 p-3 border border-[#D91E36] bg-[#E8ECF4] dark:bg-[#121317] text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2"
                                    >
                                        <StatusLed
                                            tone="red"
                                            className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                        />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <div className="mt-8 pt-4 border-t border-[#64748B] flex flex-col-reverse sm:flex-row justify-between gap-3">
                                    {step > 0 && (
                                        <button
                                            type="button"
                                            onClick={prevStep}
                                            disabled={isSubmitting}
                                            className="neu-raised-light dark:neu-raised-dark rounded-[6px] h-11 px-4 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                                        >
                                            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                                            <span>Atrás</span>
                                        </button>
                                    )}

                                    {step < steps.length - 1 ? (
                                        <button
                                            type="button"
                                            onClick={nextStep}
                                            className="neu-raised-light dark:neu-raised-dark rounded-[6px] h-11 px-5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center justify-center gap-2.5 sm:ml-auto cursor-pointer"
                                        >
                                            <StatusLed
                                                tone={formMode === "mechanics" ? "amber" : "violet"}
                                                className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                            />
                                            <span>Siguiente</span>
                                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    ) : (
                                        <button
                                            type="submit"
                                            disabled={isSubmitting}
                                            className="neu-raised-light dark:neu-raised-dark rounded-[6px] h-11 px-5 font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] inline-flex items-center justify-center gap-2.5 sm:ml-auto cursor-pointer disabled:opacity-50"
                                        >
                                            <StatusLed
                                                tone={formMode === "mechanics" ? "amber" : "violet"}
                                                className="border-[#0B0B0D] dark:border-[#E2E8F0]"
                                            />
                                            {isSubmitting ? (
                                                <>
                                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                                    <span>Enviando...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Check className="h-4 w-4" aria-hidden="true" />
                                                    <span>Confirmar Solicitud</span>
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>
                            </form>
                        </Form>
                    </div>
                </div>
            )}
        </div>
    )
}
