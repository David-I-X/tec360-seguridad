"use client"

/**
 * Auth Context
 * Maneja el estado global de autenticación
 */

import { createContext, useContext, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import {
  requestOTP as apiRequestOTP,
  verifyOTP as apiVerifyOTP,
  verifyFirebaseToken as apiVerifyFirebaseToken,
  completeOnboarding as apiCompleteOnboarding,
  logout as apiLogout,
  getUser,
  isAuthenticated as checkIsAuthenticated,
  hasCompletedOnboarding as checkHasCompletedOnboarding,
  clearTokens,
} from "./api"
import { consumePostAuthRedirect, savePostAuthRedirect } from "./auth-redirect"

// ============================================
// TIPOS
// ============================================

interface User {
  id: string
  phone: string
  email?: string
  full_name?: string
  avatar_url?: string
  role?: string
  onboarding_completed?: boolean
  user_metadata?: Record<string, any>
}

interface AuthContextType {
  // Estado
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  hasCompletedOnboarding: boolean

  // Funciones
  requestOTP: (phone: string) => Promise<{ success: boolean; message: string }>
  verifyOTP: (
    phone: string,
    code: string
  ) => Promise<{ success: boolean; isNewUser: boolean }>
  loginWithFirebaseToken: (
    idToken: string
  ) => Promise<{ success: boolean; isNewUser: boolean }>
  completeOnboarding: (data: {
    full_name: string
    email?: string
    user_type: "client" | "technician" | "company_admin"
    company_name?: string
    nit?: string
    city?: string
    dispatch_mode?: "manual" | "direct"
    organization_id?: string
  }) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

// ============================================
// CONTEXT
// ============================================

const AuthContext = createContext<AuthContextType | undefined>(undefined)

// ============================================
// PROVIDER
// ============================================

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  // Cargar usuario al montar el componente
  useEffect(() => {
    loadUser()
  }, [])

  // Función para cargar usuario desde localStorage
  const loadUser = () => {
    try {
      const userData = getUser()
      if (userData) {
        setUser(userData)
      }
    } catch (error) {
      console.error("Error loading user:", error)
      clearTokens()
    } finally {
      setIsLoading(false)
    }
  }

  // Función para refrescar el usuario desde la API (no desde localStorage)
  const refreshUser = async () => {
    const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null
    if (!token) {
      loadUser()  // fallback to localStorage if no token
      return
    }
    try {
      const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
      const res = await fetch(`${API_URL}/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const freshUser = await res.json()
        // Persist to localStorage so getUser() is always fresh for next page load
        if (typeof window !== "undefined") {
          const existing = JSON.parse(localStorage.getItem("user") || "{}")
          localStorage.setItem("user", JSON.stringify({ ...existing, ...freshUser }))
        }
        setUser(prev => ({ ...prev, ...freshUser }))
      }
    } catch (e) {
      console.error("refreshUser failed:", e)
      loadUser() // graceful fallback
    }
  }


  // Solicitar OTP
  const requestOTP = async (
    phone: string
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const response = await apiRequestOTP(phone)
      return {
        success: true,
        message: response.message,
      }
    } catch (error: any) {
      throw new Error(error.message || "Error al enviar código")
    }
  }

  // Verificar OTP
  const verifyOTP = async (
    phone: string,
    code: string
  ): Promise<{ success: boolean; isNewUser: boolean }> => {
    try {
      const response = await apiVerifyOTP(phone, code)

      // Actualizar estado del usuario
      setUser(response.user)

      return {
        success: true,
        isNewUser: response.is_new_user,
      }
    } catch (error: any) {
      throw new Error(error.message || "Código incorrecto")
    }
  }

  // Autenticar con token de Firebase
  const loginWithFirebaseToken = async (
    idToken: string
  ): Promise<{ success: boolean; isNewUser: boolean }> => {
    try {
      const response = await apiVerifyFirebaseToken(idToken)

      // Actualizar estado del usuario
      setUser(response.user)

      return {
        success: true,
        isNewUser: response.is_new_user,
      }
    } catch (error: any) {
      throw new Error(error.message || "Error al autenticar con Firebase")
    }
  }

  // Completar onboarding
  const completeOnboarding = async (data: {
    full_name: string
    email?: string
    user_type: "client" | "technician" | "company_admin"
    company_name?: string
    nit?: string
    city?: string
    dispatch_mode?: "manual" | "direct"
    organization_id?: string
  }): Promise<void> => {
    try {
      const response = await apiCompleteOnboarding(data)

      // Actualizar estado del usuario
      setUser(response.user)
    } catch (error: any) {
      throw new Error(error.message || "Error al completar perfil")
    }
  }

  // Cerrar sesión
  const logout = () => {
    apiLogout()
    setUser(null)
    router.push("/")
  }

  // Valores del contexto
  const value: AuthContextType = {
    user,
    isLoading,
    isAuthenticated: checkIsAuthenticated() && !!user,
    hasCompletedOnboarding:
      checkHasCompletedOnboarding() || !!user?.full_name,
    requestOTP,
    verifyOTP,
    loginWithFirebaseToken,
    completeOnboarding,
    logout,
    refreshUser,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// ============================================
// HOOK
// ============================================

/**
 * Hook para usar el contexto de autenticación
 */
export function useAuth() {
  const context = useContext(AuthContext)

  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }

  return context
}

// ============================================
// COMPONENTE PARA PROTEGER RUTAS
// ============================================

function AuthLoadingFallback() {
  return (
    <main className="min-h-[calc(100dvh-3.5rem)] lg:min-h-[calc(100dvh-4rem)] flex flex-col items-center justify-center bg-[#D8DEE9] dark:bg-[#0B0B0D] text-[#0B0B0D] dark:text-[#E2E8F0]">
      <h1 className="sr-only">Verificando sesión KROVAL</h1>
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-3"
      >
        <Loader2
          className="h-8 w-8 motion-safe:animate-spin text-[#0B0B0D] dark:text-[#E2E8F0]"
          aria-hidden="true"
        />
        <span className="text-xs font-mono uppercase tracking-[0.14em] text-[#334155] dark:text-[#CBD5E1]">
          Verificando sesión KROVAL...
        </span>
      </div>
    </main>
  )
}

interface ProtectedRouteProps {
  children: React.ReactNode
  requireOnboarding?: boolean
  redirectTo?: string
  allowedRoles?: string[]
}

/**
 * Componente para proteger rutas que requieren autenticación
 */
export function ProtectedRoute({
  children,
  requireOnboarding = false,
  redirectTo = "/auth/phone",
  allowedRoles,
}: ProtectedRouteProps) {
  const { isAuthenticated, hasCompletedOnboarding, isLoading, user } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (isLoading) return

    // Si no está autenticado, redirigir a login preservando la intención (ej. ?tipo=mecanica)
    if (!isAuthenticated) {
      if (typeof window !== "undefined") {
        savePostAuthRedirect(`${window.location.pathname}${window.location.search}`)
      }
      router.push(redirectTo)
      return
    }

    // Si requiere onboarding y no lo ha completado, redirigir
    if (requireOnboarding && !hasCompletedOnboarding) {
      // No redirigir, solo mostrar el formulario de onboarding
      // El componente hijo manejará esto
      return
    }

    // Verificar roles permitidos (fail-closed si falta user.role)
    if (allowedRoles && allowedRoles.length > 0) {
      if (!user?.role || !allowedRoles.includes(user.role)) {
        const fallback =
          user?.role === "company_admin"
            ? "/taller/dashboard"
            : user?.role === "technician" || user?.role === "reaction_team"
            ? "/tecnicos/dashboard"
            : user?.role
            ? "/servicios"
            : redirectTo
        router.push(fallback)
        return
      }
    }
  }, [
    isAuthenticated,
    hasCompletedOnboarding,
    isLoading,
    requireOnboarding,
    redirectTo,
    router,
    allowedRoles,
    user?.role,
  ])

  // Mostrar loading mientras carga
  if (isLoading) {
    return <AuthLoadingFallback />
  }

  // Si no está autenticado, no mostrar nada (ya redirigió)
  if (!isAuthenticated) {
    return null
  }

  // Si no tiene el rol permitido (incluyendo user.role ausente), no mostrar nada
  if (allowedRoles && allowedRoles.length > 0 && (!user?.role || !allowedRoles.includes(user.role))) {
    return null
  }

  return <>{children}</>
}

// ============================================
// COMPONENTE PARA RUTAS PÚBLICAS SOLAMENTE
// ============================================

interface PublicOnlyRouteProps {
  children: React.ReactNode
  redirectTo?: string
}

/**
 * Componente para rutas que solo usuarios no autenticados pueden ver
 * (como login/register)
 */
export function PublicOnlyRoute({
  children,
  redirectTo,
}: PublicOnlyRouteProps) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (isLoading) return

    // Si está autenticado, redirigir según rol
    if (isAuthenticated) {
      if (redirectTo) {
        router.push(redirectTo)
      } else {
        // Role-aware redirect
        if (user?.role === "company_admin") {
          consumePostAuthRedirect()
          router.push("/taller/dashboard")
        } else if (user?.role === "technician" || user?.role === "reaction_team") {
          consumePostAuthRedirect()
          router.push("/tecnicos/dashboard")
        } else {
          const savedRedirect = consumePostAuthRedirect()
          if (savedRedirect) {
            router.push(savedRedirect)
          } else if (!user?.full_name) {
            // New client without profile — go straight to service creation (includes onboarding)
            router.push("/servicios/nuevo")
          } else {
            router.push("/servicios")
          }
        }
      }
    }
  }, [isAuthenticated, isLoading, redirectTo, router, user?.role, user?.full_name])

  // Mostrar loading mientras carga
  if (isLoading) {
    return <AuthLoadingFallback />
  }

  // Si está autenticado, no mostrar nada (ya redirigió)
  if (isAuthenticated) {
    return null
  }

  return <>{children}</>
}