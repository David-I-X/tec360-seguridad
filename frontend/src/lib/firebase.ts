import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app"
import {
  getAuth,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
  type Auth,
} from "firebase/auth"

const rawApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY
const apiKey = (rawApiKey && rawApiKey !== "true" && rawApiKey !== "undefined")
  ? rawApiKey
  : "AIzaSyAaKZK-zgkxn3kFaCKZ8FbQ5QHgtJIo69E"

const firebaseConfig = {
  apiKey,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "tec-360.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "tec-360",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "tec-360.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "483030234278",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:483030234278:web:f3a8e0137db97088b7f067",
}

export const isFirebaseConfigured = Boolean(apiKey && apiKey.startsWith("AIzaSy"))

// Inicialización segura de Firebase Client (solo en navegador)
let app: FirebaseApp | undefined
let auth: Auth | undefined

if (typeof window !== "undefined") {
  try {
    app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
    auth = getAuth(app)
  } catch (err) {
    console.warn("Advertencia al inicializar Firebase client:", err)
  }
}

export { app, auth }

/**
 * Limpia cualquier instancia previa de reCAPTCHA y vacía el contenedor DOM
 * para evitar "reCAPTCHA has already been rendered in this element" al reintentar.
 */
export function resetRecaptcha(containerId?: string): void {
  if (typeof window === "undefined") return
  const existing = (window as any).recaptchaVerifier
  if (existing) {
    try {
      existing.clear()
    } catch {}
    ;(window as any).recaptchaVerifier = null
  }
  if (containerId) {
    const container = document.getElementById(containerId)
    if (container) {
      container.innerHTML = ""
    }
  }
}

/**
 * Configura el verificador reCAPTCHA (invisible o normal con checkbox)
 */
export async function setupRecaptcha(
  containerId: string,
  size: "invisible" | "normal" = "invisible"
): Promise<RecaptchaVerifier> {
  if (typeof window === "undefined" || !auth) {
    throw new Error("reCAPTCHA solo puede inicializarse en el navegador")
  }

  resetRecaptcha(containerId)

  const container = document.getElementById(containerId)
  if (!container) {
    throw new Error(`No se encontró el contenedor reCAPTCHA (${containerId})`)
  }

  const widgetHost = document.createElement("div")
  container.appendChild(widgetHost)

  const verifier = new RecaptchaVerifier(auth, widgetHost, {
    size,
    callback: () => {
      // reCAPTCHA resuelto automáticamente
    },
    "expired-callback": () => {
      console.warn("reCAPTCHA expiró, se requiere nueva verificación")
    },
  })

  try {
    await verifier.render()
    ;(window as any).recaptchaVerifier = verifier
    return verifier
  } catch (err) {
    resetRecaptcha(containerId)
    throw err
  }
}

/**
 * Solicita el código OTP vía SMS mediante Firebase Authentication
 */
export async function sendFirebaseOTP(
  phoneNumber: string,
  verifier: RecaptchaVerifier
): Promise<ConfirmationResult> {
  if (!auth) {
    throw new Error("Firebase Auth no está inicializado")
  }
  return signInWithPhoneNumber(auth, phoneNumber, verifier)
}

/**
 * Valida el código de 6 dígitos ingresado por el usuario y obtiene el idToken de Google
 */
export async function confirmFirebaseOTP(
  confirmationResult: ConfirmationResult,
  code: string
): Promise<string> {
  const userCredential = await confirmationResult.confirm(code)
  return userCredential.user.getIdToken()
}
