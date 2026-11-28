import { Tabs, useRouter, type Href } from 'expo-router';
import { NeuTabBar, type DockTab } from '@/components/neu';
import { useAppTheme } from '@/lib/theme-context';

const CLIENT_TABS: DockTab[] = [
  { name: 'services', label: 'Inicio', icon: 'home-outline', iconActive: 'home' },
  { name: 'gps', label: 'GPS', icon: 'locate-outline', iconActive: 'locate' },
  { name: 'history', label: 'Historial', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'settings', label: 'Ajustes', icon: 'settings-outline', iconActive: 'settings' },
];

export default function ClientLayout() {
  const router = useRouter();
  const { palette } = useAppTheme();

  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: palette.bg } }}
      tabBar={(props) => (
        <NeuTabBar
          {...props}
          tabs={CLIENT_TABS}
          showLabels
          action={{
            label: 'Solicitar nuevo servicio',
            icon: 'add',
            activeRoute: 'new-service',
            onPress: () => router.navigate('/(client)/new-service' as Href),
          }}
        />
      )}
    >
      <Tabs.Screen name="services" options={{ title: 'Servicios' }} />
      <Tabs.Screen name="gps" options={{ title: 'GPS' }} />
      <Tabs.Screen name="new-service" options={{ title: 'Nuevo' }} />
      <Tabs.Screen name="history" options={{ title: 'Historial' }} />
      <Tabs.Screen name="settings" options={{ title: 'Ajustes' }} />
      {/* Hidden routes */}
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="service/[id]" options={{ href: null }} />
      <Tabs.Screen name="waiting/[id]" options={{ href: null }} />
      <Tabs.Screen name="quotations/[id]" options={{ href: null }} />
      <Tabs.Screen name="edit-profile" options={{ href: null }} />
      <Tabs.Screen name="help" options={{ href: null }} />
      <Tabs.Screen name="support" options={{ href: null }} />
      <Tabs.Screen name="privacy" options={{ href: null }} />
      <Tabs.Screen name="tech-profile/[techId]" options={{ href: null }} />
      <Tabs.Screen name="chat/[serviceId]" options={{ href: null }} />
      <Tabs.Screen name="terms" options={{ href: null }} />
    </Tabs>
  );
}
