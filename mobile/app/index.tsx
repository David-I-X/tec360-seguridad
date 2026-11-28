import { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useAuth } from '@/lib/auth-context';
import { useAppTheme } from '@/lib/theme-context';

export default function IndexRedirect() {
  const { user, isLoading } = useAuth();
  const { palette, isDark } = useAppTheme();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      router.replace('/(auth)/login');
    } else if (!user.onboarding_completed && !user.full_name) {
      router.replace('/(auth)/onboarding');
    } else if (user.role === 'company_admin') {
      router.replace('/(tech)/taller' as Href);
    } else if (user.role === 'technician') {
      router.replace('/(tech)/dashboard');
    } else {
      router.replace('/(client)/services');
    }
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
