import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useAuth } from '@/lib/auth-context';
import { getPendingServicePhoto } from '@/lib/pending-photo';
import { useAppTheme } from '@/lib/theme-context';

export default function IndexRedirect() {
  const { user, isLoading } = useAuth();
  const { palette, isDark } = useAppTheme();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;

    (async () => {
      if (!user) {
        router.replace('/(auth)/login');
        return;
      }

      if (!user.onboarding_completed && !user.full_name) {
        router.replace('/(auth)/onboarding');
        return;
      }

      if (user.role === 'technician' || user.role === 'company_admin') {
        const pendingPhoto = await getPendingServicePhoto();
        if (cancelled) return;
        if (pendingPhoto?.serviceId) {
          router.replace({
            pathname: '/(tech)/service/[id]',
            params: { id: pendingPhoto.serviceId },
          });
          return;
        }
      }

      if (cancelled) return;
      if (user.role === 'company_admin') {
        router.replace('/(tech)/taller' as Href);
      } else if (user.role === 'technician') {
        router.replace('/(tech)/dashboard');
      } else {
        router.replace('/(client)/services');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, isLoading, router]);

  return (
    <View style={[styles.container, { backgroundColor: palette.bg }]}>
      <ActivityIndicator size="large" color={isDark ? palette.text : palette.primary} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
