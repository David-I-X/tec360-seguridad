import * as SecureStore from 'expo-secure-store';

const PENDING_PHOTO_KEY = 'orva_pending_service_photo';
const PENDING_PHOTO_TTL_MS = 15 * 60 * 1000;

export type PendingPhotoStage = 'before' | 'after';
export type PendingNextStatus = 'arrived' | 'in_progress' | 'completed';

export interface PendingServicePhotoContext {
  serviceId: string;
  stage: PendingPhotoStage;
  nextStatus: PendingNextStatus;
  createdAt: number;
}

/** Persist active camera/gallery upload intent in SecureStore so Android Activity recreation resumes cleanly. */
export async function savePendingServicePhoto(
  ctx: Omit<PendingServicePhotoContext, 'createdAt'>
): Promise<void> {
  const payload: PendingServicePhotoContext = {
    ...ctx,
    createdAt: Date.now(),
  };
  await SecureStore.setItemAsync(PENDING_PHOTO_KEY, JSON.stringify(payload));
}

/** Retrieve unexpired pending photo upload context, clearing malformed or stale entries. */
export async function getPendingServicePhoto(): Promise<PendingServicePhotoContext | null> {
  try {
    const raw = await SecureStore.getItemAsync(PENDING_PHOTO_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingServicePhotoContext>;
    if (
      typeof parsed.serviceId !== 'string' ||
      (parsed.stage !== 'before' && parsed.stage !== 'after') ||
      (parsed.nextStatus !== 'arrived' &&
        parsed.nextStatus !== 'in_progress' &&
        parsed.nextStatus !== 'completed') ||
      typeof parsed.createdAt !== 'number'
    ) {
      await clearPendingServicePhoto();
      return null;
    }
    if (Date.now() - parsed.createdAt > PENDING_PHOTO_TTL_MS) {
      await clearPendingServicePhoto();
      return null;
    }
    return parsed as PendingServicePhotoContext;
  } catch {
    await clearPendingServicePhoto();
    return null;
  }
}

/** Remove any stored pending service photo context. */
export async function clearPendingServicePhoto(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(PENDING_PHOTO_KEY);
  } catch {
    // Non-critical storage cleanup
  }
}
