"use client"

import { useState, useEffect, useCallback } from "react"
import {
  Shield,
  FileText,
  CheckCircle,
  XCircle,
  Clock,
  ChevronRight,
  UserCheck,
  ArrowLeft,
  ShieldCheck,
  X,
  Search,
  ExternalLink,
  RefreshCw,
} from "lucide-react"
import { fetchWithAuth } from "@/lib/api"
import { getImageUrl } from "@/lib/utils"
import Link from "next/link"
import { toast } from "react-hot-toast"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

type PendingVerification = {
  technician_id: string
  full_name: string
  phone: string
  uploaded_at: string
  documents_count: number
  specialty?: string
}

type TechnicianDocument = {
  id: string
  document_type: string
  document_url: string
  status: string
  uploaded_at: string
}

export default function VerificacionesAdmin() {
  const [pending, setPending] = useState<PendingVerification[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedTech, setSelectedTech] = useState<PendingVerification | null>(null)
  const [docs, setDocs] = useState<TechnicianDocument[]>([])
  const [docBlobUrls, setDocBlobUrls] = useState<Record<string, string>>({})
  const [docIsPdf, setDocIsPdf] = useState<Record<string, boolean>>({})
  const [docErrors, setDocErrors] = useState<Record<string, boolean>>({})
  const [docsLoading, setDocsLoading] = useState(false)
  const [rejectionReason, setRejectionReason] = useState("")
  const [actionMessage, setActionMessage] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState("")

  const handleSelectTech = useCallback(async (tech: PendingVerification) => {
    setSelectedTech(tech)
    setDocsLoading(true)
    setRejectionReason("")
    setActionMessage(null)
    setDocErrors({})
    try {
      const res = await fetchWithAuth(`/verification/admin/${tech.technician_id}/documents`)
      const data = await res.json()
      setDocs(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error("Error cargando documentos:", error)
      setDocs([])
    } finally {
      setDocsLoading(false)
    }
  }, [])

  const loadPending = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fetchWithAuth("/verification/admin/pending")
      if (!res.ok) {
        setPending([])
        setSelectedTech(null)
        return
      }
      const data = await res.json()
      const list = Array.isArray(data) ? data : []
      setPending(list)
      if (list.length > 0) {
        handleSelectTech(list[0])
      } else {
        setSelectedTech(null)
        setDocs([])
      }
    } catch (error) {
      console.error("Error cargando verificaciones:", error)
      setPending([])
      setSelectedTech(null)
    } finally {
      setLoading(false)
    }
  }, [handleSelectTech])

  useEffect(() => {
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search)
      const q = urlParams.get("search")
      if (q) setSearchQuery(q)
    }
    loadPending()
  }, [loadPending])

  useEffect(() => {
    let active = true
    const createdUrls: string[] = []

    const loadPrivateDocs = async () => {
      setDocErrors({})
      const privateDocs = docs.filter((d) => d.document_url?.includes("/_private/"))
      if (privateDocs.length === 0) {
        setDocBlobUrls({})
        setDocIsPdf({})
        return
      }
      const entries = await Promise.all(
        privateDocs.map(async (doc) => {
          try {
            const res = await fetchWithAuth(`/verification/documents/${doc.id}/file`)
            if (!res.ok) return [doc.id, null, false, true] as const
            const blob = await res.blob()
            const objectUrl = URL.createObjectURL(blob)
            createdUrls.push(objectUrl)
            return [doc.id, objectUrl, blob.type === "application/pdf", false] as const
          } catch {
            return [doc.id, null, false, true] as const
          }
        })
      )
      if (!active) {
        createdUrls.forEach((u) => URL.revokeObjectURL(u))
        return
      }
      const map: Record<string, string> = {}
      const pdfMap: Record<string, boolean> = {}
      const errMap: Record<string, boolean> = {}
      for (const entry of entries) {
        if (entry[1]) map[entry[0]] = entry[1]
        pdfMap[entry[0]] = entry[2]
        if (entry[3]) errMap[entry[0]] = true
      }
      setDocBlobUrls(map)
      setDocIsPdf(pdfMap)
      setDocErrors(errMap)
    }

    loadPrivateDocs()
    return () => {
      active = false
      createdUrls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [docs])

  const handleReview = async (status: "approved" | "rejected") => {
    if (!selectedTech) return
    if (status === "rejected" && !rejectionReason.trim()) {
      toast.error("Debes proporcionar una razón de rechazo formal")
      return
    }

    try {
      const res = await fetchWithAuth(`/verification/admin/${selectedTech.technician_id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status,
          rejection_reason: status === "rejected" ? rejectionReason : null,
        }),
      })
      if (!res.ok) {
        toast.error("No se pudo procesar la revisión del especialista")
        return
      }
      const msg = `Especialista ${status === "approved" ? "aprobado como Técnico Certificado KROVAL" : "rechazado"} exitosamente.`
      setActionMessage(msg)
      toast.success(msg)
      const remaining = pending.filter((t) => t.technician_id !== selectedTech.technician_id)
      setPending(remaining)
      if (remaining.length > 0) {
        handleSelectTech(remaining[0])
      } else {
        setSelectedTech(null)
        setDocs([])
      }
    } catch (error) {
      console.error("Error revisando documentos:", error)
      toast.error("Error de red al revisar documentos")
    }
  }

  const filteredPending = pending.filter((t) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    return (
      t.full_name?.toLowerCase().includes(q) ||
      t.phone?.toLowerCase().includes(q) ||
      String(t.technician_id).toLowerCase().includes(q)
    )
  })

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-[#64748B]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/admin/usuarios"
              aria-label="Volver a gestión de usuarios"
              className="inline-flex items-center justify-center min-h-6 min-w-6 text-[#334155] dark:text-[#CBD5E1] hover:text-[#5A29E4] dark:hover:text-[#FFFFFF] transition-colors motion-reduce:transition-none p-1 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0]"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </Link>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B0B0D] dark:text-[#E2E8F0] tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              Verificación de Especialistas KROVAL
            </h1>
          </div>
          <p className="text-xs font-mono text-[#334155] dark:text-[#CBD5E1]">
            Validación documental de identidad, antecedentes judiciales y competencias técnicas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={loadPending}
            disabled={loading}
            className="rounded-[2px] font-mono text-xs font-bold gap-1.5 whitespace-normal text-center h-auto min-h-10 py-2"
          >
            <RefreshCw className={`w-3.5 h-3.5 shrink-0 ${loading ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
            <span>Sincronizar</span>
          </Button>
          <Badge variant="default" className="tabular-telemetry">
            {pending.length} Pendientes en Cola
          </Badge>
        </div>
      </div>

      {/* Action Status Banner */}
      {actionMessage && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4] text-[#0B0B0D] dark:text-[#E2E8F0] text-xs font-mono flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2 font-bold">
            <CheckCircle className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
            {actionMessage}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setActionMessage(null)}
            aria-label="Cerrar notificación"
            className="h-7 w-7 p-0 rounded-[2px] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      )}

      {/* Main 2-Column Review Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Queue */}
        <section className="lg:col-span-4 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] overflow-hidden flex flex-col lg:h-[700px] min-h-[360px]">
          <div className="p-4 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] space-y-3 shrink-0">
            <h2 className="font-bold text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] uppercase tracking-wider flex items-center gap-2 tabular-telemetry">
              <Clock className="w-3.5 h-3.5 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
              Aspirantes por Validar ({filteredPending.length})
            </h2>
            <search className="relative">
              <label htmlFor="verif-search" className="sr-only">
                Buscar aspirante por nombre, teléfono o ID
              </label>
              <Search
                className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#334155] dark:text-[#CBD5E1] pointer-events-none"
                aria-hidden="true"
              />
              <Input
                id="verif-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nombre o teléfono..."
                className="pl-9 text-base md:text-sm font-mono rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border-[#64748B] text-[#0B0B0D] dark:text-[#E2E8F0] placeholder:text-[#334155] dark:placeholder:text-[#CBD5E1]"
              />
            </search>
          </div>

          <div className="overflow-y-auto flex-1 p-3 space-y-2.5">
            {loading ? (
              <div
                role="status"
                aria-live="polite"
                className="text-center p-8 text-[#334155] dark:text-[#CBD5E1] font-mono text-xs"
              >
                Cargando aspirantes...
              </div>
            ) : filteredPending.length === 0 ? (
              <div className="text-center p-8 text-[#334155] dark:text-[#CBD5E1] font-mono text-xs space-y-2">
                <Shield className="w-9 h-9 mx-auto text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
                <p className="font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">
                  {searchQuery ? "Sin coincidencias en la cola" : "Todos los documentos están validados"}
                </p>
                <p className="text-[11px]">
                  {searchQuery ? "Prueba otro término de búsqueda." : "No hay aspirantes pendientes en este momento."}
                </p>
              </div>
            ) : (
              filteredPending.map((tech) => {
                const isSelected = selectedTech?.technician_id === tech.technician_id
                return (
                  <button
                    key={tech.technician_id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectTech(tech)}
                    className={`w-full text-left p-3.5 rounded-[2px] border border-[#64748B] transition-colors motion-reduce:transition-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B0B0D] dark:focus-visible:outline-[#E2E8F0] ${
                      isSelected
                        ? "bg-[#E8ECF4] dark:bg-[#121317] border-l-[3px] border-l-[#5A29E4] dark:border-l-[3px] dark:border-l-[#5A29E4]"
                        : "bg-[#FFFFFF] dark:bg-[#16181D] hover:bg-[#E8ECF4] dark:hover:bg-[#121317]"
                    }`}
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-xs font-mono text-[#0B0B0D] dark:text-[#E2E8F0] truncate">
                          {tech.full_name}
                        </p>
                        <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
                          {tech.phone}
                        </p>
                        {tech.specialty && (
                          <Badge variant="secondary" className="mt-2">
                            {tech.specialty}
                          </Badge>
                        )}
                      </div>
                      <ChevronRight
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? "text-[#5A29E4] dark:text-[#FFFFFF]" : "text-[#334155] dark:text-[#CBD5E1]"
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-2.5 pt-2 border-t border-[#64748B] flex items-center justify-between text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] tabular-telemetry">
                      <span className="flex items-center gap-1">
                        <FileText className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{tech.documents_count} documentos</span>
                      </span>
                      <span>
                        {tech.uploaded_at
                          ? new Date(tech.uploaded_at).toLocaleDateString("es-CO", { day: "numeric", month: "short" })
                          : "Reciente"}
                      </span>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </section>

        {/* Right: Document Review Panel */}
        <section className="lg:col-span-8 bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] rounded-[2px] lg:h-[700px] min-h-[360px] flex flex-col overflow-hidden">
          {selectedTech ? (
            <>
              <div className="p-4 border-b border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="min-w-0">
                  <h2 className="font-bold text-sm text-[#0B0B0D] dark:text-[#E2E8F0] flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#5A29E4] dark:text-[#E2E8F0] shrink-0" aria-hidden="true" />
                    Expediente de {selectedTech.full_name}
                  </h2>
                  <p className="text-[11px] font-mono text-[#334155] dark:text-[#CBD5E1] mt-0.5 tabular-telemetry">
                    ID Técnico: {selectedTech.technician_id}
                    {selectedTech.uploaded_at && (
                      <>
                        {" · Subido el "}
                        {new Date(selectedTech.uploaded_at).toLocaleDateString("es-CO", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        })}
                      </>
                    )}
                  </p>
                </div>
                <Badge variant="default">En Evaluación</Badge>
              </div>

              <div className="p-5 flex-1 overflow-y-auto space-y-4">
                {docsLoading ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="py-16 text-center font-mono text-xs text-[#334155] dark:text-[#CBD5E1]"
                  >
                    Cargando legajo documental...
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {docs.map((doc) => {
                        const isPrivateDoc = doc.document_url?.includes("/_private/")
                        const resolvedUrl = isPrivateDoc
                          ? docBlobUrls[doc.id] || ""
                          : getImageUrl(doc.document_url) || doc.document_url
                        const docLabel = doc.document_type.replace(/_/g, " ")
                        const isPdf =
                          Boolean(docIsPdf[doc.id]) ||
                          Boolean(doc.document_url?.toLowerCase().endsWith(".pdf")) ||
                          resolvedUrl.toLowerCase().endsWith(".pdf")
                        return (
                          <div
                            key={doc.id}
                            className="p-3.5 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] space-y-2.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <FileText className="text-[#5A29E4] dark:text-[#E2E8F0] w-4 h-4 shrink-0" aria-hidden="true" />
                                <h3 className="font-mono font-bold text-xs text-[#0B0B0D] dark:text-[#E2E8F0] capitalize truncate">
                                  {docLabel}
                                </h3>
                              </div>
                              {resolvedUrl && (
                                <Button
                                  asChild
                                  variant="outline"
                                  size="sm"
                                  className="h-7 px-2 text-[10px] font-mono font-bold rounded-[2px]"
                                >
                                  <a
                                    href={resolvedUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={`Abrir documento ${docLabel} en nueva pestaña`}
                                  >
                                    <span>Abrir</span>
                                    <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  </a>
                                </Button>
                              )}
                            </div>

                            <div className="h-44 rounded-[2px] bg-[#FFFFFF] dark:bg-[#16181D] border border-[#64748B] flex items-center justify-center overflow-hidden relative">
                              {docErrors[doc.id] ? (
                                <span role="alert" className="font-mono text-xs font-bold px-3 py-2 rounded-[2px] bg-[#E8ECF4] dark:bg-[#121317] border border-[#64748B] border-l-[3px] border-l-[#D91E36] dark:border-l-[3px] dark:border-l-[#D91E36] text-[#0B0B0D] dark:text-[#E2E8F0] text-center">
                                  Error al cargar documento
                                </span>
                              ) : !resolvedUrl ? (
                                <span className="font-mono text-xs text-[#334155] dark:text-[#CBD5E1]">
                                  Cargando documento seguro...
                                </span>
                              ) : isPdf ? (
                                <a
                                  href={resolvedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Abrir PDF adjunto: ${docLabel}`}
                                  className="text-[#5A29E4] dark:text-[#E2E8F0] hover:underline flex flex-col items-center gap-2 p-4 font-mono text-xs font-bold"
                                >
                                  <FileText className="w-8 h-8" aria-hidden="true" />
                                  <span>Abrir PDF Adjunto</span>
                                </a>
                              ) : (
                                <a
                                  href={resolvedUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Ver imagen completa de ${docLabel}`}
                                  className="w-full h-full block"
                                >
                                  <img
                                    src={resolvedUrl}
                                    alt={`Documento de verificación: ${docLabel}`}
                                    width={480}
                                    height={320}
                                    className="w-full h-full object-cover"
                                  />
                                </a>
                              )}
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    {/* Rejection Note */}
                    <div className="pt-3 border-t border-[#64748B] space-y-2 font-mono">
                      <label
                        htmlFor="verif-rejection-reason"
                        className="block text-xs font-bold text-[#0B0B0D] dark:text-[#E2E8F0]"
                      >
                        Motivo de Rechazo (Requerido únicamente si se rechaza):
                      </label>
                      <Textarea
                        id="verif-rejection-reason"
                        rows={2}
                        placeholder="Ej: Documento de antecedentes con vigencia superior a 30 días o cédula ilegible..."
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        className="rounded-[2px] text-base md:text-sm bg-[#E8ECF4] dark:bg-[#121317]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Panel Footer Controls */}
              <div className="p-4 border-t border-[#64748B] bg-[#E8ECF4] dark:bg-[#121317] flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono shrink-0">
                <span className="text-[11px] text-[#334155] dark:text-[#CBD5E1]">
                  Al aprobar, el aspirante queda registrado como Técnico Certificado KROVAL.
                </span>
                <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto shrink-0">
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => handleReview("rejected")}
                    className="rounded-[2px] text-xs font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Rechazar
                  </Button>
                  <Button
                    type="button"
                    variant="default"
                    onClick={() => handleReview("approved")}
                    className="rounded-[2px] text-xs font-bold whitespace-normal text-center h-auto min-h-11 py-2.5"
                  >
                    <CheckCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    Aprobar Certificación KROVAL
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-[#334155] dark:text-[#CBD5E1] p-8 text-center font-mono">
              <ShieldCheck className="w-12 h-12 mb-3 text-[#5A29E4] dark:text-[#E2E8F0]" aria-hidden="true" />
              <h2 className="text-sm font-bold text-[#0B0B0D] dark:text-[#E2E8F0]">Selecciona un aspirante</h2>
              <p className="mt-1 text-xs max-w-xs">
                Haz clic en un especialista de la columna izquierda para auditar sus credenciales y antecedentes.
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
