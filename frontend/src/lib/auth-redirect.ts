export const POST_AUTH_REDIRECT_KEY = "orva_post_auth_redirect"

export interface RedirectStorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const DISALLOWED_PREFIXES = ["/auth/", "/login", "/register"]

function resolveStorage(storage?: RedirectStorageLike | null): RedirectStorageLike | null {
  if (storage) return storage
  if (typeof window === "undefined") return null
  return window.sessionStorage
}

/**
 * Validate that a redirect target stays inside the same Next.js origin
 * and does not loop back into auth screens.
 */
export function isSafeInternalRedirect(rawPath: string | null | undefined): boolean {
  if (!rawPath || typeof rawPath !== "string") return false
  const trimmed = rawPath.trim()
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return false
  }
  if (/[\r\n\0]/.test(trimmed)) return false

  try {
    const parsed = new URL(trimmed, "https://orva.local")
    if (parsed.origin !== "https://orva.local") return false
    if (DISALLOWED_PREFIXES.some((prefix) => parsed.pathname === prefix || parsed.pathname.startsWith(prefix))) {
      return false
    }
    return true
  } catch {
    return false
  }
}

export function savePostAuthRedirect(
  pathWithQuery: string | null | undefined,
  storage?: RedirectStorageLike | null
): boolean {
  if (!isSafeInternalRedirect(pathWithQuery)) return false
  const targetStorage = resolveStorage(storage)
  if (!targetStorage) return false
  try {
    targetStorage.setItem(POST_AUTH_REDIRECT_KEY, pathWithQuery!.trim())
    return true
  } catch {
    return false
  }
}

export function consumePostAuthRedirect(storage?: RedirectStorageLike | null): string | null {
  const targetStorage = resolveStorage(storage)
  if (!targetStorage) return null
  try {
    const raw = targetStorage.getItem(POST_AUTH_REDIRECT_KEY)
    targetStorage.removeItem(POST_AUTH_REDIRECT_KEY)
    return isSafeInternalRedirect(raw) ? raw!.trim() : null
  } catch {
    return null
  }
}
