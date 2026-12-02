/**
 * API Client
 * Cliente para comunicarse con el backend FastAPI
 */

/**
 * Get dynamic API Base URL
 * Adapts to localhost or local network IP (e.g. 192.168.x.x) when accessed from a mobile phone
 */
export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const hostname = window.location.hostname
    const envUrl = process.env.NEXT_PUBLIC_API_URL || ""

    // In production or on domain (e.g. tec-360.tech), always route through /api (port 443 via Nginx)
    if (
      hostname.includes("tec-360.tech") ||
      envUrl === "/api" ||
      (!hostname.includes("localhost") &&
        !hostname.includes("127.0.0.1") &&
        !hostname.match(/^192\.168\./) &&
        !hostname.match(/^10\./))
    ) {
      return "/api"
    }

    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return "http://localhost:8000"
    }

    // Local network IP (e.g. 192.168.x.x) during development from mobile phone
    if (hostname.match(/^192\.168\./) || hostname.match(/^10\./)) {
      const protocol = window.location.protocol
      return `${protocol}//${hostname}:8000`
    }
  }

  const envUrl = process.env.NEXT_PUBLIC_API_URL || ""
  if (envUrl && envUrl !== "http://localhost:8000") {
    return envUrl
  }
  return "/api"
}

// URL base del backend
export const API_URL = getApiBaseUrl()

// ============================================
// TIPOS
// ============================================

export interface APIError {
  success: false
  error: string
  details?: string[]
  code?: string
}

export interface OTPResponse {
  success: true
  message: string
  phone: string
  expires_in_minutes: number
  code?: string // Solo en desarrollo
}

export interface AuthResponse {
  success: true
  message: string
  access_token: string
  refresh_token: string
  user: {
    id: string
    phone: string
    email?: string
    user_metadata: Record<string, any>
    created_at?: string
  }
  is_new_user: boolean
}

export interface OnboardingResponse {
  success: true
  message: string
  access_token?: string
  refresh_token?: string
  organization?: {
    id: string
    name: string
    nit?: string | null
    city: string
    dispatch_mode: "manual" | "direct"
    wallet_balance: number
    welcome_bonus_granted: boolean
  } | null
  user: {
    id: string
    phone: string
    full_name: string
    email?: string
    role: string
    onboarding_completed: boolean
  }
}

export interface UserResponse {
  success: true
  user: {
    id: string
    phone: string
    email?: string
    full_name?: string
    role?: string
    onboarding_completed?: boolean
  }
}

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Maneja errores de la API y los convierte a formato estándar
 */
async function handleAPIError(response: Response): Promise<never> {
  let errorData: any

  try {
    errorData = await response.json()
  } catch {
    throw new Error(`Error ${response.status}: ${response.statusText}`)
  }

  // Si el error viene en formato estándar
  if (errorData.error) {
    throw new Error(errorData.error)
  }

  // Si viene en formato FastAPI validation error
  if (errorData.detail) {
    if (typeof errorData.detail === "string") {
      throw new Error(errorData.detail)
    }
    if (Array.isArray(errorData.detail)) {
      const errors = errorData.detail.map((e: any) => e.msg).join(", ")
      throw new Error(errors)
    }
  }

  throw new Error("Error desconocido del servidor")
}

/**
 * Obtiene el token de autenticación del localStorage
 */
function getAuthToken(): string | null {
  if (typeof window === "undefined") return null
  return localStorage.getItem("access_token")
}

/**
 * Guarda tokens en localStorage
 */
export function saveTokens(accessToken: string, refreshToken: string): void {
  localStorage.setItem("access_token", accessToken)
  localStorage.setItem("refresh_token", refreshToken)
}

/**
 * Elimina tokens del localStorage
 */
export function clearTokens(): void {
  localStorage.removeItem("access_token")
  localStorage.removeItem("refresh_token")
  localStorage.removeItem("user")
}

/**
 * Guarda información del usuario en localStorage
 */
export function saveUser(user: any): void {
  localStorage.setItem("user", JSON.stringify(user))
}

/**
 * Obtiene información del usuario del localStorage
 */
export function getUser(): any | null {
  if (typeof window === "undefined") return null
  const userData = localStorage.getItem("user")
  return userData ? JSON.parse(userData) : null
}

// ============================================
// HELPER - Request with Auto-Refresh
// ============================================

interface RefreshSubscriber {
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}

let isRefreshing = false;
let refreshSubscribers: RefreshSubscriber[] = [];

function onRefreshed(token: string) {
  refreshSubscribers.forEach((sub) => sub.resolve(token));
  refreshSubscribers = [];
}

function onRefreshFailed(err: unknown) {
  refreshSubscribers.forEach((sub) => sub.reject(err));
  refreshSubscribers = [];
}

function addRefreshSubscriber(resolve: (token: string) => void, reject: (err: unknown) => void) {
  refreshSubscribers.push({ resolve, reject });
}

export async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const token = getAuthToken();
  if (!token) throw new Error("No estás autenticado");

  const headers = new Headers(options.headers || {});
  if (!headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const baseUrl = getApiBaseUrl().replace(/\/$/, "");
  let endpointUrl = url;
  if (!url.startsWith("http")) {
    if (baseUrl === "/api" && url.startsWith("/api/")) {
      endpointUrl = url;
    } else {
      const cleanPath = url.startsWith("/") ? url : `/${url}`;
      endpointUrl = `${baseUrl}${cleanPath}`;
    }
  }
  const response = await fetch(endpointUrl, { ...options, headers });

  if (response.status === 401) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const { access_token } = await refreshToken();
        isRefreshing = false;
        onRefreshed(access_token);
        headers.set("Authorization", `Bearer ${access_token}`);
        return await fetch(endpointUrl, { ...options, headers });
      } catch (err) {
        isRefreshing = false;
        onRefreshFailed(err);
        logout();
        throw err;
      }
    }

    return new Promise<Response>((resolve, reject) => {
      addRefreshSubscriber(
        async (newToken) => {
          try {
            headers.set("Authorization", `Bearer ${newToken}`);
            const retryResponse = await fetch(endpointUrl, { ...options, headers });
            resolve(retryResponse);
          } catch (retryErr) {
            reject(retryErr);
          }
        },
        (err) => reject(err)
      );
    });
  }

  return response;
}

// ============================================
// AUTH ENDPOINTS
// ============================================

/**
 * Solicita un código OTP por SMS
 */
export async function requestOTP(phone: string): Promise<OTPResponse> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/auth/request-otp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ phone }),
  })

  if (!response.ok) {
    await handleAPIError(response)
  }

  return response.json()
}

/**
 * Verifica el código OTP y autentica al usuario
 */
export async function verifyOTP(
  phone: string,
  code: string
): Promise<AuthResponse> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/auth/verify-otp`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ phone, code }),
  })

  if (!response.ok) {
    await handleAPIError(response)
  }

  const data: AuthResponse = await response.json()

  // Guardar tokens y usuario en localStorage
  saveTokens(data.access_token, data.refresh_token)
  saveUser(data.user)

  return data
}

/**
 * Autentica al usuario enviando el idToken emitido por Firebase Phone Auth
 */
export async function verifyFirebaseToken(idToken: string): Promise<AuthResponse> {
  const baseUrl = getApiBaseUrl()
  const response = await fetch(`${baseUrl}/auth/firebase-verify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ id_token: idToken }),
  })

  if (!response.ok) {
    await handleAPIError(response)
  }

  const data: AuthResponse = await response.json()

  // Guardar tokens y usuario en localStorage
  saveTokens(data.access_token, data.refresh_token)
  saveUser(data.user)

  return data
}

/**
 * Completa el perfil del usuario (onboarding)
 */
export async function completeOnboarding(data: {
  full_name: string
  email?: string
  user_type: "client" | "technician" | "company_admin"
  company_name?: string
  nit?: string
  city?: string
  dispatch_mode?: "manual" | "direct"
  organization_id?: string
}): Promise<OnboardingResponse> {
  const response = await fetchWithAuth("/auth/onboarding", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    await handleAPIError(response)
  }

  const responseData: OnboardingResponse = await response.json()

  if (responseData.access_token && responseData.refresh_token) {
    saveTokens(responseData.access_token, responseData.refresh_token)
  }

  // Actualizar usuario en localStorage
  saveUser(responseData.user)

  return responseData
}

/**
 * Obtiene información del usuario actual
 */
export async function getCurrentUser(): Promise<UserResponse> {
  const response = await fetchWithAuth("/auth/me", {
    method: "GET",
  })

  if (!response.ok) {
    await handleAPIError(response)
  }

  return response.json()
}

/**
 * Renueva el access token usando el refresh token
 */
export async function refreshToken(): Promise<{
  access_token: string
  refresh_token: string
}> {
  const refreshTokenValue = localStorage.getItem("refresh_token")

  if (!refreshTokenValue) {
    throw new Error("No hay refresh token")
  }

  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/auth/refresh`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ refresh_token: refreshTokenValue }),
  })

  if (!response.ok) {
    // Si falla el refresh, limpiar tokens
    clearTokens()
    await handleAPIError(response)
  }

  const data = await response.json()
  saveTokens(data.access_token, data.refresh_token)

  return data
}

/**
 * Cierra sesión del usuario
 */
export function logout(): void {
  clearTokens()
  // Redirigir al home
  if (typeof window !== "undefined") {
    window.location.href = "/"
  }
}

// ============================================
// SERVICE ENDPOINTS
// ============================================

/**
 * Crea una nueva solicitud de servicio
 */
export async function createServiceRequest(data: {
  service_type: string
  title: string
  description: string
  service_address: string
  service_city: string
  service_lat: number
  service_lon: number
  scheduled_date?: string
  client_notes?: string
  estimated_price?: number
  vehicle_type?: string
  vehicle_model?: string
  vehicle_plate?: string
  service_metadata?: Record<string, any>
}): Promise<any> {
  const response = await fetchWithAuth("/services", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  })

  if (!response.ok) {
    await handleAPIError(response)
  }

  return response.json()
}

/**
 * Obtiene los servicios disponibles (Marketplace)
 * Solo para técnicos
 */
export async function getAvailableServices(): Promise<any> {
  const response = await fetchWithAuth("/services/available", {
    method: "GET",
  })

  if (!response.ok) await handleAPIError(response)
  return response.json()
}

/**
 * Acepta un servicio (Self-Assignment)
 * Solo para técnicos
 */
export async function acceptService(serviceId: string): Promise<any> {
  const response = await fetchWithAuth(`/services/${serviceId}/accept`, {
    method: "POST",
  })

  if (!response.ok) await handleAPIError(response)
  return response.json()
}

/**
 * Obtiene los servicios del usuario actual
 */
export async function getUserServices(): Promise<any> {
  const response = await fetchWithAuth("/services", {
    method: "GET",
  })

  if (!response.ok) {
    await handleAPIError(response)
  }

  return response.json()
}

/**
 * Obtiene un servicio por ID
 */
export async function getServiceById(serviceId: string): Promise<any> {
  const response = await fetchWithAuth(`/services/${serviceId}`, {
    method: "GET",
  })

  if (!response.ok) {
    await handleAPIError(response)
  }

  return response.json()
}

/**
 * Cancela un servicio (cliente o admin)
 */
export async function cancelService(serviceId: string): Promise<void> {
  const response = await fetchWithAuth(`/services/${serviceId}`, {
    method: "DELETE",
  })
  if (!response.ok && response.status !== 204) {
    await handleAPIError(response)
  }
}

/**
 * Confirm a completed service (client)
 */
export async function confirmService(serviceId: string, paymentMethod?: string): Promise<any> {
  const url = paymentMethod ? `/services/${serviceId}/confirm?payment_method=${paymentMethod}` : `/services/${serviceId}/confirm`
  const response = await fetchWithAuth(url, {
    method: "PATCH",
  })
  if (!response.ok) {
    await handleAPIError(response)
  }
  return response.json()
}

/**
 * Obtiene servicios disponibles con filtro geográfico opcional
 */
export async function getAvailableServicesFiltered(params?: {
  lat?: number; lng?: number; radius?: number
}): Promise<any> {
  const qs = new URLSearchParams()
  if (params?.lat) qs.set("lat", String(params.lat))
  if (params?.lng) qs.set("lng", String(params.lng))
  if (params?.radius) qs.set("radius", String(params.radius))
  const url = `/services/available${qs.toString() ? "?" + qs.toString() : ""}`
  const response = await fetchWithAuth(url, { method: "GET" })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

// ============================================
// CREDIT SYSTEM ENDPOINTS
// ============================================

export interface BalanceData {
  balance: number
  total_recharged: number
  total_consumed: number
  free_services_remaining: number
  can_accept_services: boolean
  commission_rate: number
  welcome_bonus_granted?: boolean
  welcome_bonus_amount?: number
  is_organization_wallet?: boolean
  organization_id?: string
  organization_name?: string
  org_wallet_balance?: number
  credit_quota?: number | null
  quota_used?: number
  quota_remaining?: number | null
  dispatch_mode?: "manual" | "direct"
}

export interface CourseOnboardingStatus {
  can_operate: boolean
  is_verified: boolean
  required_courses_completed: boolean
  required_count: number
  completed_count: number
  pending_courses: {
    id: string
    title: string
    slug: string
    category?: string
    estimated_hours?: number
  }[]
}

export async function getCourseOnboardingStatus(): Promise<CourseOnboardingStatus> {
  const response = await fetchWithAuth("/courses/onboarding-status", { method: "GET" })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export interface CreditTransaction {
  id: string
  technician_id: string
  transaction_type: string
  amount: number
  balance_after: number
  service_id: string | null
  description: string
  external_reference: string | null
  created_at: string
}

/**
 * Obtiene el saldo del técnico autenticado
 */
export async function getCreditBalance(): Promise<BalanceData> {
  const response = await fetchWithAuth("/credits/balance", { method: "GET" })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

/**
 * Obtiene el historial de transacciones del técnico
 */
export async function getCreditTransactions(skip = 0, limit = 50): Promise<CreditTransaction[]> {
  const safeSkip = Math.max(0, Number(skip) || 0)
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50))
  const response = await fetchWithAuth(`/credits/transactions?skip=${safeSkip}&limit=${safeLimit}`, {
    method: "GET",
  })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

/**
 * Recarga créditos (simulada por ahora)
 */
export async function rechargeCredits(amount: number, externalReference?: string, paymentMethod?: string): Promise<CreditTransaction> {
  const safeAmount = Math.max(10000, Number(amount) || 50000)
  const response = await fetchWithAuth("/credits/recharge", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ amount: safeAmount, external_reference: externalReference, payment_method: paymentMethod }),
  })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

/**
 * Inicia la intención de recarga de créditos en pasarela sandbox
 */
export async function rechargeCreditsIntent(amount: number, paymentMethod: string = "pse"): Promise<{
  transaction_id: string;
  status: string;
  amount: number;
  payment_method: string;
}> {
  const safeAmount = Math.max(10000, Number(amount) || 50000)
  const response = await fetchWithAuth("/credits/recharge/intent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ amount: safeAmount, payment_method: paymentMethod || "pse" }),
  })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

/**
 * Confirma la recarga de créditos una vez aprobada por la pasarela sandbox
 */
export async function rechargeCreditsConfirm(
  transactionId: string,
  amount?: number,
  paymentMethod: string = "pse"
): Promise<{
  transaction_id: string;
  status: string;
  amount: number;
  balance_after: number;
  message: string;
}> {
  const safeAmount = Math.max(10000, Number(amount) || 50000)
  const response = await fetchWithAuth("/credits/recharge/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      transaction_id: transactionId,
      amount: safeAmount,
      payment_method: paymentMethod || "pse",
    }),
  })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export interface TopUpConfig {
  enabled: boolean
  payee_key: string
  payee_name: string
  qr_url: string
  min_amount: number
  max_amount: number
  can_request: boolean
  blocked_reason?: string | null
}

export interface TopUpRequestItem {
  id: string
  technician_id: string
  amount: number
  reference_hint?: string | null
  status: "pending" | "approved" | "rejected"
  reject_reason?: string | null
  reviewed_by?: string | null
  credit_transaction_id?: string | null
  created_at: string
  reviewed_at?: string | null
}

export async function getTopUpConfig(): Promise<TopUpConfig> {
  const response = await fetchWithAuth("/credits/recharge/config", { method: "GET" })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export async function getMyTopUpRequests(limit = 5): Promise<TopUpRequestItem[]> {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 5))
  const response = await fetchWithAuth(`/credits/recharge/requests?limit=${safeLimit}`, {
    method: "GET",
  })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export async function submitTopUpRequest(params: {
  amount: number
  referenceHint?: string
  receiptFile: File
}): Promise<TopUpRequestItem> {
  const formData = new FormData()
  formData.append("amount", String(params.amount))
  if (params.referenceHint && params.referenceHint.trim()) {
    formData.append("reference_hint", params.referenceHint.trim().slice(0, 12))
  }
  formData.append("receipt", params.receiptFile)

  const response = await fetchWithAuth("/credits/recharge/requests", {
    method: "POST",
    body: formData,
  })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

/**
 * Suscribe a eventos de recarga vía WebSocket `/ws/user` solo mientras existan
 * solicitudes en revisión (`pending`), evitando polling innecesario.
 */
export function subscribeUserTopUpEvents(onTopUpEvent: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  const token = getAuthToken()
  if (!token) return () => {}

  const hostname = window.location.hostname
  const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:"
  let wsBase = "ws://localhost:8000"
  if (
    hostname.includes("tec-360.tech") ||
    (!hostname.includes("localhost") &&
      !hostname.includes("127.0.0.1") &&
      !hostname.match(/^192\.168\./) &&
      !hostname.match(/^10\./))
  ) {
    wsBase = `${wsProto}//${hostname}/api`
  } else if (hostname.match(/^192\.168\./) || hostname.match(/^10\./)) {
    wsBase = `${wsProto}//${hostname}:8000`
  }

  let closed = false
  let ws: WebSocket | null = null
  try {
    ws = new WebSocket(`${wsBase}/ws/user?token=${encodeURIComponent(token)}`)
    ws.onmessage = (event) => {
      if (closed) return
      try {
        const msg = JSON.parse(event.data)
        if (msg?.type === "notification" && msg?.data?.notification_type === "credit_topup") {
          onTopUpEvent()
        }
      } catch {
        // Ignorar payload inválido
      }
    }
  } catch {
    return () => {}
  }

  return () => {
    closed = true
    if (ws) {
      try {
        ws.close(1000)
      } catch {
        // Ignorar error de cierre
      }
      ws = null
    }
  }
}


// ============================================
// HELPER - Verificar autenticación
// ============================================

/**
 * Verifica si el usuario está autenticado
 */
export function isAuthenticated(): boolean {
  return !!getAuthToken()
}

/**
 * Verifica si el usuario completó el onboarding
 */
export function hasCompletedOnboarding(): boolean {
  const user = getUser()
  return user?.onboarding_completed === true || !!user?.full_name
}

// ============================================
// GENERIC API CLIENT (USED BY ADMIN/SETTINGS)
// ============================================

export const api = {
  async get(endpoint: string) {
    const res = await fetchWithAuth(endpoint, {
      method: "GET",
    })
    if (!res.ok) await handleAPIError(res)
    return { data: await res.json() }
  },
  async post(endpoint: string, data: any, options: any = {}) {
    const headers: any = {}

    // Si no es FormData, enviamos como JSON
    let body = data
    if (!(data instanceof FormData)) {
      headers["Content-Type"] = "application/json"
      body = JSON.stringify(data)
    }

    // Merge options (para sobreescribir headers si envian form-data explicitamente)
    if (options.headers) {
      for (const key in options.headers) {
        if (options.headers[key] === "multipart/form-data") {
          // Let the browser set the boundary automatically 
          delete headers["Content-Type"]
        } else {
          headers[key] = options.headers[key]
        }
      }
    }

    const res = await fetchWithAuth(endpoint, {
      method: "POST",
      headers,
      body
    })
    if (!res.ok) await handleAPIError(res)
    return { data: await res.json() }
  },
  async put(endpoint: string, data?: any) {
    // Query params vs Body
    const fetchOptions: RequestInit = {
      method: "PUT",
      headers: {}
    }

    if (data) {
      if (!(data instanceof FormData)) {
        (fetchOptions.headers as Record<string, string>)["Content-Type"] = "application/json"
        fetchOptions.body = JSON.stringify(data)
      } else {
        fetchOptions.body = data
      }
    }

    const res = await fetchWithAuth(endpoint, fetchOptions)
    if (!res.ok) await handleAPIError(res)
    return { data: await res.json() }
  },
  async delete(endpoint: string) {
    const res = await fetchWithAuth(endpoint, {
      method: "DELETE",
    })
    if (!res.ok) await handleAPIError(res)
    return { data: await res.json() }
  },
  courses: {
    list: async (params?: { category?: string; difficulty?: string; search?: string; is_free?: boolean; is_required?: boolean }) => {
      const query = new URLSearchParams()
      if (params?.category) query.append("category", params.category)
      if (params?.difficulty) query.append("difficulty", params.difficulty)
      if (params?.search) query.append("search", params.search)
      if (params?.is_free !== undefined) query.append("is_free", String(params.is_free))
      if (params?.is_required !== undefined) query.append("is_required", String(params.is_required))
      const qs = query.toString() ? `?${query.toString()}` : ""
      const res = await fetchWithAuth(`/api/courses${qs}`)
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    getCategories: async () => {
      const res = await fetchWithAuth(`/api/courses/categories`)
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    getMyCourses: async () => {
      const res = await fetchWithAuth(`/api/courses/my-courses`)
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    getDetail: async (slug: string) => {
      const res = await fetchWithAuth(`/api/courses/${slug}`)
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    getLesson: async (slug: string, lessonIdOrSlug: string) => {
      const res = await fetchWithAuth(`/api/courses/${slug}/lessons/${lessonIdOrSlug}`)
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    enroll: async (slug: string) => {
      const res = await fetchWithAuth(`/api/courses/${slug}/enroll`, {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      })
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    completeLesson: async (slug: string, lessonId: string) => {
      const res = await fetchWithAuth(`/api/courses/${slug}/lessons/${lessonId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" }
      })
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    getQuiz: async (slug: string) => {
      const res = await fetchWithAuth(`/api/courses/${slug}/quiz`)
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    submitQuiz: async (slug: string, answers: { question_id: string; selected_option_index: number }[]) => {
      const res = await fetchWithAuth(`/api/courses/${slug}/quiz/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers })
      })
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    verifyCertificate: async (code: string) => {
      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null
      const headers: Record<string, string> = { "Content-Type": "application/json" }
      if (token) {
        headers["Authorization"] = `Bearer ${token}`
      }
      const base = getApiBaseUrl().replace(/\/$/, "")
      const encoded = encodeURIComponent(code)
      const url =
        base === "/api"
          ? `/api/courses/certificates/${encoded}`
          : `${base}/api/courses/certificates/${encoded}`
      const res = await fetch(url, { headers })
      if (!res.ok) await handleAPIError(res)
      return { data: await res.json() }
    },
    getCertificateDownloadUrl: (code: string): string => {
      const base = getApiBaseUrl().replace(/\/$/, "")
      const encoded = encodeURIComponent(code)
      return base === "/api"
        ? `/api/courses/certificates/${encoded}/download`
        : `${base}/api/courses/certificates/${encoded}/download`
    },
  },
    dispatch: {
      getMyOffers: () => getMyDispatchOffers(),
      acceptOffer: (id: string) => acceptDispatchOffer(id),
      rejectOffer: (id: string) => rejectDispatchOffer(id),
      getHotspots: () => getDemandHotspots(),
      getAnalytics: (days?: number) => getDispatchAnalytics(days),
      getStats: () => getDispatchStats(),
    },

}



// ============================================
// DESPACHO INTELIGENTE (FASES A, B, C)
// ============================================

export interface DispatchOffer {
  id: string
  service_id: string
  technician_id: string
  wave: number
  status: 'pending' | 'accepted' | 'rejected' | 'expired' | 'cancelled'
  score: number
  distance_km?: number | null
  offered_at: string
  expires_at: string
  responded_at?: string | null
  time_left_seconds?: number | null

  // Contexto del servicio
  service_title?: string | null
  service_type?: string | null
  service_address?: string | null
  service_city?: string | null
  estimated_price?: number | null
  vehicle_type?: string | null
  vehicle_model?: string | null
  vehicle_plate?: string | null
  service_description?: string | null
  client_notes?: string | null
  scheduled_date?: string | null
  vehicle_photo_url?: string | null
  service_metadata?: Record<string, any> | null
}

export interface DispatchOfferListResponse {
  offers: DispatchOffer[]
  total: number
}

export interface DispatchOfferActionResponse {
  success: boolean
  offer_id: string
  status: string
  message: string
  service_id: string
  service_status?: string | null
}

export interface DemandHotspot {
  zone_name: string
  center_lat: number
  center_lng: number
  active_requests_count: number
  urgency_level: 'high' | 'medium' | 'normal'
  recommendation: string
}

export interface DemandHotspotsResponse {
  hotspots: DemandHotspot[]
  total: number
}

export interface WaveConversionItem {
  wave: number
  accepted_count: number
  percentage: number
}

export interface DispatchAnalytics {
  period_days: number
  total_services_dispatched: number
  total_offers_sent: number
  overall_acceptance_rate: number
  assignment_p50_seconds?: number | null
  assignment_p95_seconds?: number | null
  avg_assignment_seconds?: number | null
  wave_conversion_funnel: WaveConversionItem[]
  by_service_type: Record<string, any>
}

export interface DispatchStats {
  total_offers: number
  accepted_offers: number
  rejected_offers: number
  expired_offers: number
  cancelled_offers: number
  acceptance_rate: number
  avg_assignment_seconds?: number | null
}

export async function getMyDispatchOffers(): Promise<DispatchOfferListResponse> {
  const response = await fetchWithAuth('/dispatch/my-offers', { method: 'GET' })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export async function acceptDispatchOffer(offerId: string): Promise<DispatchOfferActionResponse> {
  const response = await fetchWithAuth('/dispatch/offers/' + offerId + '/accept', { method: 'POST' })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export async function rejectDispatchOffer(offerId: string): Promise<DispatchOfferActionResponse> {
  const response = await fetchWithAuth('/dispatch/offers/' + offerId + '/reject', { method: 'POST' })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export async function getDemandHotspots(): Promise<DemandHotspotsResponse> {
  const response = await fetchWithAuth('/dispatch/analytics/hotspots', { method: 'GET' })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export async function getDispatchAnalytics(days = 30): Promise<DispatchAnalytics> {
  const response = await fetchWithAuth('/dispatch/analytics?days=' + days, { method: 'GET' })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}

export async function getDispatchStats(): Promise<DispatchStats> {
  const response = await fetchWithAuth('/dispatch/stats', { method: 'GET' })
  if (!response.ok) await handleAPIError(response)
  return response.json()
}


export interface PublicOrganizationItem {
  id: string
  name: string
  city: string
  nit?: string | null
}

export async function getPublicOrganizations(): Promise<{ organizations: PublicOrganizationItem[] }> {
  const baseUrl = getApiBaseUrl().replace(/\/$/, "")
  const response = await fetch(`${baseUrl}/organizations/public-list`, { method: "GET" })
  if (!response.ok) {
    return { organizations: [] }
  }
  return response.json()
}

export default api;