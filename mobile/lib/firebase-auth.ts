import {
  getAuth,
  signInWithPhoneNumber,
  getIdToken,
  onAuthStateChanged,
  signOut,
  type ConfirmationResult,
} from '@react-native-firebase/auth';

export const FIREBASE_OTP_TIMEOUT_MS = 45000;

let confirmationResult: ConfirmationResult | null = null;

function createTimeoutError(message: string): Error & { code: string } {
  const err = new Error(message) as Error & { code: string };
  err.code = 'auth/timeout';
  return err;
}

/**
 * Escucha verificación automática instantánea en Android tras resolver reCAPTCHA.
 */
export function subscribeMobileFirebaseAutoVerify(
  expectedPhone: string,
  onVerified: (idToken: string) => void | Promise<void>
): () => void {
  const auth = getAuth();
  let handled = false;
  const normalizedTarget = expectedPhone.replace(/\s+/g, '');

  return onAuthStateChanged(auth, (fbUser) => {
    if (handled || !fbUser) return;
    const userPhone = (fbUser.phoneNumber || '').replace(/\s+/g, '');
    if (userPhone && userPhone !== normalizedTarget) return;

    handled = true;
    getIdToken(fbUser, true)
      .then((token) => onVerified(token))
      .catch((err) => {
        console.warn('No se pudo obtener idToken tras auto-verificación:', err);
      });
  });
}

/**
 * Solicita el código OTP por SMS utilizando el SDK nativo modular de Firebase Authentication
 * con guarda de timeout para evitar bloqueo silencioso tras el Custom Tab de reCAPTCHA.
 */
export async function sendMobileFirebaseOTP(
  phoneNumber: string
): Promise<ConfirmationResult> {
  const auth = getAuth();
  confirmationResult = null;

  if (auth.currentUser) {
    try {
      await signOut(auth);
    } catch {
      // Continuar con nuevo intento aunque falle la limpieza previa
    }
  }

  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => {
      reject(
        createTimeoutError(
          'La verificación reCAPTCHA tardó demasiado o no devolvió respuesta. Intenta nuevamente.'
        )
      );
    }, FIREBASE_OTP_TIMEOUT_MS);
  });

  try {
    const confirmation = await Promise.race([
      signInWithPhoneNumber(auth, phoneNumber),
      timeoutPromise,
    ]);
    confirmationResult = confirmation;
    return confirmation;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * Retorna la sesión de confirmación activa
 */
export function getConfirmationResult(): ConfirmationResult | null {
  return confirmationResult;
}

/**
 * Valida el código OTP de 6 dígitos con Firebase y retorna el idToken de Google
 */
export async function confirmMobileFirebaseOTP(code: string): Promise<string> {
  if (!confirmationResult) {
    throw new Error('No hay una sesión de verificación activa. Por favor solicita un nuevo código.');
  }

  const userCredential = await confirmationResult.confirm(code);
  if (!userCredential || !userCredential.user) {
    throw new Error('No se pudo verificar el código con Firebase.');
  }

  const idToken = await getIdToken(userCredential.user);
  return idToken;
}
