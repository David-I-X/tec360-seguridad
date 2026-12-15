"use client"

import { useEffect, useState, useRef } from "react"
import api from "@/lib/api"
import { ProtectedRoute, useAuth } from "@/lib/auth-context"
import { Button, StatusLed } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "react-hot-toast"
import { getAvatarUrl } from "@/lib/utils"
import { Camera, User, Wrench, AlertTriangle, ArrowLeft, Bell } from "lucide-react"
import { useRouter } from "next/navigation"
import { usePushNotifications } from "@/hooks/use-push-notifications"

const SPECIALIZATION_LABELS: Record<string, string> = {
  alarmas: "ALARMAS",
  gps: "GPS",
  dashcam: "DASHCAM",
  mecanica_rapida: "MECÁNICA RÁPIDA",
  oil_change: "CAMBIO DE ACEITE",
  tire_change: "LLANTAS",
  battery_service: "BATERÍAS",
  brake_service: "FRENOS",
  chain_kit_service: "KIT ARRASTRE",
}

function ConfigContent() {
  const { user, logout, refreshUser } = useAuth()
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const push = usePushNotifications()

  const [activeTab, setActiveTab] = useState("personal")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [avatarError, setAvatarError] = useState(false)

  const [profileData, setProfileData] = useState<any>(null)
  const [personalForm, setPersonalForm] = useState({ full_name: "", email: "", city: "" })
  const [techForm, setTechForm] = useState({
    bio: "",
    experience_years: 0,
    service_radius_km: 50,
    specializations: [] as string[],
  })

  const handleAvatarChange = (newUrl: string) => {
    setAvatarError(false)
    setProfileData((prev: any) => ({ ...prev, avatar_url: newUrl }))
  }

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await api.get("/users/me")
        setProfileData(res.data)
        setPersonalForm({
          full_name: res.data.full_name || "",
          email: res.data.email || "",
          city: res.data.city || "",
        })
        if (res.data.technician_profile) {
          setTechForm({
            bio: res.data.technician_profile.bio || "",
            experience_years: res.data.technician_profile.experience_years || 0,
            service_radius_km: res.data.technician_profile.service_radius_km || 50,
            specializations: res.data.technician_profile.specializations || [],
          })
        }
      } catch {
        toast.error("Error cargando perfil")
      } finally {
        setLoading(false)
      }
    }
    fetchProfile()
  }, [])

  const compressImage = (file: File, maxSizePx = 1200, quality = 0.82): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new Image()
      const objectUrl = URL.createObjectURL(file)
      img.onload = () => {
        URL.revokeObjectURL(objectUrl)
        const canvas = document.createElement("canvas")
        let w = img.width
        let h = img.height
        if (w > maxSizePx || h > maxSizePx) {
          if (w > h) {
            h = Math.round((h * maxSizePx) / w)
            w = maxSizePx
          } else {
            w = Math.round((w * maxSizePx) / h)
            h = maxSizePx
          }
        }
        canvas.width = w
        canvas.height = h
        canvas.getContext("2d")!.drawImage(img, 0, 0, w, h)
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("Compression failed"))),
          "image/jpeg",
          quality
        )
      }
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        reject(new Error("Could not load image"))
      }
      img.src = objectUrl
    })
  }

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return
    const file = e.target.files[0]

    try {
      toast.loading("Subiendo foto...", { id: "avatar" })
      const compressed = await compressImage(file)
      const formData = new FormData()
      formData.append("file", compressed, file.name.replace(/\.[^.]+$/, ".jpg"))
      const res = await api.post("/uploads/avatar", formData)
      const newUrl = res.data.avatar_url
      handleAvatarChange(newUrl)
      await refreshUser()
      toast.success("Foto actualizada", { id: "avatar" })
    } catch (error: any) {
      console.error("Avatar upload error:", error?.response?.data || error)
      toast.error("Error al subir foto", { id: "avatar" })
    }
  }

  const savePersonalProfile = async () => {
    setSaving(true)
    try {
      await api.put("/users/me", personalForm)
      toast.success("Perfil personal actualizado")
    } catch {
      toast.error("Error actualizando perfil")
    } finally {
      setSaving(false)
    }
  }

  const saveTechnicalProfile = async () => {
    setSaving(true)
    try {
      await api.put("/users/me/technician", techForm)
      toast.success("Perfil técnico actualizado")
    } catch {
      toast.error("Error actualizando perfil técnico")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAccount = async () => {
    if (!confirm("¿Estás 100% seguro de que deseas desactivar tu cuenta? Perderás acceso a tus servicios.")) return

    try {
      await api.delete("/users/me")
      toast.success("Cuenta desactivada. Cerrando sesión...")
      setTimeout(() => {
        logout()
        router.push("/")
      }, 2000)
    } catch {
      toast.error("Error desactivando cuenta")
    }
  }

  const toggleSpecialization = (spec: string) => {
    setTechForm((prev) => ({
      ...prev,
      specializations: prev.specializations.includes(spec)
        ? prev.specializations.filter((s) => s !== spec)
        : [...prev.specializations, spec],
    }))
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 px-4 flex items-center justify-center">
        <div
          role="status"
          className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] px-6 py-4 flex items-center gap-3 font-mono text-xs font-bold uppercase tracking-[0.12em]"
        >
          <StatusLed tone="violet" className="border-[#0B0B0D] dark:border-[#E2E8F0]" />
          <span>Cargando configuración...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0] pt-24 pb-16 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#64748B] pb-5">
          <div>
            <button
              type="button"
              onClick={() => router.back()}
              className="mb-3 inline-flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Volver</span>
            </button>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-[-0.02em] text-[#0B0B0D] dark:text-[#E2E8F0]">
              Configuración de Cuenta
            </h1>
            <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mt-1.5">
              Personaliza tu perfil operativo y alertas de seguridad KROVAL.
            </p>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Secciones de configuración"
          onKeyDown={(e) => {
            const tabs = [
              "personal",
              ...(user?.role === "technician" ? ["technical"] : []),
              "danger",
            ]
            const idx = tabs.indexOf(activeTab)
            if (idx === -1) return
            let nextTab: string | null = null
            if (e.key === "ArrowRight") nextTab = tabs[(idx + 1) % tabs.length]
            else if (e.key === "ArrowLeft")
              nextTab = tabs[(idx - 1 + tabs.length) % tabs.length]
            else if (e.key === "Home") nextTab = tabs[0]
            else if (e.key === "End") nextTab = tabs[tabs.length - 1]
            if (!nextTab) return
            e.preventDefault()
            setActiveTab(nextTab)
            document.getElementById(`tab-${nextTab}`)?.focus()
          }}
          className="flex flex-wrap gap-2 border-b border-[#64748B] pb-4"
        >
          <button
            id="tab-personal"
            type="button"
            role="tab"
            aria-selected={activeTab === "personal"}
            aria-controls="panel-personal"
            tabIndex={activeTab === "personal" ? 0 : -1}
            onClick={() => setActiveTab("personal")}
            className={`px-4 py-2 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.08em] inline-flex items-center gap-2 transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
              activeTab === "personal"
                ? "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                : "border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
            }`}
          >
            <User className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Perfil Personal</span>
          </button>

          {user?.role === "technician" && (
            <button
              id="tab-technical"
              type="button"
              role="tab"
              aria-selected={activeTab === "technical"}
              aria-controls="panel-technical"
              tabIndex={activeTab === "technical" ? 0 : -1}
              onClick={() => setActiveTab("technical")}
              className={`px-4 py-2 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.08em] inline-flex items-center gap-2 transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                activeTab === "technical"
                  ? "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100]"
                  : "border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
              }`}
            >
              <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Perfil Técnico</span>
            </button>
          )}

          <button
            id="tab-danger"
            type="button"
            role="tab"
            aria-selected={activeTab === "danger"}
            aria-controls="panel-danger"
            tabIndex={activeTab === "danger" ? 0 : -1}
            onClick={() => setActiveTab("danger")}
            className={`px-4 py-2 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.08em] inline-flex items-center gap-2 transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
              activeTab === "danger"
                ? "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36]"
                : "border border-[#64748B] bg-[#FFFFFF] dark:bg-[#16181D] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Zona Crítica</span>
          </button>
        </div>

        <div className="space-y-8">
          {activeTab === "personal" && (
            <section
              id="panel-personal"
              role="tabpanel"
              aria-labelledby="tab-personal"
              className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none"
            >
              <div className="p-6 sm:p-8 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317]">
                <div className="flex items-center gap-2.5">
                  <StatusLed tone="violet" className="border-[#0B0B0D] dark:border-[#E2E8F0]" />
                  <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Información Personal
                  </h2>
                </div>
                <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
                  Identidad del usuario registrado en la plataforma KROVAL.
                </p>
              </div>

              <div className="p-6 sm:p-8">
                <div className="flex flex-col md:flex-row gap-10">
                  <div className="flex flex-col items-center gap-4">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Cambiar foto de perfil"
                      className="relative group h-32 w-32 rounded-[8px] overflow-hidden border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex items-center justify-center focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] cursor-pointer"
                    >
                      {profileData?.avatar_url && !avatarError ? (
                        <img
                          src={getAvatarUrl(profileData.avatar_url)}
                          alt="Foto de perfil"
                          className="w-full h-full object-cover"
                          onError={() => setAvatarError(true)}
                        />
                      ) : (
                        <span className="font-display text-3xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0]">
                          {personalForm.full_name?.charAt(0)?.toUpperCase() || "U"}
                        </span>
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-[#0B0B0D]/75 text-[#FFFFFF] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity motion-reduce:transition-none">
                        <Camera className="w-6 h-6" aria-hidden="true" />
                      </span>
                    </button>
                    <input
                      type="file"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={handleAvatarUpload}
                      accept="image/*"
                    />
                    <span className="flat-readout-light dark:flat-readout-dark px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#0B0B0D] dark:text-[#E2E8F0]">
                      Identidad Verificada
                    </span>
                  </div>

                  <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="col-span-full space-y-2">
                      <Label
                        htmlFor="personal-full-name"
                        className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                      >
                        Nombre Completo
                      </Label>
                      <Input
                        id="personal-full-name"
                        type="text"
                        value={personalForm.full_name}
                        onChange={(e) =>
                          setPersonalForm({ ...personalForm, full_name: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-span-full md:col-span-1 space-y-2">
                      <Label
                        htmlFor="personal-email"
                        className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                      >
                        Correo Electrónico
                      </Label>
                      <Input
                        id="personal-email"
                        type="email"
                        value={personalForm.email}
                        onChange={(e) =>
                          setPersonalForm({ ...personalForm, email: e.target.value })
                        }
                      />
                    </div>
                    <div className="col-span-full md:col-span-1 space-y-2">
                      <Label
                        htmlFor="personal-city"
                        className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                      >
                        Ciudad Base
                      </Label>
                      <Input
                        id="personal-city"
                        type="text"
                        value={personalForm.city}
                        onChange={(e) =>
                          setPersonalForm({ ...personalForm, city: e.target.value })
                        }
                      />
                    </div>

                    <div className="col-span-full mt-2 pt-5 border-t border-[#64748B]">
                      <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                            <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Alertas del Sistema (Web Push)</span>
                          </p>
                          <p className="text-xs text-[#334155] dark:text-[#CBD5E1] mt-1">
                            Recibe alertas de telemetría y servicios en este navegador.
                          </p>
                        </div>
                        <div>
                          {!push.isSupported ? (
                            <span className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] px-3 py-1.5 font-mono text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              Navegador Incompatible
                            </span>
                          ) : push.permission === "denied" ? (
                            <span className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#E9A100] dark:border-l-[3px] dark:border-l-[#E9A100] px-3 py-1.5 font-mono text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              Permiso Denegado
                            </span>
                          ) : push.isSubscribed ? (
                            <span className="flat-readout-light dark:flat-readout-dark border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] px-3 py-1.5 font-mono text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                              Alertas Activadas
                            </span>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={async () => {
                                const success = await push.subscribeToPush()
                                if (success) toast.success("Notificaciones activadas")
                              }}
                            >
                              Activar Alertas
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-6 sm:px-8 py-4 bg-[#E8ECF4] dark:bg-[#121317] border-t border-[#64748B] flex justify-end">
                <Button type="button" onClick={savePersonalProfile} disabled={saving}>
                  <StatusLed tone="violet" polarity="dark" />
                  <span>{saving ? "GUARDANDO..." : "GUARDAR PERFIL"}</span>
                </Button>
              </div>
            </section>
          )}

          {activeTab === "technical" && user?.role === "technician" && (
            <section
              id="panel-technical"
              role="tabpanel"
              aria-labelledby="tab-technical"
              className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-none"
            >
              <div className="p-6 sm:p-8 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317]">
                <div className="flex items-center gap-2.5">
                  <StatusLed tone="amber" polarity="light" />
                  <h2 className="font-display text-lg sm:text-xl font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0]">
                    Perfil Profesional
                  </h2>
                </div>
                <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mt-1">
                  Parámetros de cobertura operativa y especialidades certificadas.
                </p>
              </div>

              <div className="p-6 sm:p-8 space-y-7">
                <div className="space-y-2">
                  <Label
                    htmlFor="tech-bio"
                    className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    Biografía Profesional
                  </Label>
                  <Textarea
                    id="tech-bio"
                    rows={3}
                    value={techForm.bio}
                    onChange={(e) => setTechForm({ ...techForm, bio: e.target.value })}
                    placeholder="Describe tu experiencia técnica..."
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label
                      htmlFor="tech-exp-years"
                      className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                    >
                      Años de Experiencia
                    </Label>
                    <Input
                      id="tech-exp-years"
                      type="number"
                      min="0"
                      className="tabular-telemetry"
                      value={techForm.experience_years}
                      onChange={(e) =>
                        setTechForm({
                          ...techForm,
                          experience_years: parseInt(e.target.value, 10) || 0,
                        })
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label
                      htmlFor="tech-radius"
                      className="font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center justify-between"
                    >
                      <span>Radio de Servicio</span>
                      <span className="flat-readout-light dark:flat-readout-dark px-2 py-0.5 tabular-telemetry">
                        {techForm.service_radius_km} km
                      </span>
                    </Label>
                    <div className="pt-2">
                      <input
                        id="tech-radius"
                        type="range"
                        min="5"
                        max="200"
                        step="5"
                        className="w-full accent-[#5A29E4] cursor-pointer"
                        value={techForm.service_radius_km}
                        onChange={(e) =>
                          setTechForm({
                            ...techForm,
                            service_radius_km: parseInt(e.target.value, 10),
                          })
                        }
                      />
                      <div className="flex justify-between mt-2 text-[10px] text-[#334155] dark:text-[#CBD5E1] font-mono tabular-telemetry">
                        <span>5 KM</span>
                        <span>200 KM</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <span
                    id="specializations-label"
                    className="block font-mono text-xs font-bold uppercase tracking-[0.1em] text-[#0B0B0D] dark:text-[#E2E8F0]"
                  >
                    Especializaciones Activas
                  </span>
                  <div
                    role="group"
                    aria-labelledby="specializations-label"
                    className="flex flex-wrap gap-2.5"
                  >
                    {Object.keys(SPECIALIZATION_LABELS).map((spec) => {
                      const isActive = techForm.specializations.includes(spec)
                      return (
                        <button
                          key={spec}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => toggleSpecialization(spec)}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[6px] font-mono text-xs font-bold uppercase tracking-[0.06em] transition-all motion-reduce:transition-none cursor-pointer focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                            isActive
                              ? "neu-raised-light dark:neu-raised-dark text-[#0B0B0D] dark:text-[#E2E8F0] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                              : "border border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] text-[#334155] dark:text-[#CBD5E1] hover:text-[#0B0B0D] dark:hover:text-[#E2E8F0]"
                          }`}
                        >
                          {SPECIALIZATION_LABELS[spec]}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="px-6 sm:px-8 py-4 bg-[#E8ECF4] dark:bg-[#121317] border-t border-[#64748B] flex justify-end">
                <Button type="button" onClick={saveTechnicalProfile} disabled={saving}>
                  <StatusLed tone="amber" polarity="dark" />
                  <span>{saving ? "GUARDANDO..." : "GUARDAR CONFIGURACIÓN"}</span>
                </Button>
              </div>
            </section>
          )}

          {activeTab === "danger" && (
            <section
              id="panel-danger"
              role="tabpanel"
              aria-labelledby="tab-danger"
              className="bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[4px] border-l-[#D91E36] rounded-none"
            >
              <div className="p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-xl">
                  <h2 className="font-display text-xl font-bold uppercase text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-[#D91E36]" aria-hidden="true" />
                    <span>Zona Crítica</span>
                  </h2>
                  <p className="text-sm text-[#334155] dark:text-[#CBD5E1] mt-2 leading-relaxed">
                    La desactivación de cuenta suspenderá de inmediato todos tus servicios activos y cortará tu acceso a la plataforma. Esta acción marca tu cuenta como inactiva en el sistema central.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="lg"
                  onClick={handleDeleteAccount}
                  className="shrink-0"
                >
                  <StatusLed tone="red" polarity="dark" />
                  <span>DESACTIVAR CUENTA</span>
                </Button>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}

export default function ConfigPage() {
  return (
    <ProtectedRoute>
      <ConfigContent />
    </ProtectedRoute>
  )
}
