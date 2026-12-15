import { useEffect, useRef } from 'react';
import { Stack, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';
import { AuthProvider, useAuth } from '@/lib/auth-context';
import { ThemeProvider, useAppTheme } from '@/lib/theme-context';
import { ServiceAcceptedBanner } from '@/components/ServiceAcceptedBanner';
import {
  registerForPushNotificationsAsync,
  sendPushTokenToBackend,
  addNotificationResponseListener,
  NotificationSubscription,
} from '@/lib/notifications';

function NotificationSetup() {
  const { user } = useAuth();
  const router = useRouter();
  const responseListenerRef = useRef<NotificationSubscription | null>(null);

  useEffect(() => {
    if (!user) return;

    (async () => {
      const token = await registerForPushNotificationsAsync();
      if (token) {
        await sendPushTokenToBackend(token);
      }
    })();

    responseListenerRef.current = addNotificationResponseListener((response) => {
      const data = response.notification.request.content.data;
      if (data?.service_id) {
        const serviceId = String(data.service_id);
        if (user.role === 'company_admin') {
          router.push('/(tech)/taller' as Href);
        } else if (user.role === 'technician') {
          router.push({
            pathname: '/(tech)/service/[id]',
            params: { id: serviceId },
          });
        } else {
          router.push({
            pathname: '/(client)/service/[id]',
            params: { id: serviceId },
          });
        }
      }
    });

    return () => {
      responseListenerRef.current?.remove();
    };
  }, [user, router]);

  return null;
}

function AppShell() {
  const { isDark, palette } = useAppTheme();

  return (
    <>
      <NotificationSetup />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(client)" />
        <Stack.Screen name="(tech)" />
      </Stack>
      <ServiceAcceptedBanner />
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ThemeProvider>
  );
}
