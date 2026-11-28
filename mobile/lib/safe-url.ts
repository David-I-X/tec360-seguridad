import { Alert, Linking } from 'react-native';
import * as WebBrowser from 'expo-web-browser';

/**
 * Valida que una URL provista por el servidor use estrictamente el esquema https://
 * antes de delegarla a Linking o WebBrowser (previene intent://, tel:, javascript:, http://).
 */
export function isSafeHttpsUrl(rawUrl?: string | null): rawUrl is string {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function safeOpenHttpsUrl(rawUrl?: string | null): Promise<boolean> {
  if (!isSafeHttpsUrl(rawUrl)) {
    Alert.alert('Enlace no seguro', 'Solo se permiten enlaces seguros HTTPS.');
    return false;
  }
  await Linking.openURL(rawUrl.trim());
  return true;
}

export async function safeOpenHttpsBrowser(
  rawUrl?: string | null,
  options?: WebBrowser.WebBrowserOpenOptions,
): Promise<boolean> {
  if (!isSafeHttpsUrl(rawUrl)) {
    Alert.alert('Enlace no seguro', 'Solo se permiten enlaces de video seguros HTTPS.');
    return false;
  }
  await WebBrowser.openBrowserAsync(rawUrl.trim(), options);
  return true;
}
