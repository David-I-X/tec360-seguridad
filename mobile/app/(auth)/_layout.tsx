import { Stack } from 'expo-router';
import { useAppTheme } from '@/lib/theme-context';

export default function AuthLayout() {
  const { palette } = useAppTheme();

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: palette.bg },
      }}
    >
      <Stack.Screen name="login" />
      <Stack.Screen name="verify" />
      <Stack.Screen name="onboarding" />
      <Stack.Screen name="verification" />
      <Stack.Screen name="quiz" />
    </Stack>
  );
}
